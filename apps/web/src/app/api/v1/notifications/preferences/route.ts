import { NextRequest, NextResponse } from 'next/server';
import { createClient as createServerClient } from '@/lib/supabase/server';
import { getNotificationPreferences, updateNotificationPreferences } from '@/lib/notifications';

export async function GET(req: NextRequest) {
  const supabase = await createServerClient();
  const { data: { user }, error: authErr } = await supabase.auth.getUser();
  if (authErr || !user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }
  const requestedProfileId = req.nextUrl.searchParams.get('profileId');
  if (requestedProfileId && requestedProfileId !== user.id) {
    return NextResponse.json({ error: 'Forbidden: cannot view another user preferences' }, { status: 403 });
  }

  const prefs = await getNotificationPreferences(user.id);
  return NextResponse.json({ success: true, preferences: prefs });
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createServerClient();
    const { data: { user }, error: authErr } = await supabase.auth.getUser();
    if (authErr || !user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    let body: any;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Malformed JSON body' }, { status: 400 });
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'JSON object body is required' }, { status: 400 });
    }
    if (body?.profileId && body.profileId !== user.id) {
      return NextResponse.json({ error: 'Forbidden: cannot modify another user preferences' }, { status: 403 });
    }

    const sanitized: Record<string, unknown> = { profileId: user.id };
    for (const key of [
      'tripStarted',
      'busApproaching',
      'studentBoarded',
      'studentDropped',
      'announcements',
      'notifyApproaching',
      'notifyAnnouncements',
      'quietHoursStart',
      'quietHoursEnd',
    ]) {
      if (key in body) {
        if (key.startsWith('quietHours')) {
          if (body[key] !== null && typeof body[key] !== 'string') {
            return NextResponse.json({ error: `Invalid ${key} format` }, { status: 400 });
          }
          sanitized[key] = body[key];
        } else if (typeof body[key] === 'boolean') {
          sanitized[key] = body[key];
        } else {
          return NextResponse.json({ error: `Preference ${key} must be a boolean` }, { status: 400 });
        }
      }
    }

    await updateNotificationPreferences(sanitized as any);
    return NextResponse.json({ success: true, message: 'Preferences updated successfully' });
  } catch {
    return NextResponse.json({ error: 'Invalid preference update payload' }, { status: 400 });
  }
}
