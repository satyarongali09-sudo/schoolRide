import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'jsr:@supabase/supabase-js@2';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const OTP_TTL_SECONDS = 300;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const MAX_REQUESTS_IN_WINDOW = 5;
const MIN_RESEND_COOLDOWN_MS = 25 * 1000;
const MAX_VERIFY_ATTEMPTS = 5;

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
    },
  });
}

function normalizeIndianPhone(raw: string): string | null {
  const cleaned = String(raw || '').trim().replace(/[\s\-()]/g, '');
  let candidate = cleaned;
  if (/^[6-9]\d{9}$/.test(cleaned)) {
    candidate = `+91${cleaned}`;
  } else if (/^91[6-9]\d{9}$/.test(cleaned)) {
    candidate = `+${cleaned}`;
  }
  if (!/^\+91[6-9]\d{9}$/.test(candidate)) {
    return null;
  }
  return candidate;
}

function generateSixDigitOtp(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(100000 + (arr[0] % 900000));
}

function generateHexSalt(byteLen = 12): string {
  const bytes = new Uint8Array(byteLen);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function tryFreeTextbeltSms(phone: string, otp: string): Promise<{ delivered: boolean; reason?: string }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const key = Deno.env.get('TEXTBELT_API_KEY') || 'textbelt';
    const resp = await fetch('https://textbelt.com/text', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone,
        message: `Your SchoolRide Parent verification OTP is ${otp}. Valid for 5 minutes.`,
        key,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!resp.ok) {
      return { delivered: false, reason: `HTTP ${resp.status}` };
    }
    const json = await resp.json();
    return { delivered: Boolean(json?.success), reason: json?.error };
  } catch (err) {
    return { delivered: false, reason: err instanceof Error ? err.message : 'Timeout' };
  }
}

async function tryExpoPushOtp(tokens: string[], otp: string): Promise<boolean> {
  if (tokens.length === 0) return false;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const messages = tokens.slice(0, 5).map((to) => ({
      to,
      sound: 'default',
      title: 'SchoolRide Verification Code',
      body: `Your 6-digit Parent Login OTP is ${otp} (valid for 5 minutes).`,
      channelId: 'schoolride_otp_verification',
      priority: 'high',
      data: { type: 'OTP_VERIFICATION' },
    }));
    const resp = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(messages),
      signal: controller.signal,
    });
    clearTimeout(timer);
    return resp.ok;
  } catch {
    return false;
  }
}

