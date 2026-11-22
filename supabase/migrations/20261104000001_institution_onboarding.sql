-- ==============================================================================
-- SchoolRide Migration 008: Institution Onboarding, College Domain & Registration
-- Version: 1.0.0
-- Scope: institution_registrations table, profiles email column, and
--        pending approval access guards.
-- ==============================================================================

-- 1. Add Email to Profiles Master (if not present)
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email VARCHAR(255);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);

-- 2. Update Auth User Creation Trigger to sync Email
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER AS $$
DECLARE
  v_phone VARCHAR(20);
  v_full_name VARCHAR(255);
  v_email VARCHAR(255);
  v_json JSONB;
BEGIN
  v_json := to_jsonb(NEW);
  v_phone := COALESCE(v_json->>'phone', NEW.raw_user_meta_data->>'phone_number', '+919999999999');
  v_full_name := COALESCE(NEW.raw_user_meta_data->>'full_name', 'SchoolRide User');
  v_email := COALESCE(NEW.raw_user_meta_data->>'email', v_json->>'email', NULL);

  INSERT INTO public.profiles (id, phone_number, full_name, email, is_phone_verified, is_active)
  VALUES (
    NEW.id,
    v_phone,
    v_full_name,
    v_email,
    (v_json->>'phone_confirmed_at' IS NOT NULL),
    TRUE
  )
  ON CONFLICT (id) DO UPDATE
  SET 
    phone_number = EXCLUDED.phone_number,
    full_name = EXCLUDED.full_name,
    email = COALESCE(EXCLUDED.email, profiles.email),
    is_phone_verified = (v_json->>'phone_confirmed_at' IS NOT NULL),
    updated_at = CURRENT_TIMESTAMP;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth, pg_temp;

-- 4. Institution Registration Master Table
CREATE TABLE IF NOT EXISTS public.institution_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE,
  institution_type org_type NOT NULL DEFAULT 'SCHOOL',
  institution_name VARCHAR(255) NOT NULL,
  official_email VARCHAR(255) NOT NULL,
  contact_phone VARCHAR(20) NOT NULL,
  admin_name VARCHAR(255) NOT NULL,
  admin_designation VARCHAR(100),
  address TEXT NOT NULL,
  city VARCHAR(100) NOT NULL,
  state VARCHAR(100) NOT NULL,
  pincode VARCHAR(20) NOT NULL,
  approx_students INT NOT NULL DEFAULT 0,
  approx_vehicles INT NOT NULL DEFAULT 0,
  status org_status NOT NULL DEFAULT 'PENDING_APPROVAL',
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_inst_reg_org_id ON public.institution_registrations(organization_id);
CREATE INDEX IF NOT EXISTS idx_inst_reg_status ON public.institution_registrations(status);
CREATE INDEX IF NOT EXISTS idx_inst_reg_email ON public.institution_registrations(official_email);

-- 5. Extend auth.can_admin_school helper for College Admins and Transport Managers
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

  -- 2. School or College Admin or Transport Manager or Dispatcher assigned to this school
  IF EXISTS (
    SELECT 1 FROM public.user_roles ur
    JOIN public.organizations o ON o.id = ur.organization_id
    WHERE ur.profile_id = p_user_id 
      AND ur.role IN (
        'SCHOOL_ADMIN'::public.role_type,
        'COLLEGE_ADMIN'::public.role_type,
        'TRANSPORT_MANAGER'::public.role_type,
        'DISPATCHER'::public.role_type
      )
      AND ur.school_id = p_school_id
      AND o.status = 'ACTIVE'
  ) THEN
    RETURN TRUE;
  END IF;

  -- 3. Organization Admin of the organization owning this school (must be ACTIVE status)
  IF EXISTS (
    SELECT 1 FROM public.user_roles ur
    JOIN public.schools s ON s.organization_id = ur.organization_id
    JOIN public.organizations o ON o.id = ur.organization_id
    WHERE ur.profile_id = p_user_id 
      AND ur.role = 'ORG_ADMIN'::public.role_type
      AND s.id = p_school_id
      AND o.status = 'ACTIVE'
  ) THEN
    RETURN TRUE;
  END IF;

  RETURN FALSE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public, auth, pg_temp;

-- 6. Row Level Security on institution_registrations
GRANT ALL ON TABLE public.institution_registrations TO authenticated, anon;
ALTER TABLE public.institution_registrations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "super_admin_manage_institution_registrations" ON public.institution_registrations;
CREATE POLICY "super_admin_manage_institution_registrations"
  ON public.institution_registrations
  FOR ALL
  TO authenticated
  USING (auth.has_role('SUPER_ADMIN'::public.role_type))
  WITH CHECK (auth.has_role('SUPER_ADMIN'::public.role_type));

DROP POLICY IF EXISTS "institution_admin_view_own_registration" ON public.institution_registrations;
CREATE POLICY "institution_admin_view_own_registration"
  ON public.institution_registrations
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.organization_id = institution_registrations.organization_id
        AND ur.profile_id = auth.uid()
    )
  );
