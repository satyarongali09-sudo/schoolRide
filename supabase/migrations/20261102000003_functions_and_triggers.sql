-- ==============================================================================
-- SchoolRide Migration 003: Functions, Triggers & Business Integrity Automation
-- Version: 1.0.0
-- Scope: Cross-Entity Validation, Automatic Vehicle Grounding, and Audit Protection
-- ==============================================================================

-- ==============================================================================
-- 1. Audit Log Immutability (Append-Only Protection)
-- ==============================================================================

CREATE OR REPLACE FUNCTION enforce_audit_logs_immutability()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Security Violation: audit_logs is append-only. Modifying (UPDATE) or deleting (DELETE) audit records is forbidden.';
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

CREATE TRIGGER trg_audit_logs_no_update_delete
BEFORE UPDATE OR DELETE ON audit_logs
FOR EACH ROW EXECUTE FUNCTION enforce_audit_logs_immutability();

-- ==============================================================================
-- 2. Vehicle Document Expiry & Automatic Grounding Trigger
-- ==============================================================================

CREATE OR REPLACE FUNCTION check_vehicle_document_compliance()
RETURNS TRIGGER AS $$
BEGIN
  -- If Fitness Certificate or Insurance is expired or updated with an expired date, ground the vehicle
  IF NEW.document_type IN ('FITNESS_CERTIFICATE', 'INSURANCE') THEN
    IF NEW.expiry_date < CURRENT_DATE THEN
      NEW.verification_status := 'EXPIRED';
      UPDATE vehicles 
      SET status = 'GROUNDED', updated_at = CURRENT_TIMESTAMP 
      WHERE id = NEW.vehicle_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

CREATE TRIGGER trg_vehicle_doc_compliance
BEFORE INSERT OR UPDATE ON vehicle_documents
FOR EACH ROW EXECUTE FUNCTION check_vehicle_document_compliance();

-- ==============================================================================
-- 3. Cross-School Validation: Prevent Assigning Routes from Different Schools
-- ==============================================================================

CREATE OR REPLACE FUNCTION verify_student_route_school_alignment()
RETURNS TRIGGER AS $$
DECLARE
  v_student_school_id UUID;
  v_morning_route_school_id UUID;
  v_afternoon_route_school_id UUID;
BEGIN
  -- Fetch student's enrolled school
  SELECT school_id INTO v_student_school_id 
  FROM students WHERE id = NEW.student_id;

  IF v_student_school_id IS NULL THEN
    RAISE EXCEPTION 'Data Integrity Error: Student record % does not exist.', NEW.student_id;
  END IF;

  -- Validate morning route belongs to the student's school
  IF NEW.morning_route_id IS NOT NULL THEN
    SELECT school_id INTO v_morning_route_school_id 
    FROM routes WHERE id = NEW.morning_route_id;

    IF v_morning_route_school_id IS DISTINCT FROM v_student_school_id THEN
      RAISE EXCEPTION 'Cross-School Assignment Violation: Morning route % belongs to school %, but student belongs to school %.',
        NEW.morning_route_id, v_morning_route_school_id, v_student_school_id;
    END IF;
  END IF;

  -- Validate afternoon route belongs to the student's school
  IF NEW.afternoon_route_id IS NOT NULL THEN
    SELECT school_id INTO v_afternoon_route_school_id 
    FROM routes WHERE id = NEW.afternoon_route_id;

    IF v_afternoon_route_school_id IS DISTINCT FROM v_student_school_id THEN
      RAISE EXCEPTION 'Cross-School Assignment Violation: Afternoon route % belongs to school %, but student belongs to school %.',
        NEW.afternoon_route_id, v_afternoon_route_school_id, v_student_school_id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql STABLE;

CREATE TRIGGER trg_verify_student_route_alignment
BEFORE INSERT OR UPDATE ON student_route_assignments
FOR EACH ROW EXECUTE FUNCTION verify_student_route_school_alignment();

-- ==============================================================================
-- 4. Temporary Stop Change: Validate Target Stop Belongs to Same Route
-- ==============================================================================

CREATE OR REPLACE FUNCTION verify_temporary_stop_change_route()
RETURNS TRIGGER AS $$
DECLARE
  v_orig_route_id UUID;
  v_target_route_id UUID;
BEGIN
  SELECT route_id INTO v_orig_route_id FROM route_stops WHERE id = NEW.original_stop_id;
  SELECT route_id INTO v_target_route_id FROM route_stops WHERE id = NEW.target_stop_id;

  IF v_orig_route_id IS DISTINCT FROM v_target_route_id THEN
    RAISE EXCEPTION 'Safety Violation: Temporary stop change must be along the same authorized route. Original route % != Target route %',
      v_orig_route_id, v_target_route_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql STABLE;

CREATE TRIGGER trg_verify_temporary_stop_same_route
BEFORE INSERT OR UPDATE ON temporary_stop_changes
FOR EACH ROW EXECUTE FUNCTION verify_temporary_stop_change_route();

-- ==============================================================================
-- 5. Primary Guardian Exclusivity Trigger
-- ==============================================================================

CREATE OR REPLACE FUNCTION enforce_single_primary_guardian()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.is_primary = TRUE THEN
    -- Demote any other guardian for this child to is_primary = FALSE
    UPDATE student_guardians
    SET is_primary = FALSE
    WHERE student_id = NEW.student_id AND id != NEW.id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_single_primary_guardian
AFTER INSERT OR UPDATE OF is_primary ON student_guardians
FOR EACH ROW
WHEN (NEW.is_primary = TRUE)
EXECUTE FUNCTION enforce_single_primary_guardian();

-- ==============================================================================
-- 6. Trip Completion Safety Check: Guard Against Unresolved Students
-- ==============================================================================

CREATE OR REPLACE FUNCTION check_trip_completion_reconciliation()
RETURNS TRIGGER AS $$
DECLARE
  v_unresolved_count INT;
BEGIN
  IF NEW.status = 'COMPLETED' AND OLD.status = 'IN_PROGRESS' THEN
    SELECT COUNT(*) INTO v_unresolved_count
    FROM trip_students
    WHERE trip_id = NEW.id AND status = 'PENDING';

    IF v_unresolved_count > 0 THEN
      RAISE EXCEPTION 'Operational Closeout Blocked: Trip % has % student(s) with PENDING boarding status. All students must be marked BOARDED, DROPPED, or ABSENT before trip completion.',
        NEW.id, v_unresolved_count;
    END IF;

    NEW.actual_end := COALESCE(NEW.actual_end, CURRENT_TIMESTAMP);
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_trip_completion_check
BEFORE UPDATE OF status ON trips
FOR EACH ROW EXECUTE FUNCTION check_trip_completion_reconciliation();
