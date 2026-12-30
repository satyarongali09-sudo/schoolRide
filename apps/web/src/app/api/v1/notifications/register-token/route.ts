import { NextRequest, NextResponse } from 'next/server';
import { createClient as createServerClient } from '@/lib/supabase/server';
import { registerDevicePushToken } from '@/lib/notifications';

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
    const { profileId, deviceToken, platform } = body;

    if (typeof deviceToken !== 'string' || deviceToken.trim().length < 8 || deviceToken.length > 512) {
      return NextResponse.json(
        { error: 'deviceToken is required and must be 8-512 characters' },
        { status: 400 }
      );
    }

    if (profileId && profileId !== user.id) {
      return NextResponse.json(
        { error: 'Forbidden: cannot register push token for another user' },
        { status: 403 }
      );
    }

    if (platform !== undefined && !['IOS', 'ANDROID', 'WEB'].includes(platform)) {
      return NextResponse.json(
        { error: 'Invalid platform; expected ANDROID, IOS, or WEB' },
        { status: 400 }
      );
    }
    const validPlatform = platform || 'ANDROID';

    const result = await registerDevicePushToken({
      profileId: user.id,
      deviceToken: deviceToken.trim(),
      platform: validPlatform,
    });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: 'Device push token registered successfully',
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Invalid request body' },
      { status: 400 }
    );
  }
}
