import { NextRequest, NextResponse } from 'next/server';
import { getNotificationPreferences, updateNotificationPreferences } from '@/lib/notifications';

export async function GET(req: NextRequest) {
  const profileId = req.nextUrl.searchParams.get('profileId');
  if (!profileId) {
    return NextResponse.json({ error: 'profileId parameter required' }, { status: 400 });
  }

  const prefs = await getNotificationPreferences(profileId);
  return NextResponse.json({ success: true, preferences: prefs });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body?.profileId) {
      return NextResponse.json({ error: 'profileId required' }, { status: 400 });
    }

    await updateNotificationPreferences(body);
    return NextResponse.json({ success: true, message: 'Preferences updated successfully' });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Invalid body' }, { status: 400 });
  }
}
