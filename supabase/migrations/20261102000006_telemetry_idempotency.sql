-- ==============================================================================
-- Migration 006: Durable Telemetry Idempotency and Out-of-Order Ingestion Protection
-- File: 20261102000006_telemetry_idempotency.sql
-- ==============================================================================

-- 1. Durable Telemetry Idempotency Log Table
-- Eliminates reliance on transient in-memory caches and survives serverless cold starts / multi-instance scaling.
CREATE TABLE IF NOT EXISTS telemetry_idempotency_log (
  idempotency_key UUID PRIMARY KEY,
  trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  device_recorded_at TIMESTAMPTZ NOT NULL,
  client_sequence BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Index for fast trip-level range lookups and pruning
CREATE INDEX IF NOT EXISTS idx_telemetry_idempotency_trip 
  ON telemetry_idempotency_log(trip_id, device_recorded_at);

-- 2. Row Level Security Policies
ALTER TABLE telemetry_idempotency_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY service_role_idempotency_full ON telemetry_idempotency_log
  FOR ALL TO service_role
  USING (true);

CREATE POLICY driver_insert_idempotency ON telemetry_idempotency_log
  FOR INSERT TO authenticated
  WITH CHECK (auth.is_driver_of_trip(trip_id));

CREATE POLICY school_admin_read_idempotency ON telemetry_idempotency_log
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM trips t
      WHERE t.id = telemetry_idempotency_log.trip_id
        AND auth.can_admin_school(t.school_id)
    )
  );

-- 3. Stored Function: Ingest Telemetry Point Safely with Out-of-Order Live Cache Protection
-- Atomic transaction:
-- a) Inserts into telemetry_idempotency_log (skips if duplicate)
-- b) Inserts into trip_location_logs (partitioned historical record)
-- c) Upserts trip_live_location ONLY IF device_recorded_at >= current device_timestamp (prevents stale overwrites)
CREATE OR REPLACE FUNCTION ingest_telemetry_point(
  p_idempotency_key UUID,
  p_trip_id UUID,
  p_client_sequence BIGINT,
  p_latitude NUMERIC(10, 7),
  p_longitude NUMERIC(10, 7),
  p_speed_kmh NUMERIC(5, 2),
  p_heading NUMERIC(5, 2),
  p_accuracy_meters NUMERIC(6, 2),
  p_battery_pct INT,
  p_is_charging BOOLEAN,
  p_device_recorded_at TIMESTAMPTZ
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_inserted_idemp UUID;
  v_live_updated BOOLEAN := FALSE;
  v_current_recorded_at TIMESTAMPTZ;
BEGIN
  -- 1. Deduplication Gate: Insert into durable idempotency log
  INSERT INTO telemetry_idempotency_log (
    idempotency_key,
    trip_id,
    device_recorded_at,
    client_sequence
  )
  VALUES (
    p_idempotency_key,
    p_trip_id,
    p_device_recorded_at,
    p_client_sequence
  )
  ON CONFLICT (idempotency_key) DO NOTHING
  RETURNING idempotency_key INTO v_inserted_idemp;

  -- If key already existed, return deduplicated status immediately
  IF v_inserted_idemp IS NULL THEN
    RETURN jsonb_build_object(
      'status', 'DUPLICATE',
      'idempotency_key', p_idempotency_key,
      'live_cache_updated', FALSE
    );
  END IF;

  -- 2. Insert into Historical Downsampled Telemetry Logs
  INSERT INTO trip_location_logs (
    trip_id,
    client_sequence,
    latitude,
    longitude,
    speed_kmh,
    heading,
    accuracy_meters,
    recorded_at
  )
  VALUES (
    p_trip_id,
    p_client_sequence,
    p_latitude,
    p_longitude,
    p_speed_kmh,
    p_heading,
    p_accuracy_meters,
    p_device_recorded_at
  );

  -- 3. Check Current Live Location Timestamp to prevent Out-of-Order Overwriting
  SELECT device_timestamp INTO v_current_recorded_at
  FROM trip_live_location
  WHERE trip_id = p_trip_id;

  IF v_current_recorded_at IS NULL OR p_device_recorded_at >= v_current_recorded_at THEN
    -- Newer or first packet: update hot live cache
    INSERT INTO trip_live_location (
      trip_id,
      latitude,
      longitude,
      speed_kmh,
      heading,
      accuracy_meters,
      battery_pct,
      is_charging,
      device_timestamp,
      server_received_at
    )
    VALUES (
      p_trip_id,
      p_latitude,
      p_longitude,
      p_speed_kmh,
      p_heading,
      p_accuracy_meters,
      p_battery_pct,
      p_is_charging,
      p_device_recorded_at,
      CURRENT_TIMESTAMP
    )
    ON CONFLICT (trip_id) DO UPDATE SET
      latitude = EXCLUDED.latitude,
      longitude = EXCLUDED.longitude,
      speed_kmh = EXCLUDED.speed_kmh,
      heading = EXCLUDED.heading,
      accuracy_meters = EXCLUDED.accuracy_meters,
      battery_pct = EXCLUDED.battery_pct,
      is_charging = EXCLUDED.is_charging,
      device_timestamp = EXCLUDED.device_timestamp,
      server_received_at = CURRENT_TIMESTAMP
    WHERE trip_live_location.device_timestamp <= EXCLUDED.device_timestamp;

    v_live_updated := TRUE;
  ELSE
    -- Out-of-order packet: safely preserved in historical log, hot cache NOT regressed
    v_live_updated := FALSE;
  END IF;

  RETURN jsonb_build_object(
    'status', 'INGESTED',
    'idempotency_key', p_idempotency_key,
    'live_cache_updated', v_live_updated
  );
END;
$$;
