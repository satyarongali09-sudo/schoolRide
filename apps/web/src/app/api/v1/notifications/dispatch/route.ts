import { NextRequest, NextResponse } from 'next/server';
import { dispatchPushNotification, NotificationEventType } from '@/lib/notifications';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { recipientProfileIds, title, body: msgBody, eventType, data } = body;

    if (!recipientProfileIds || !Array.isArray(recipientProfileIds) || recipientProfileIds.length === 0) {
      return NextResponse.json(
        { error: 'recipientProfileIds array is required' },
        { status: 400 }
      );
    }

    if (!title || !msgBody || !eventType) {
      return NextResponse.json(
        { error: 'title, body, and eventType are required' },
        { status: 400 }
      );
    }

    const result = await dispatchPushNotification({
      recipientProfileIds,
      title,
      body: msgBody,
      eventType: eventType as NotificationEventType,
      data,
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