async function findAuthUserByPhone(
  supabaseAdmin: ReturnType<typeof createClient>,
  phone: string
) {
  const phoneNoPlus = phone.replace(/^\+/, '');
  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('id, full_name, phone_number, is_active')
    .in('phone_number', [phone, phoneNoPlus])
    .maybeSingle();

  if (profile?.id) {
    const { data: userRes } = await supabaseAdmin.auth.admin.getUserById(profile.id);
    if (userRes?.user) {
      return { authUser: userRes.user, profile };
    }
  }

  let page = 1;
  while (page <= 5) {
    const { data: listRes } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 200 });
    const users = listRes?.users || [];
    const match = users.find((u) => {
      const p = String(u.phone || '').replace(/^\+/, '');
      const mp = String(u.user_metadata?.phone_number || '').replace(/^\+/, '');
      return p === phoneNoPlus || mp === phoneNoPlus;
    });
    if (match) {
      return { authUser: match, profile: profile || null };
    }
    if (users.length < 200) break;
    page += 1;
  }

  return { authUser: null, profile: null };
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

  if (!supabaseUrl || !serviceRoleKey || !anonKey) {
    return jsonResponse({ success: false, message: 'Edge auth environment misconfigured' }, 500);
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const supabaseAnon = createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ success: false, message: 'Invalid JSON request body' }, 400);
  }

  const action = String(body.action || '').trim().toLowerCase();
  const phone = normalizeIndianPhone(String(body.phone || ''));
  if (!phone) {
    return jsonResponse(
      { success: false, message: 'Please enter a valid 10-digit Indian mobile number (+91).' },
      400
    );
  }

  if (action === 'request') {
    const windowIso = new Date(Date.now() - RATE_LIMIT_WINDOW_MS).toISOString();
    const { data: recentChallenges } = await supabaseAdmin
      .from('phone_otp_challenges')
      .select('id, created_at')
      .eq('phone_number', phone)
      .gte('created_at', windowIso)
      .order('created_at', { ascending: false });

    if (recentChallenges && recentChallenges.length > 0) {
      const latestMs = new Date(recentChallenges[0].created_at).getTime();
      if (Date.now() - latestMs < MIN_RESEND_COOLDOWN_MS) {
        const waitSec = Math.ceil((MIN_RESEND_COOLDOWN_MS - (Date.now() - latestMs)) / 1000);
        return jsonResponse(
          {
            success: false,
            message: `Please wait ${waitSec}s before requesting another OTP code.`,
          },
          429
        );
      }
      if (recentChallenges.length >= MAX_REQUESTS_IN_WINDOW) {
        return jsonResponse(
          {
            success: false,
            message: 'Too many OTP requests in 15 minutes. Please try again shortly.',
          },
          429
        );
      }
    }

    const otp = generateSixDigitOtp();
    const salt = generateHexSalt(12);
    const otpHash = await sha256Hex(`${salt}:${otp}`);
    const expiresAt = new Date(Date.now() + OTP_TTL_SECONDS * 1000).toISOString();

    await supabaseAdmin
      .from('phone_otp_challenges')
      .update({ consumed_at: new Date().toISOString() })
      .eq('phone_number', phone)
      .is('consumed_at', null);

    const { profile } = await findAuthUserByPhone(supabaseAdmin, phone);
    const accountExists = Boolean(profile?.id);
    let roleHint: 'PARENT' | 'DRIVER' | 'ATTENDANT' | 'NEW_PARENT' = 'NEW_PARENT';

    let pushTokens: string[] = [];
    if (profile?.id) {
      const [{ data: roleRows }, { data: tokenRows }] = await Promise.all([
        supabaseAdmin.from('user_roles').select('role').eq('profile_id', profile.id),
        supabaseAdmin
          .from('device_push_tokens')
          .select('device_token')
          .eq('profile_id', profile.id)
          .eq('is_active', true),
      ]);
      const roles = (roleRows || []).map((r) => String(r.role));
      if (roles.includes('PRIMARY_PARENT') || roles.includes('SECONDARY_GUARDIAN')) {
        roleHint = 'PARENT';
      } else if (roles.includes('DRIVER')) {
        roleHint = 'DRIVER';
      } else if (roles.includes('ATTENDANT')) {
        roleHint = 'ATTENDANT';
      } else {
        roleHint = 'PARENT';
      }
      pushTokens = (tokenRows || []).map((t) => String(t.device_token)).filter(Boolean);
    }

    const expoPushSent = await tryExpoPushOtp(pushTokens, otp);
    const shouldTrySms = body.tryFreeSms !== false;
    const smsRes = shouldTrySms ? await tryFreeTextbeltSms(phone, otp) : { delivered: false };

    const deliveryChannel = smsRes.delivered
      ? 'FREE_SMS_TEXTBELT'
      : expoPushSent
        ? 'EXPO_PUSH_NOTIFICATION'
        : 'ANDROID_NOTIFICATION';

    const { data: inserted, error: insertError } = await supabaseAdmin
      .from('phone_otp_challenges')
      .insert({
        phone_number: phone,
        otp_hash: otpHash,
        salt,
        delivery_channel: deliveryChannel,
        expires_at: expiresAt,
      })
      .select('id')
      .single();

    if (insertError) {
      return jsonResponse({ success: false, message: 'Unable to issue OTP challenge.' }, 500);
    }

    return jsonResponse({
      success: true,
      challengeId: inserted.id,
      expiresInSeconds: OTP_TTL_SECONDS,
      deliveryChannel,
      freeSmsDelivered: smsRes.delivered,
      expoPushSent,
      message: smsRes.delivered
        ? `6-digit SMS OTP sent to ${phone}.`
        : 'If eligible, a 6-digit verification code has been dispatched out-of-band.',
    });
  }

  if (action === 'verify') {
    const otpInput = String(body.otp || '').trim();
    const fullName = String(body.fullName || '').trim();

    if (!/^\d{6}$/.test(otpInput)) {
      return jsonResponse({ success: false, message: 'OTP must be exactly 6 digits.' }, 400);
    }

    const { data: challenge } = await supabaseAdmin
      .from('phone_otp_challenges')
      .select('id, otp_hash, salt, attempts, max_attempts, expires_at')
      .eq('phone_number', phone)
      .is('consumed_at', null)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!challenge) {
      return jsonResponse(
        { success: false, message: 'No active OTP challenge found. Please request a new code.' },
        400
      );
    }

    if (new Date(challenge.expires_at).getTime() < Date.now()) {
      await supabaseAdmin
        .from('phone_otp_challenges')
        .update({ consumed_at: new Date().toISOString() })
        .eq('id', challenge.id);
      return jsonResponse(
        { success: false, message: 'Verification code expired. Request a new code.' },
        400
      );
    }

    if (challenge.attempts >= challenge.max_attempts) {
      return jsonResponse(
        { success: false, message: 'Too many incorrect attempts. Request a new OTP code.' },
        429
      );
    }

    const computedHash = await sha256Hex(`${challenge.salt}:${otpInput}`);
    if (computedHash !== challenge.otp_hash) {
      const nextAttempts = challenge.attempts + 1;
      await supabaseAdmin
        .from('phone_otp_challenges')
        .update({ attempts: nextAttempts })
        .eq('id', challenge.id);
      const remaining = Math.max(0, MAX_VERIFY_ATTEMPTS - nextAttempts);
      return jsonResponse(
        {
          success: false,
          message:
            remaining > 0
              ? `Incorrect 6-digit code. ${remaining} attempt(s) remaining.`
              : 'Verification locked for this code. Request a new OTP.',
        },
        401
      );
    }

    await supabaseAdmin
      .from('phone_otp_challenges')
      .update({ consumed_at: new Date().toISOString() })
      .eq('id', challenge.id);

    const digits = phone.replace(/\D/g, '');
    let { authUser } = await findAuthUserByPhone(supabaseAdmin, phone);
    let isNewUser = false;

    if (!authUser) {
      isNewUser = true;
      const syntheticEmail = `parent.${digits}@users.schoolride.in`;
      const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
        phone,
        phone_confirm: true,
        email: syntheticEmail,
        email_confirm: true,
        user_metadata: {
          full_name: fullName || 'SchoolRide Parent',
          phone_number: phone,
        },
      });
      if (createErr || !created.user) {
        return jsonResponse(
          { success: false, message: createErr?.message || 'Unable to provision parent account.' },
          500
        );
      }
      authUser = created.user;
    }

  const { data: otpRows } = await supabaseAdmin
    .from('user_roles')
    .select('role')
    .eq('profile_id', authUser.id)
    .in('role', ['SUPER_ADMIN', 'ORG_ADMIN', 'SCHOOL_ADMIN', 'DISPATCHER']);
  if (otpRows && otpRows.length > 0) {
    return jsonResponse(
      { success: false, message: 'Administrator accounts must sign in with email and password.' },
      403
    );
  }

  let userEmail = authUser.email;
    if (!userEmail) {
      userEmail = `parent.${digits}@users.schoolride.in`;
      await supabaseAdmin.auth.admin.updateUserById(authUser.id, {
        email: userEmail,
        email_confirm: true,
        phone,
        phone_confirm: true,
      });
    } else if (!authUser.phone_confirmed_at) {
      await supabaseAdmin.auth.admin.updateUserById(authUser.id, {
        phone,
        phone_confirm: true,
      });
    }

    const { data: existingProf } = await supabaseAdmin
      .from('profiles')
      .select('full_name')
      .eq('id', authUser.id)
      .maybeSingle();

    const resolvedName =
      fullName.length >= 2
        ? fullName
        : existingProf?.full_name ||
          (typeof authUser.user_metadata?.full_name === 'string' && authUser.user_metadata.full_name.trim()) ||
          'SchoolRide Parent';

    await supabaseAdmin
      .from('profiles')
      .upsert(
        {
          id: authUser.id,
          phone_number: phone,
          full_name: resolvedName,
          email: userEmail,
          is_phone_verified: true,
          is_active: true,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );

    const { data: linkData, error: linkError } = await supabaseAdmin.auth.admin.generateLink({
      type: 'magiclink',
      email: userEmail,
    });

    const hashedToken = linkData?.properties?.hashed_token;
    if (linkError || !hashedToken) {
      return jsonResponse(
        { success: false, message: linkError?.message || 'Unable to mint authenticated session.' },
        500
      );
    }

    const { data: sessionRes, error: verifyErr } = await supabaseAnon.auth.verifyOtp({
      token_hash: hashedToken,
      type: 'magiclink',
    });

    if (verifyErr || !sessionRes.session || !sessionRes.user) {
      return jsonResponse(
        { success: false, message: verifyErr?.message || 'Session exchange failed.' },
        500
      );
    }

    return jsonResponse({
      success: true,
      isNewUser,
      session: {
        access_token: sessionRes.session.access_token,
        refresh_token: sessionRes.session.refresh_token,
        expires_at: sessionRes.session.expires_at,
        token_type: sessionRes.session.token_type,
      },
      user: sessionRes.user,
      message: 'Phone OTP verified and authenticated with database.',
    });
  }

  return jsonResponse({ success: false, message: 'Unsupported action. Use request or verify.' }, 400);
});
