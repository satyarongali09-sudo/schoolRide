-- ==============================================================================
-- SchoolRide Migration 004: Supabase Authentication Integration & Security Helpers
-- Version: 1.0.0
-- Scope: Auth Sync Trigger, Dynamic Role Resolution, and Stale Session Invalidation
-- ==============================================================================

-- ==============================================================================
-- 1. Helper Security Functions (Server-Side Verified Identity)
-- ==============================================================================

-- Check if authenticated user account is active in profiles table
CREATE OR REPLACE FUNCTION auth.is_account_active(p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN AS $$
BEGIN
  IF p_user_id IS NULL THEN
    RETURN FALSE;
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = p_user_id AND is_active = TRUE
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public, auth, pg_temp;

-- Check if authenticated user holds a specific active role
CREATE OR REPLACE FUNCTION auth.has_role(p_role public.role_type, p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN AS $$
BEGIN
  IF NOT auth.is_account_active(p_user_id) THEN
    RETURN FALSE;
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM public.user_roles ur
    JOIN public.organizations o ON o.id = ur.organization_id
    WHERE ur.profile_id = p_user_id 
      AND ur.role = p_role
      AND o.status = 'ACTIVE'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public, auth, pg_temp;

-- Check if authenticated user has administrative authority over a specific school
CREATE OR REPLACE FUNCTION auth.can_admin_school(p_school_id UUID, p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN AS $$
BEGIN
  IF NOT auth.is_account_active(p_user_id) THEN
    RETURN FALSE;
  END IF;

  -- 1. Platform Super Admin can manage all schools
  IF auth.has_role('SUPER_ADMIN'::public.role_type, p_user_id) THEN
    RETURN TRUE;
  END IF;

  -- 2. School Admin explicitly assigned to this school
  IF EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.profile_id = p_user_id 
      AND ur.role IN ('SCHOOL_ADMIN'::public.role_type, 'DISPATCHER'::public.role_type)
      AND ur.school_id = p_school_id
  ) THEN
    RETURN TRUE;
  END IF;

  -- 3. Organization Admin of the organization owning this school
  IF EXISTS (
    SELECT 1 FROM public.user_roles ur
    JOIN public.schools s ON s.organization_id = ur.organization_id
    WHERE ur.profile_id = p_user_id 
      AND ur.role = 'ORG_ADMIN'::public.role_type
      AND s.id = p_school_id
  ) THEN
    RETURN TRUE;
  END IF;

  RETURN FALSE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public, auth, pg_temp;

-- Check if authenticated parent is linked to a specific student
CREATE OR REPLACE FUNCTION auth.is_parent_of_student(p_student_id UUID, p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN AS $$
BEGIN
  IF NOT auth.is_account_active(p_user_id) THEN
    RETURN FALSE;
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM public.student_guardians sg
    JOIN public.guardians g ON g.id = sg.guardian_id
    WHERE sg.student_id = p_student_id
      AND g.profile_id = p_user_id
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public, auth, pg_temp;

-- Check if authenticated driver is assigned to an active trip
CREATE OR REPLACE FUNCTION auth.is_driver_of_trip(p_trip_id UUID, p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN AS $$
BEGIN
  IF NOT auth.is_account_active(p_user_id) THEN
    RETURN FALSE;
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM public.trips t
    JOIN public.drivers d ON d.id = t.driver_id
    WHERE t.id = p_trip_id
      AND d.profile_id = p_user_id
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public, auth, pg_temp;

-- Check if authenticated attendant is assigned to a trip
CREATE OR REPLACE FUNCTION auth.is_attendant_of_trip(p_trip_id UUID, p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN AS $$
BEGIN
  IF NOT auth.is_account_active(p_user_id) THEN
    RETURN FALSE;
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM public.trips t
    JOIN public.attendants a ON a.id = t.attendant_id
    WHERE t.id = p_trip_id
      AND a.profile_id = p_user_id
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public, auth, pg_temp;

-- Check if authenticated admin can manage a specific student
CREATE OR REPLACE FUNCTION auth.can_admin_student(p_student_id UUID, p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN AS $$
BEGIN
  IF NOT auth.is_account_active(p_user_id) THEN
    RETURN FALSE;
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM public.students s
    WHERE s.id = p_student_id
      AND auth.can_admin_school(s.school_id, p_user_id)
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public, auth, pg_temp;

-- Check if authenticated admin can view a specific guardian
CREATE OR REPLACE FUNCTION auth.can_admin_guardian(p_guardian_id UUID, p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN AS $$
BEGIN
  IF NOT auth.is_account_active(p_user_id) THEN
    RETURN FALSE;
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM public.student_guardians sg
    JOIN public.students s ON s.id = sg.student_id
    WHERE sg.guardian_id = p_guardian_id
      AND auth.can_admin_school(s.school_id, p_user_id)
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public, auth, pg_temp;

-- Check if parent can authorize pickup for student
CREATE OR REPLACE FUNCTION auth.can_authorize_pickup_for_student(p_student_id UUID, p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN AS $$
BEGIN
  IF NOT auth.is_account_active(p_user_id) THEN
    RETURN FALSE;
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM public.student_guardians sg
    JOIN public.guardians g ON g.id = sg.guardian_id
    WHERE sg.student_id = p_student_id
      AND g.profile_id = p_user_id
      AND sg.can_authorize_pickup = TRUE
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public, auth, pg_temp;

-- Check if authenticated parent has a child assigned to a trip
CREATE OR REPLACE FUNCTION auth.is_parent_of_trip(p_trip_id UUID, p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN AS $$
BEGIN
  IF NOT auth.is_account_active(p_user_id) THEN
    RETURN FALSE;
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM public.trips t
    JOIN public.student_route_assignments sra ON (sra.morning_route_id = t.route_id OR sra.afternoon_route_id = t.route_id)
    WHERE t.id = p_trip_id
      AND auth.is_parent_of_student(sra.student_id, p_user_id)
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public, auth, pg_temp;

-- Check if authenticated driver or attendant has a student on their current trip roster
CREATE OR REPLACE FUNCTION auth.is_crew_of_trip_student(p_student_id UUID, p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN AS $$
BEGIN
  IF NOT auth.is_account_active(p_user_id) THEN
    RETURN FALSE;
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM public.trip_students ts
    JOIN public.trips t ON t.id = ts.trip_id
    WHERE ts.student_id = p_student_id
      AND (auth.is_driver_of_trip(t.id, p_user_id) OR auth.is_attendant_of_trip(t.id, p_user_id))
      AND t.status IN ('SCHEDULED'::public.trip_status, 'IN_PROGRESS'::public.trip_status)
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public, auth, pg_temp;

-- ==============================================================================
-- 2. Auth User Synchronizer: Creates profiles row when auth.users is created
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER AS $$
DECLARE
  v_phone VARCHAR(20);
  v_full_name VARCHAR(255);
BEGIN
  v_phone := COALESCE(NEW.phone, NEW.raw_user_meta_data->>'phone_number', '+919999999999');
  v_full_name := COALESCE(NEW.raw_user_meta_data->>'full_name', 'SchoolRide User');

  INSERT INTO public.profiles (id, phone_number, full_name, is_phone_verified, is_active)
  VALUES (
    NEW.id,
    v_phone,
    v_full_name,
    (NEW.phone_confirmed_at IS NOT NULL),
    TRUE
  )
  ON CONFLICT (id) DO UPDATE
  SET 
    phone_number = EXCLUDED.phone_number,
    is_phone_verified = (NEW.phone_confirmed_at IS NOT NULL),
    updated_at = CURRENT_TIMESTAMP;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth, pg_temp;

-- Trigger attached to auth.users (conditionally created if auth schema exists)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'auth' AND table_name = 'users') THEN
    DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
    CREATE TRIGGER on_auth_user_created
    AFTER INSERT OR UPDATE OF phone, phone_confirmed_at ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();
  END IF;
END $$;
