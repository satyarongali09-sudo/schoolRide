import { NextRequest, NextResponse } from 'next/server';
import { createClient as createServerClient } from '@/lib/supabase/server';
import { createServiceRoleClient } from '@/lib/supabase/service-role';

async function requireSuperAdmin() {
  const serverSupabase = await createServerClient();
  const { data: { user }, error } = await serverSupabase.auth.getUser();
  if (error || !user) {
    return { ok: false as const, response: NextResponse.json({ success: false, error: 'Authentication required' }, { status: 401 }) };
  }
  const { data: roles } = await serverSupabase
    .from('user_roles')
    .select('role')
    .eq('profile_id', user.id)
    .eq('role', 'SUPER_ADMIN');
  if (!roles || roles.length === 0) {
    return { ok: false as const, response: NextResponse.json({ success: false, error: 'Forbidden: SUPER_ADMIN role required' }, { status: 403 }) };
  }
  return { ok: true as const, user };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_REG_STATUSES = new Set(['PENDING_APPROVAL', 'ACTIVE', 'SUSPENDED']);

export async function GET(req: NextRequest) {
  try {
    const auth = await requireSuperAdmin();
    if (!auth.ok) return auth.response;
    const supabase = createServiceRoleClient();
    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');

    if (status && !ALLOWED_REG_STATUSES.has(status)) {
      return NextResponse.json(
        { success: false, error: 'Invalid status filter' },
        { status: 400 }
      );
    }

    let query = supabase
      .from('institution_registrations')
      .select('*, organizations(id, name, slug, status, org_type)')
      .order('created_at', { ascending: false });

    if (status) {
      query = query.eq('status', status);
    }

    const { data, error } = await query;

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      registrations: data || [],
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireSuperAdmin();
    if (!auth.ok) return auth.response;
    let body: any;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ success: false, error: 'Malformed JSON body' }, { status: 400 });
    }
    const { registrationId, action, rejectionReason } = body || {};

    if (!registrationId || !UUID_RE.test(String(registrationId)) || !['APPROVE', 'REJECT'].includes(action)) {
      return NextResponse.json(
        { success: false, error: 'Valid UUID registrationId and action (APPROVE|REJECT) are required' },
        { status: 400 }
      );
    }
    const supabase = createServiceRoleClient();

    // 1. Fetch current registration
    const { data: reg, error: fetchErr } = await supabase
      .from('institution_registrations')
      .select('*, organizations(id)')
      .eq('id', registrationId)
      .single();

    if (fetchErr || !reg) {
      return NextResponse.json(
        { success: false, error: 'Registration record not found' },
        { status: 404 }
      );
    }

    const newStatus = action === 'APPROVE' ? 'ACTIVE' : 'SUSPENDED';

    if (reg.status === newStatus) {
      return NextResponse.json(
        { success: false, error: `Registration is already ${newStatus}.` },
        { status: 409 }
      );
    }

    // 2. Update institution registration
    const { error: updateRegErr } = await supabase
      .from('institution_registrations')
      .update({
        status: newStatus,
        reviewed_at: new Date().toISOString(),
        rejection_reason: action === 'REJECT' ? rejectionReason || 'Failed verification checks' : null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', registrationId);

    if (updateRegErr) {
      return NextResponse.json(
        { success: false, error: `Failed to update registration: ${updateRegErr.message}` },
        { status: 500 }
      );
    }

    // 3. Update the organization status so the admin can log in and manage data
    if (reg.organization_id) {
      const { error: orgErr } = await supabase
        .from('organizations')
        .update({
          status: newStatus,
          updated_at: new Date().toISOString(),
        })
        .eq('id', reg.organization_id);

      if (orgErr) {
        console.error('Failed to update organization status:', orgErr);
      }
    }

    return NextResponse.json({
      success: true,
      message: `Institution successfully ${action === 'APPROVE' ? 'approved and activated' : 'rejected'}.`,
      status: newStatus,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
