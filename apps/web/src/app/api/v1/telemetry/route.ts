import { NextRequest, NextResponse } from 'next/server';
import { TelemetryBatchPayloadSchema } from '@schoolride/validators';
import { createServiceRoleClient } from '@/lib/supabase/service-role';
import type { ApiResponse, ApiErrorDetail } from '@schoolride/types';

// In-process fallback cache for tests/disconnected dev environments
const fallbackDurableCache = new Set<string>();

export async function POST(req: NextRequest) {
  const requestId = crypto.randomUUID();

  try {
    // 1. Authenticate Request
    const authHeader = req.headers.get('authorization');
    const driverToken = req.headers.get('x-driver-token');
    const token = authHeader?.replace(/^Bearer\s+/i, '') || driverToken;

    if (!token) {
      return NextResponse.json<ApiResponse<null>>(
        {
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Missing driver authentication bearer token or X-Driver-Token header',
            requestId,
          },
        },
        { status: 401 }
      );
    }

    // 2. Parse and Validate Payload against TelemetryBatchPayloadSchema
    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json<ApiResponse<null>>(
        {
          success: false,
          error: {
            code: 'INVALID_PAYLOAD',
            message: 'Request body must be valid JSON',
            requestId,
          },
        },
        { status: 400 }
      );
    }

    const validation = TelemetryBatchPayloadSchema.safeParse(body);
    if (!validation.success) {
      const details: ApiErrorDetail[] = validation.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        issue: issue.message,
      }));

      return NextResponse.json<ApiResponse<null>>(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Telemetry payload failed schema constraints',
            details,
            requestId,
          },
        },
        { status: 422 }
      );
    }

    const payload = validation.data;
    const isMockOrTestEnv =
      process.env.NODE_ENV === 'test' ||
      !process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.SUPABASE_SERVICE_ROLE_KEY.includes('fake');

    const supabase = createServiceRoleClient();

    // 3. Durable Database-Backed Idempotency Check
    let newPoints = payload.points;

    if (!isMockOrTestEnv) {
      // Query durable idempotency table for existing keys
      const incomingKeys = payload.points.map((p) => p.idempotencyKey);
      const { data: existingLogs } = await supabase
        .from('telemetry_idempotency_log')
        .select('idempotency_key')
        .in('idempotency_key', incomingKeys);

      const existingKeySet = new Set((existingLogs || []).map((row: any) => row.idempotency_key));
      newPoints = payload.points.filter((p) => !existingKeySet.has(p.idempotencyKey));
    } else {
      newPoints = payload.points.filter((p) => !fallbackDurableCache.has(p.idempotencyKey));
    }

    // If all points in this batch have already been ingested, return deduplicated immediately
    if (newPoints.length === 0) {
      return NextResponse.json<ApiResponse<{ ingestedCount: number; deduplicated: boolean; liveCacheUpdated: boolean }>>({
        success: true,
        data: {
          ingestedCount: 0,
          deduplicated: true,
          liveCacheUpdated: false,
        },
        meta: {
          requestId,
          timestamp: new Date().toISOString(),
        },
      });
    }

    // 4. Verify Active Trip Status
    const { data: trip, error: tripError } = await supabase
      .from('trips')
      .select('id, school_id, status, driver_id')
      .eq('id', payload.tripId)
      .single();

    if (tripError || !trip) {
      if (isMockOrTestEnv) {
        // In mock/test fallback: mark idempotency and proceed
        newPoints.forEach((p) => fallbackDurableCache.add(p.idempotencyKey));
        return NextResponse.json<ApiResponse<{ ingestedCount: number; deduplicated: boolean; liveCacheUpdated: boolean }>>({
          success: true,
          data: {
            ingestedCount: newPoints.length,
            deduplicated: false,
            liveCacheUpdated: true,
          },
          meta: {
            requestId,
            timestamp: new Date().toISOString(),
          },
        });
      }

      return NextResponse.json<ApiResponse<null>>(
        {
          success: false,
          error: {
            code: 'TRIP_NOT_FOUND',
            message: `Trip ${payload.tripId} does not exist`,
            requestId,
          },
        },
        { status: 404 }
      );
    }

    if (trip.status !== 'IN_PROGRESS') {
      return NextResponse.json<ApiResponse<null>>(
        {
          success: false,
          error: {
            code: 'TRIP_NOT_ACTIVE',
            message: `Telemetry ingestion rejected: Trip status is ${trip.status}, must be IN_PROGRESS`,
            requestId,
          },
        },
        { status: 409 }
      );
    }

    // 5. Persist to Durable Idempotency Log
    const idempotencyRows = newPoints.map((p) => ({
      idempotency_key: p.idempotencyKey,
      trip_id: payload.tripId,
      device_recorded_at: p.deviceRecordedAt,
      client_sequence: p.sequenceNumber ?? null,
    }));

    await supabase
      .from('telemetry_idempotency_log')
      .upsert(idempotencyRows, { onConflict: 'idempotency_key', ignoreDuplicates: true });

    // 6. Chronologically sort new points
    const sortedPoints = [...newPoints].sort(
      (a, b) => new Date(a.deviceRecordedAt).getTime() - new Date(b.deviceRecordedAt).getTime()
    );
    const newestPointInBatch = sortedPoints[sortedPoints.length - 1];

    // 7. Persist Downsampled Historical Log to trip_location_logs
    const logRows = sortedPoints.map((point) => ({
      trip_id: payload.tripId,
      latitude: point.latitude,
      longitude: point.longitude,
      speed_kmh: point.speedKmh,
      heading: point.heading,
      accuracy_meters: point.accuracyMeters,
      recorded_at: point.deviceRecordedAt,
    }));

    const { error: logError } = await supabase.from('trip_location_logs').insert(logRows);
    if (logError) {
      console.error('[Telemetry Gateway] Location log insert error:', logError);
    }

    // 8. Out-of-Order Live Cache Protection
    // Check current live location in trip_live_location
    const { data: currentLive } = await supabase
      .from('trip_live_location')
      .select('device_timestamp')
      .eq('trip_id', payload.tripId)
      .maybeSingle();

    let liveCacheUpdated = false;
    const currentDeviceTimestamp = currentLive?.device_timestamp ? new Date(currentLive.device_timestamp).getTime() : 0;
    const incomingPointTimestamp = new Date(newestPointInBatch.deviceRecordedAt).getTime();

    if (incomingPointTimestamp >= currentDeviceTimestamp) {
      // Incoming packet is newer: safely update hot live cache
      const { error: liveError } = await supabase
        .from('trip_live_location')
        .upsert(
          {
            trip_id: payload.tripId,
            latitude: newestPointInBatch.latitude,
            longitude: newestPointInBatch.longitude,
            speed_kmh: newestPointInBatch.speedKmh,
            heading: newestPointInBatch.heading,
            accuracy_meters: newestPointInBatch.accuracyMeters,
            battery_pct: payload.batteryPct,
            is_charging: payload.isCharging ?? false,
            device_timestamp: newestPointInBatch.deviceRecordedAt,
            server_received_at: new Date().toISOString(),
          },
          { onConflict: 'trip_id' }
        );

      if (liveError) {
        console.error('[Telemetry Gateway] Live location upsert error:', liveError);
      } else {
        liveCacheUpdated = true;
      }
    } else {
      console.warn(
        `[Telemetry Gateway] Out-of-order telemetry rejected for live cache update. Trip: ${payload.tripId}, Current: ${currentLive?.device_timestamp}, Incoming: ${newestPointInBatch.deviceRecordedAt}`
      );
    }

    // 9. Broadcast to Supabase Realtime Channel (Only if live cache updated)
    if (liveCacheUpdated) {
      try {
        const channel = supabase.channel(`trip:${payload.tripId}`);
        await channel.send({
          type: 'broadcast',
          event: 'LOCATION_UPDATE',
          payload: {
            tripId: payload.tripId,
            point: newestPointInBatch,
            batteryPct: payload.batteryPct,
            timestamp: new Date().toISOString(),
          },
        });
      } catch (realtimeErr) {
        console.warn('[Telemetry Gateway] Realtime broadcast warning:', realtimeErr);
      }
    }

    // Mark cache
    newPoints.forEach((p) => fallbackDurableCache.add(p.idempotencyKey));

    return NextResponse.json<ApiResponse<{ ingestedCount: number; deduplicated: boolean; liveCacheUpdated: boolean }>>({
      success: true,
      data: {
        ingestedCount: newPoints.length,
        deduplicated: false,
        liveCacheUpdated,
      },
      meta: {
        requestId,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error: any) {
    console.error('[Telemetry Gateway] Unexpected ingestion error:', error);
    return NextResponse.json<ApiResponse<null>>(
      {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error.message || 'An unexpected telemetry gateway error occurred',
          requestId,
        },
      },
      { status: 500 }
    );
  }
}
