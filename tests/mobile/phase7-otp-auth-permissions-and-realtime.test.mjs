import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const mobileRoot = path.resolve(process.cwd(), 'apps/mobile/src');

function createTsLoader(overrides = {}) {
  const cache = new Map();

  function load(relPath) {
    if (cache.has(relPath)) return cache.get(relPath);
    const fullPath = path.join(mobileRoot, relPath);
    const source = fs.readFileSync(fullPath, 'utf-8');
    const transpiled = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
    }).outputText;

    const mod = { exports: {} };
    cache.set(relPath, mod.exports);

    const customRequire = (specifier) => {
      if (overrides[specifier]) return overrides[specifier];
      if (specifier.startsWith('.')) {
        const resolvedBase = path.resolve(path.dirname(fullPath), specifier);
        const candidates = [
          resolvedBase,
          `${resolvedBase}.ts`,
          `${resolvedBase}.tsx`,
          path.join(resolvedBase, 'index.ts'),
        ];
        for (const candidate of candidates) {
          if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
            return load(path.relative(mobileRoot, candidate));
          }
        }
      }
      if (specifier === 'expo-notifications') {
        return overrides.__notifications || {
          setNotificationHandler: () => {},
          setNotificationChannelAsync: async () => {},
          getPermissionsAsync: async () => ({ status: 'granted', canAskAgain: true }),
          requestPermissionsAsync: async () => ({ status: 'granted', canAskAgain: true }),
          getExpoPushTokenAsync: async () => ({ data: 'ExponentPushToken[test-token]' }),
          scheduleNotificationAsync: async () => 'notif-test-id',
          AndroidImportance: { MAX: 5, HIGH: 4, DEFAULT: 3 },
        };
      }
      if (specifier === 'expo-location') {
        return overrides.__location || {
          getForegroundPermissionsAsync: async () => ({ status: 'granted', canAskAgain: true }),
          requestForegroundPermissionsAsync: async () => ({ status: 'granted', canAskAgain: true }),
          getBackgroundPermissionsAsync: async () => ({ status: 'granted', canAskAgain: true }),
          requestBackgroundPermissionsAsync: async () => ({ status: 'granted', canAskAgain: true }),
        };
      }
      if (specifier === 'expo-secure-store') {
        return {
          AFTER_FIRST_UNLOCK: 1,
          isAvailableAsync: async () => false,
          getItemAsync: async () => null,
          setItemAsync: async () => {},
          deleteItemAsync: async () => {},
        };
      }
      if (specifier === 'react-native') {
        return {
          Platform: { OS: 'android', Version: 34 },
          Linking: { openSettings: async () => {} },
        };
      }
      if (specifier === 'zustand') {
        return {
          create: (fn) => {
            let state;
            const set = (partial) => {
              const next = typeof partial === 'function' ? partial(state) : partial;
              state = { ...state, ...next };
            };
            const get = () => state;
            state = fn(set, get);
            const hook = (selector) => (selector ? selector(state) : state);
            hook.getState = () => state;
            hook.setState = set;
            return hook;
          },
        };
      }
      return require(specifier);
    };

    const fn = new vm.Script(`(function(exports, require, module) {\n${transpiled}\n})`).runInThisContext();
    fn(mod.exports, customRequire, mod);
    cache.set(relPath, mod.exports);
    return mod.exports;
  }

  return load;
}

