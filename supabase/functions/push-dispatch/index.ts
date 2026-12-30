import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'jsr:@supabase/supabase-js@2';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
    },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ success: false, message: 'Method not allowed' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
  const authHeader = req.headers.get('Authorization') || '';

  if (!authHeader.startsWith('Bearer ')) {
    return jsonResponse({ success: false, message: 'Missing bearer authorization' }, 401);
  }

  const supabaseCaller = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: callerData, error: callerErr } = await supabaseCaller.auth.getUser();
  if (callerErr || !callerData.user) {
    return jsonResponse({ success: false, message: 'Unauthorized JWT' }, 401);
  }

  const callerId = callerData.user.id;
  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ success: false, message: 'Invalid JSON payload' }, 400);
  }

  const title = String(body.title || 'SchoolRide Update').slice(0, 120);
  const messageBody = String(body.body || 'New transit update available.').slice(0, 400);
  const channelId = String(body.channelId || 'schoolride_student_transit');
  const tripId = typeof body.tripId === 'string' ? body.tripId : null;
  const selfTest = Boolean(body.selfTest);

  const targetProfileIds = new Set<string>();

  if (selfTest || !tripId) {
    targetProfileIds.add(callerId);
  } else {
    const [{ data: trip }, { data: driver }, { data: attendant }] = await Promise.all([
      supabaseAdmin.from('trips').select('id, driver_id, attendant_id').eq('id', tripId).maybeSingle(),
      supabaseAdmin.from('drivers').select('id').eq('profile_id', callerId).maybeSingle(),
      supabaseAdmin.from('attendants').select('id').eq('profile_id', callerId).maybeSingle(),
    ]);

    const isAssignedCrew =
      Boolean(trip) &&
      ((driver && trip.driver_id === driver.id) || (attendant && trip.attendant_id === attendant.id));

    if (!isAssignedCrew) {
      return jsonResponse(
        { success: false, message: 'Forbidden: caller is not assigned crew on this trip.' },
        403
      );
    }

    const { data: guardianLinks } = await supabaseAdmin
      .from('trip_students')
      .select('student_id, students!inner(id)')
      .eq('trip_id', tripId);

    const studentIds = (guardianLinks || []).map((r) => String(r.student_id));
    if (studentIds.length > 0) {
      const { data: sgRows } = await supabaseAdmin
        .from('student_guardians')
        .select('guardians!inner(profile_id)')
        .in('student_id', studentIds)
        .eq('receives_alerts', true);

      for (const row of sgRows || []) {
        const g = Array.isArray(row.guardians) ? row.guardians[0] : row.guardians;
        if (g?.profile_id) {
          targetProfileIds.add(String(g.profile_id));
        }
      }
    }
  }

  if (targetProfileIds.size === 0) {
    return jsonResponse({ success: true, dispatched: 0, message: 'No active recipients.' });
  }

  const { data: tokens } = await supabaseAdmin
    .from('device_push_tokens')
    .select('device_token')
    .in('profile_id', Array.from(targetProfileIds))
    .eq('is_active', true);

  const uniqueTokens = Array.from(
    new Set((tokens || []).map((t) => String(t.device_token)).filter(Boolean))
  );

  if (uniqueTokens.length === 0) {
    return jsonResponse({
      success: true,
      dispatched: 0,
      message: 'No registered Expo device push tokens found yet.',
    });
  }

  const expoMessages = uniqueTokens.map((to) => ({
    to,
    sound: 'default',
    title,
    body: messageBody,
    channelId,
    priority: channelId === 'schoolride_emergencies' ? 'high' : 'default',
    data: { tripId, type: String(body.eventType || 'TRANSIT_UPDATE') },
  }));

  let sentCount = 0;
  for (let i = 0; i < expoMessages.length; i += 100) {
    const chunk = expoMessages.slice(i, i + 100);
    const resp = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(chunk),
    });
    if (resp.ok) {
      sentCount += chunk.length;
    }
  }

  return jsonResponse({
    success: true,
    dispatched: sentCount,
    recipients: uniqueTokens.length,
  });
});
