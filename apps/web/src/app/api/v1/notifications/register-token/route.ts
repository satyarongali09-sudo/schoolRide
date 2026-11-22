import { NextRequest, NextResponse } from 'next/server';
import { registerDevicePushToken } from '@/lib/notifications';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { profileId, deviceToken, platform } = body;

    if (!profileId || !deviceToken) {
      return NextResponse.json(
        { error: 'profileId and deviceToken are required parameters' },
        { status: 400 }
      );
    }

    const validPlatform = ['IOS', 'ANDROID', 'WEB'].includes(platform) ? platform : 'ANDROID';

    const result = await registerDevicePushToken({
      profileId,
      deviceToken,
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
