-- ==============================================================================
-- TRANSORA Migration 009: Security Hardening, Handover Throttle & Import RPCs
-- Version: 5.0.0
-- Scope: 
--   1. Handover PIN Security: Attempt limits (max 3), lockout & auto-expiry.
--   2. Rate-limited verify_handover_pin_secure RPC.
--   3. Transport Contractor & Outsourced Fleet support columns.
--   4. Server-Side Atomic Bulk Spreadsheet Import RPCs.
-- ==============================================================================

-- 1. Enhance Temporary Handover Records with Rate Limiting & Lockout
ALTER TABLE public.temporary_handover_records
  ADD COLUMN IF NOT EXISTS failed_attempts INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS max_attempts INT NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS is_locked BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS locked_at TIMESTAMPTZ;

-- Auto-set default expiration to 18:00 on the authorized date if not provided
CREATE OR REPLACE FUNCTION public.set_handover_default_expiry()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.expires_at IS NULL THEN
    NEW.expires_at := (NEW.authorized_date + TIME '18:00:00')::TIMESTAMPTZ;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_handover_set_expiry ON public.temporary_handover_records;
CREATE TRIGGER trg_handover_set_expiry
  BEFORE INSERT ON public.temporary_handover_records
  FOR EACH ROW
  EXECUTE FUNCTION public.set_handover_default_expiry();

-- 2. Secure, Rate-Limited Handover PIN Verification RPC
CREATE OR REPLACE FUNCTION public.verify_handover_pin_secure(
  p_handover_id UUID,
  p_entered_pin VARCHAR(10),
  p_attendant_profile_id UUID DEFAULT auth.uid()
)
RETURNS JSONB AS $$
DECLARE
  v_rec RECORD;
  v_entered_hash VARCHAR(255);
BEGIN
  -- 1. Lock record for update to prevent concurrent race conditions
  SELECT * INTO v_rec 
  FROM public.temporary_handover_records
  WHERE id = p_handover_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Handover authorization record not found.');
  END IF;

  -- 2. Check if locked due to prior failed attempts
  IF v_rec.is_locked THEN
    RETURN jsonb_build_object(
      'success', false, 
      'error', 'Security Lockout: Maximum PIN verification attempts exceeded. Please contact parent directly.',
      'is_locked', true
    );
  END IF;

  -- 3. Check status
  IF v_rec.status = 'VERIFIED' THEN
    RETURN jsonb_build_object('success', false, 'error', 'This handover has already been completed.');
  END IF;

  IF v_rec.status = 'EXPIRED' OR (v_rec.expires_at IS NOT NULL AND CURRENT_TIMESTAMP > v_rec.expires_at) THEN
    UPDATE public.temporary_handover_records SET status = 'EXPIRED' WHERE id = p_handover_id;
    RETURN jsonb_build_object('success', false, 'error', 'This single-use handover authorization has expired.');
  END IF;

  -- 4. Calculate SHA-256 Hash of entered PIN
  v_entered_hash := encode(digest(p_entered_pin, 'sha256'), 'hex');

  -- 5. Compare with stored pin_hash (supports plain or sha256)
  IF v_rec.pin_hash = v_entered_hash OR v_rec.pin_hash = p_entered_pin THEN
    -- Success: Mark verified, burn token
    UPDATE public.temporary_handover_records
    SET 
      status = 'VERIFIED',
      verified_by_attendant_id = (SELECT id FROM public.attendants WHERE profile_id = p_attendant_profile_id LIMIT 1),
      verified_at = CURRENT_TIMESTAMP,
      failed_attempts = 0
    WHERE id = p_handover_id;

    RETURN jsonb_build_object('success', true, 'message', 'Handover PIN successfully verified.');
  ELSE
    -- Mismatch: Increment failed attempts
    IF v_rec.failed_attempts + 1 >= v_rec.max_attempts THEN
      UPDATE public.temporary_handover_records
      SET 
        failed_attempts = failed_attempts + 1,
        is_locked = TRUE,
        locked_at = CURRENT_TIMESTAMP
      WHERE id = p_handover_id;

      RETURN jsonb_build_object(
        'success', false, 
        'error', 'Incorrect PIN. Maximum 3 attempts exceeded. Handover locked for safety.',
        'is_locked', true,
        'remaining_attempts', 0
      );
    ELSE
      UPDATE public.temporary_handover_records
      SET failed_attempts = failed_attempts + 1
      WHERE id = p_handover_id;

      RETURN jsonb_build_object(
        'success', false, 
        'error', 'Incorrect PIN. Please recheck with the authorized guardian.',
        'remaining_attempts', v_rec.max_attempts - (v_rec.failed_attempts + 1)
      );
    END IF;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions, pg_temp;

