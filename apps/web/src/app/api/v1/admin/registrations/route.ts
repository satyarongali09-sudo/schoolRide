import { NextRequest, NextResponse } from 'next/server';
import { createServiceRoleClient } from '@/lib/supabase/service-role';

export async function GET(req: NextRequest) {
  try {
    const supabase = createServiceRoleClient();
    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');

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
    const supabase = createServiceRoleClient();
    const body = await req.json();
    const { registrationId, action, rejectionReason } = body;

    if (!registrationId || !['APPROVE', 'REJECT'].includes(action)) {
      return NextResponse.json(
        { success: false, error: 'registrationId and valid action (APPROVE|REJECT) are required' },
        { status: 400 }
      );
    }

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
