import { NextRequest, NextResponse } from 'next/server';
import { createClient as createServerClient } from '@/lib/supabase/server';
import { dispatchPushNotification, NotificationEventType } from '@/lib/notifications';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_EVENTS = new Set<NotificationEventType>([
  'TRIP_STARTED',
  'BUS_APPROACHING',
  'STUDENT_BOARDED',
  'STUDENT_DROPPED',
  'STUDENT_ABSENT',
  'EMERGENCY_ALERT',
  'CAMPUS_CLOSURE',
]);

export async function POST(req: NextRequest) {
  try {
    const supabase = await createServerClient();
    const { data: { user }, error: authErr } = await supabase.auth.getUser();
    if (authErr || !user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    const { data: allowedRoles } = await supabase
      .from('user_roles')
      .select('role, school_id, organization_id')
      .eq('profile_id', user.id)
      .in('role', ['SUPER_ADMIN', 'ORG_ADMIN', 'SCHOOL_ADMIN', 'DISPATCHER', 'DRIVER', 'ATTENDANT']);
    if (!allowedRoles || allowedRoles.length === 0) {
      return NextResponse.json({ error: 'Forbidden: insufficient role to dispatch notifications' }, { status: 403 });
    }

    let body: any;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Malformed JSON body' }, { status: 400 });
    }
    const { recipientProfileIds, title, body: msgBody, eventType, data } = body || {};

    if (!recipientProfileIds || !Array.isArray(recipientProfileIds) || recipientProfileIds.length === 0) {
      return NextResponse.json(
        { error: 'recipientProfileIds array is required' },
        { status: 400 }
      );
    }

    if (recipientProfileIds.length > 200 || !recipientProfileIds.every((id) => typeof id === 'string' && UUID_RE.test(id))) {
      return NextResponse.json(
        { error: 'recipientProfileIds must contain 1-200 valid UUID strings' },
        { status: 400 }
      );
    }

    if (typeof title !== 'string' || !title.trim() || typeof msgBody !== 'string' || !msgBody.trim()) {
      return NextResponse.json(
        { error: 'Non-empty title and body strings are required' },
        { status: 400 }
      );
    }

    if (!ALLOWED_EVENTS.has(eventType as NotificationEventType)) {
      return NextResponse.json(
        { error: 'Invalid notification eventType' },
        { status: 400 }
      );
    }

    // Non-SUPER_ADMIN callers may only target recipients within their own school/organization
    const isSuperAdmin = allowedRoles.some((r) => r.role === 'SUPER_ADMIN');
    if (!isSuperAdmin) {
      const orgIds = Array.from(new Set(allowedRoles.map((r) => r.organization_id).filter(Boolean)));
      const schoolIds = Array.from(new Set(allowedRoles.map((r) => r.school_id).filter(Boolean)));
      const { data: scopedRoles } = await supabase
        .from('user_roles')
        .select('profile_id, school_id, organization_id')
        .in('profile_id', recipientProfileIds);

      const allowedTargets = new Set(
        (scopedRoles || [])
          .filter(
            (r) =>
              (r.school_id && schoolIds.includes(r.school_id)) ||
              (r.organization_id && orgIds.includes(r.organization_id))
          )
          .map((r) => r.profile_id)
      );
      if (recipientProfileIds.some((id) => id !== user.id && !allowedTargets.has(id))) {
        return NextResponse.json(
          { error: 'Forbidden: cannot dispatch notifications to users outside your institution' },
          { status: 403 }
        );
      }
    }

    const result = await dispatchPushNotification({
      recipientProfileIds,
      title: title.trim().slice(0, 120),
      body: msgBody.trim().slice(0, 500),
      eventType: eventType as NotificationEventType,
      data: data && typeof data === 'object' ? data : undefined,
    });

    return NextResponse.json({
      success: true,
      result,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