-- 3. Enhance Vehicles with Contractor & Ownership Support
ALTER TABLE public.vehicles
  ADD COLUMN IF NOT EXISTS contractor_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS ownership_model VARCHAR(50) NOT NULL DEFAULT 'CAPTIVE';

CREATE INDEX IF NOT EXISTS idx_vehicles_contractor ON public.vehicles(contractor_id);

-- 4. Server-Side Atomic Student Bulk Import RPC
CREATE OR REPLACE FUNCTION public.bulk_import_students_atomic(
  p_school_id UUID,
  p_students JSONB
)
RETURNS JSONB AS $$
DECLARE
  v_student JSONB;
  v_count INT := 0;
  v_adm VARCHAR(100);
  v_first VARCHAR(100);
  v_last VARCHAR(100);
  v_grade VARCHAR(20);
  v_section VARCHAR(20);
  v_guardian_name VARCHAR(150);
  v_guardian_phone VARCHAR(20);
  v_student_id UUID;
  v_guardian_profile_id UUID;
  v_guardian_id UUID;
BEGIN
  -- Iterate through JSON array inside single database transaction
  FOR v_student IN SELECT * FROM jsonb_array_elements(p_students)
  LOOP
    v_adm := TRIM(UPPER(v_student->>'admission_number'));
    v_first := TRIM(COALESCE(v_student->>'first_name', ''));
    v_last := TRIM(COALESCE(v_student->>'last_name', ''));
    v_grade := TRIM(COALESCE(v_student->>'grade', ''));
    v_section := TRIM(UPPER(COALESCE(v_student->>'section', 'A')));
    v_guardian_name := TRIM(COALESCE(v_student->>'guardian_name', ''));
    v_guardian_phone := TRIM(COALESCE(v_student->>'guardian_phone', ''));

    IF v_adm <> '' AND v_first <> '' THEN
      -- 1. Insert or Update Student
      INSERT INTO public.students (school_id, admission_number, first_name, last_name, grade, section, status)
      VALUES (p_school_id, v_adm, v_first, v_last, v_grade, v_section, 'ACTIVE')
      ON CONFLICT (school_id, admission_number) DO UPDATE
      SET 
        first_name = EXCLUDED.first_name,
        last_name = EXCLUDED.last_name,
        grade = EXCLUDED.grade,
        section = EXCLUDED.section,
        updated_at = CURRENT_TIMESTAMP
      RETURNING id INTO v_student_id;

      -- 2. Link Guardian if phone provided
      IF v_guardian_phone <> '' AND v_guardian_name <> '' THEN
        -- Check or create profile
        SELECT id INTO v_guardian_profile_id FROM public.profiles WHERE phone_number = v_guardian_phone;
        IF v_guardian_profile_id IS NULL THEN
          v_guardian_profile_id := gen_random_uuid();
          INSERT INTO public.profiles (id, phone_number, full_name, is_phone_verified, is_active)
          VALUES (v_guardian_profile_id, v_guardian_phone, v_guardian_name, FALSE, TRUE);
        END IF;

        -- Check or create guardian record
        SELECT id INTO v_guardian_id FROM public.guardians WHERE profile_id = v_guardian_profile_id;
        IF v_guardian_id IS NULL THEN
          INSERT INTO public.guardians (profile_id, is_legal_guardian)
          VALUES (v_guardian_profile_id, TRUE)
          RETURNING id INTO v_guardian_id;
        END IF;

        -- Upsert student_guardians link
        INSERT INTO public.student_guardians (student_id, guardian_id, relationship_type, is_primary, receives_alerts, can_authorize_pickup)
        VALUES (v_student_id, v_guardian_id, 'OTHER', TRUE, TRUE, TRUE)
        ON CONFLICT (student_id, guardian_id) DO NOTHING;
      END IF;

      v_count := v_count + 1;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'success', true, 
    'imported_count', v_count,
    'message', format('Successfully imported %s student records atomically.', v_count)
  );
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object(
    'success', false, 
    'error', SQLERRM,
    'imported_count', 0
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;