describe('Phase 7: Live Free OTP Auth, Android Permissions & Realtime Alert Gating', () => {
  test('1. Permissions Readiness: Parent requires notifications only; Driver requires notifications + foreground + background GPS', () => {
    const load = createTsLoader();
    const { evaluatePermissionsReadiness } = load('services/permissions.service.ts');

    const parentReady = evaluatePermissionsReadiness(
      {
        notificationsGranted: true,
        notificationsCanAskAgain: true,
        locationForegroundGranted: false,
        locationForegroundCanAskAgain: true,
        locationBackgroundGranted: false,
        locationBackgroundCanAskAgain: true,
      },
      'PARENT'
    );
    assert.equal(parentReady.allRequiredGranted, true);
    assert.deepEqual(parentReady.missingLabels, []);

    const driverIncomplete = evaluatePermissionsReadiness(
      {
        notificationsGranted: true,
        notificationsCanAskAgain: true,
        locationForegroundGranted: true,
        locationForegroundCanAskAgain: true,
        locationBackgroundGranted: false,
        locationBackgroundCanAskAgain: true,
      },
      'DRIVER'
    );
    assert.equal(driverIncomplete.allRequiredGranted, false);
    assert.deepEqual(driverIncomplete.missingLabels, ['Background Route Location']);
  });

  test('2. Notification Channels & Tier 1 Alert Gating: OTP + CUSTODY channels exist; Emergency/Custody cannot be silenced', () => {
    const load = createTsLoader();
    const {
      NOTIFICATION_CHANNELS,
      classifyNotificationCategory,
      shouldDeliverRealtimeAlert,
    } = load('services/notification.service.ts');

    assert.equal(NOTIFICATION_CHANNELS.OTP, 'schoolride_otp_verification');
    assert.equal(NOTIFICATION_CHANNELS.CUSTODY, 'schoolride_custody');
    assert.equal(NOTIFICATION_CHANNELS.EMERGENCY, 'schoolride_emergencies');
    assert.equal(NOTIFICATION_CHANNELS.TRANSIT, 'schoolride_student_transit');

    assert.equal(classifyNotificationCategory({ event_type: 'EMERGENCY_SOS' }), 'EMERGENCY');
    assert.equal(classifyNotificationCategory({ event_type: 'STUDENT_BOARDED' }), 'CUSTODY');
    assert.equal(classifyNotificationCategory({ route_stop_id: 'stop-1', status: 'ARRIVED' }), 'TRANSIT');

    const mutedOptionalPrefs = { notifyApproaching: false, notifyAnnouncements: false };
    assert.equal(shouldDeliverRealtimeAlert('EMERGENCY', mutedOptionalPrefs), true);
    assert.equal(shouldDeliverRealtimeAlert('CUSTODY', mutedOptionalPrefs), true);
    assert.equal(
      shouldDeliverRealtimeAlert('TRANSIT', mutedOptionalPrefs, { status: 'APPROACHING' }),
      false
    );
    assert.equal(
      shouldDeliverRealtimeAlert('TRANSIT', mutedOptionalPrefs, { status: 'ARRIVED' }),
      true
    );
    assert.equal(shouldDeliverRealtimeAlert('ANNOUNCEMENT', mutedOptionalPrefs), false);
  });

  test('3. Live OTP RPC Client: calls request_phone_otp + verify_phone_otp + signInWithPassword + complete_phone_otp_exchange', async () => {
    let signedInWith = null;
    let exchangedChallengeId = null;
    let scheduledTitle = null;

    const mockSupabase = {
      rpc: async (fnName, params) => {
        if (fnName === 'request_phone_otp') {
          return {
            data: {
              success: true,
              challenge_id: 'ch-123',
              account_exists: true,
              role_hint: 'PARENT',
              otp_code: '482913',
              push_tokens: [],
            },
            error: null,
          };
        }
        if (fnName === 'verify_phone_otp') {
          return {
            data: {
              success: true,
              challenge_id: 'ch-123',
              email: 'parent@schoolride.in',
              session_secret: 'ephemeral-secret-xyz',
            },
            error: null,
          };
        }
        if (fnName === 'complete_phone_otp_exchange') {
          exchangedChallengeId = params.p_challenge_id;
          return { data: { success: true }, error: null };
        }
        return { data: null, error: null };
      },
      auth: {
        signInWithPassword: async (creds) => {
          signedInWith = creds;
          return {
            data: {
              session: { access_token: 'jwt-access-123', refresh_token: 'jwt-refresh-456', token_type: 'bearer' },
              user: { id: '10000000-0000-4000-8000-000000000003', phone: '+919876543210' },
            },
            error: null,
          };
        },
        signInWithOtp: async () => ({ error: null }),
        verifyOtp: async () => ({ data: {}, error: null }),
      },
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: null }),
          }),
        }),
      }),
    };

    const load = createTsLoader({
      '@supabase/supabase-js': {
        createClient: () => mockSupabase,
      },
      __notifications: {
        setNotificationHandler: () => {},
        setNotificationChannelAsync: async () => {},
        scheduleNotificationAsync: async ({ content }) => {
          scheduledTitle = content.title;
          return 'otp-notif-1';
        },
        AndroidImportance: { MAX: 5, HIGH: 4, DEFAULT: 3 },
      },
    });

    const { AuthService, buildOtpAuthEndpoint } = load('services/auth.service.ts');
    const svc = new AuthService();

    assert.ok(buildOtpAuthEndpoint().endsWith('/functions/v1/otp-auth'));

    const req = await svc.requestOtp('9876543210', { tryFreeSms: false });
    assert.equal(req.success, true);
    assert.equal(req.isDemoOtp, false);
    assert.equal(req.deliveryChannel, 'ANDROID_NOTIFICATION');
    // SEC-001 hardening: client must NEVER expose plaintext otp_code returned by server RPC
    assert.equal(req.otpPreviewForDevice, undefined);
    assert.equal(scheduledTitle, null);

    const ver = await svc.verifyOtp('9876543210', '482913');
    assert.equal(ver.success, true);
    assert.deepEqual(signedInWith, {
      email: 'parent@schoolride.in',
      password: 'ephemeral-secret-xyz',
    });
    assert.equal(exchangedChallengeId, 'ch-123');
  });
});
