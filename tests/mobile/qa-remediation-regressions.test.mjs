/**
 * Phase 8 QA Regression Tests: Mobile Security, GPS, Telemetry & Notifications
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

test('QA Regression: Auth Service Security Hardening', () => {
  const src = fs.readFileSync(path.resolve('apps/mobile/src/services/auth.service.ts'), 'utf8');
  assert.ok(!src.includes('textbelt.com'), 'Must not leak OTP codes to third-party textbelt from mobile client');
  assert.ok(!src.includes('rpcData.otp_code'), 'Must never read plaintext otp_code from RPC response');
  assert.ok(!src.includes('otpPreviewForDevice: freeSmsDelivered'), 'Must never preview plaintext OTP in client');
  assert.ok(
    src.includes('Sign in with Driver Email & Password first to enable Shift PIN unlock'),
    'Shift PIN must require an existing authenticated Supabase JWT session'
  );
  assert.ok(src.includes('isDevRuntime'), 'Demo OTP fallback must be blocked in release builds');
});

test('QA Regression: LocationService Does Not Fake GPS When Live Permission Denied', () => {
  const src = fs.readFileSync(path.resolve('apps/mobile/src/services/location.service.ts'), 'utf8');
  assert.ok(src.includes("mode: 'HARDWARE_FGS' | 'SIMULATED' | 'UNAVAILABLE'"), 'Must return UNAVAILABLE mode');
  assert.ok(src.includes('latitude: null'), 'Initial GPS latitude must not be hardcoded Hyderabad coordinates');
  assert.ok(src.includes('hasServicesEnabledAsync'), 'Must check device GPS services enabled');
  assert.ok(src.includes('if (this.isDemoMode)'), 'Simulated fallback must only run in explicit demo mode');
});

test('QA Regression: TelemetryService Out-of-Order Guard & Channel Cleanup', () => {
  const src = fs.readFileSync(path.resolve('apps/mobile/src/services/telemetry.service.ts'), 'utf8');
  assert.ok(src.includes('lastFlushedTimestampMs'), 'Must guard against out-of-order live location updates');
  assert.ok(src.includes('releaseTripChannel'), 'Must support releasing Realtime channels cleanly');
  assert.ok(src.includes('releaseAllChannels'), 'Must release all channels on logout');
  assert.ok(src.includes('channelReady'), 'Must wait for Realtime subscription readiness before sending broadcast');
  assert.ok(src.includes('logError'), 'Must check error returned by trip_location_logs insert');
});

test('QA Regression: NotificationService Unregisters Single Device Token Only', () => {
  const src = fs.readFileSync(path.resolve('apps/mobile/src/services/notification.service.ts'), 'utf8');
  assert.ok(src.includes('currentDeviceToken'), 'Must track current device token');
  assert.ok(
    src.includes("query.eq('device_token', this.currentDeviceToken)"),
    'Logout must deactivate only current device token, not all user devices'
  );
});

test('QA Regression: SchoolBusLiveMap Escapes Stop Popup HTML Against XSS', () => {
  const src = fs.readFileSync(path.resolve('apps/mobile/src/components/SchoolBusLiveMap.tsx'), 'utf8');
  assert.ok(src.includes('function escapeHtml'), 'Must escape HTML in WebView Leaflet popup');
  assert.ok(src.includes('escapeHtml(stop.stopName)'), 'stopName must be HTML-escaped before bindPopup');
});

test('QA Regression: app.json Deduplicated Permissions & Deep-Link Scheme', () => {
  const appJson = JSON.parse(fs.readFileSync(path.resolve('apps/mobile/app.json'), 'utf8'));
  assert.equal(appJson.expo.scheme, 'schoolride', 'Must declare schoolride:// deep-link scheme');
  const perms = appJson.expo.android.permissions;
  const uniquePerms = new Set(perms);
  assert.equal(perms.length, uniquePerms.size, 'Android permissions array must not have duplicates');
  assert.ok(
    perms.every((p) => p.startsWith('android.permission.')),
    'All Android permissions should use canonical android.permission.* format'
  );
});

test('QA Regression: Web API Routes Require Auth & Proper Hashing', () => {
  const reg = fs.readFileSync(path.resolve('apps/web/src/app/api/v1/admin/registrations/route.ts'), 'utf8');
  assert.ok(reg.includes('requireSuperAdmin'), 'Admin registrations API must require SUPER_ADMIN');

  const imp = fs.readFileSync(path.resolve('apps/web/src/app/api/v1/institution/import/route.ts'), 'utf8');
  assert.ok(imp.includes('sha256Hex(pin)'), 'Driver shift PIN must be SHA-256 hashed on import');
  assert.ok(imp.includes('pin_hash: sha256Hex(row.handover_pin)'), 'Handover PIN must use pin_hash column and SHA-256');
  assert.ok(!imp.includes('handover_pin_hash'), 'Must not reference nonexistent handover_pin_hash column');
  assert.ok(imp.includes('Authentication required for institutional import'), 'Import API must require auth');

  const disp = fs.readFileSync(path.resolve('apps/web/src/app/api/v1/notifications/dispatch/route.ts'), 'utf8');
  assert.ok(disp.includes('Authentication required'), 'Notifications dispatch API must require auth');

  const tok = fs.readFileSync(path.resolve('apps/web/src/app/api/v1/notifications/register-token/route.ts'), 'utf8');
  assert.ok(tok.includes('cannot register push token for another user'), 'Register-token must enforce self-ownership');

  const prefs = fs.readFileSync(path.resolve('apps/web/src/app/api/v1/notifications/preferences/route.ts'), 'utf8');
  assert.ok(prefs.includes('cannot modify another user preferences'), 'Preferences must enforce self-ownership');
});

test('QA Regression: ParentService Uses Unique Channel Per Subscriber (BUG-027)', () => {
  const parentSrc = fs.readFileSync(path.resolve('apps/mobile/src/services/parent.service.ts'), 'utf8');
  assert.ok(
    parentSrc.includes('trip-pg:${tripId}:${subId}'),
    'postgres_changes must use unique channel per subscriber to prevent crash after subscribe()'
  );
  assert.ok(
    parentSrc.includes('broadcastChannel.subscribe'),
    'Must guard broadcastChannel subscription cleanly'
  );
});

test('QA Regression: ParentNavigator Tab Icons Have Explicit Non-Clipped Width (BUG-028)', () => {
  const navSrc = fs.readFileSync(path.resolve('apps/mobile/src/navigation/ParentNavigator.tsx'), 'utf8');
  assert.ok(
    navSrc.includes('tabBarIconStyle: { width: 56, height: 32 }'),
    'tabBarIconStyle must specify explicit width/height so icons are not clipped'
  );
  assert.ok(
    navSrc.includes('width: 52'),
    'Tab icon pill container must use explicit width instead of horizontal padding inside tight tabBarIcon box'
  );
});

test('QA Regression: Phase 11 Bug Fixes (BUG-016, 018, 019, 021, 023, 025, 026, 029, 030, 031, 032)', () => {
  const authSrc = fs.readFileSync(path.resolve('apps/mobile/src/services/auth.service.ts'), 'utf8');
  assert.ok(authSrc.includes('requestPasswordReset'), 'BUG-016: AuthService must expose requestPasswordReset');
  assert.ok(authSrc.includes('resetPasswordForEmail'), 'BUG-016: Must call Supabase resetPasswordForEmail');

  const loginSrc = fs.readFileSync(path.resolve('apps/mobile/src/screens/auth/PhoneOtpScreen.tsx'), 'utf8');
  assert.ok(loginSrc.includes("useState('')"), 'BUG-019: Login phone input must start empty');
  assert.ok(loginSrc.includes('scrimBand6'), 'BUG-018: Login screen must use smooth multi-band feathered scrim');
  assert.ok(loginSrc.includes('Forgot Password? Send Reset Link'), 'BUG-016: Login UI must offer password reset');

  const tripSrc = fs.readFileSync(path.resolve('apps/mobile/src/services/trip.service.ts'), 'utf8');
  const parentSrc = fs.readFileSync(path.resolve('apps/mobile/src/services/parent.service.ts'), 'utf8');
  assert.ok(tripSrc.includes('get_assigned_trip_display_info'), 'BUG-021: TripService must use scoped display RPC');
  assert.ok(parentSrc.includes('get_assigned_trip_display_info'), 'BUG-029: ParentService must use scoped display RPC');

  const fmtSrc = fs.readFileSync(path.resolve('apps/mobile/src/utilities/formatters.ts'), 'utf8');
  assert.ok(fmtSrc.includes("timeZone: 'Asia/Kolkata'"), 'BUG-023: Must format timestamps explicitly in IST');
  assert.ok(fmtSrc.includes('formatRelativeLastSeen'), 'BUG-032: Must provide relative last-seen formatter');

  const headerSrc = fs.readFileSync(path.resolve('apps/mobile/src/components/Header.tsx'), 'utf8');
  assert.ok(headerSrc.includes('useNetworkStatus'), 'BUG-030: Header must observe live network connectivity');
  assert.ok(headerSrc.includes("'Offline'"), 'BUG-030: Header must show Offline instead of Synced when disconnected');

  const notifSrc = fs.readFileSync(path.resolve('apps/mobile/src/services/notification.service.ts'), 'utf8');
  assert.ok(notifSrc.includes('trigger: Platform.OS === \'android\' ? ({ channelId } as any) : null'), 'BUG-031: Android notification trigger must set explicit channelId');
  assert.ok(notifSrc.includes('recentNotifCache'), 'Must suppress rapid duplicate notifications');

  const telSrc = fs.readFileSync(path.resolve('apps/mobile/src/services/telemetry.service.ts'), 'utf8');
  assert.ok(telSrc.includes("channel.state !== 'joined'"), 'BUG-026: Must guard broadcast send against non-joined channel');

  const parentHomeSrc = fs.readFileSync(path.resolve('apps/mobile/src/screens/parent/ParentHomeScreen.tsx'), 'utf8');
  assert.ok(parentHomeSrc.includes('isStaleGps'), 'BUG-032: ParentHomeScreen must hide stale speed/ETA');
  assert.ok(parentHomeSrc.includes("from 'react-native-safe-area-context'"), 'BUG-025: ParentHomeScreen must use safe-area-context');

  const driverHomeSrc = fs.readFileSync(path.resolve('apps/mobile/src/screens/driver/DriverHomeScreen.tsx'), 'utf8');
  assert.ok(driverHomeSrc.includes('Confirm Cabin SOS Alert'), 'Driver SOS button must require confirmation');
  assert.ok(!driverHomeSrc.includes('17.4325'), 'Driver SOS must not fall back to hardcoded Hyderabad coordinates');
});

test('QA Regression: maskPhoneNumber Preserves Non-Phone Placeholders (BUG-034)', () => {
  const source = fs.readFileSync(path.resolve('apps/mobile/src/utilities/formatters.ts'), 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;

  const mod = { exports: {} };
  vm.runInNewContext(transpiled, {
    exports: mod.exports,
    module: mod,
    require: () => ({}),
    Date,
    Intl,
    console,
  });

  assert.equal(mod.exports.maskPhoneNumber('Protected'), 'Protected');
  assert.equal(mod.exports.maskPhoneNumber('Hidden'), 'Protected');
  assert.equal(mod.exports.maskPhoneNumber('Ext 1234'), 'Protected');
  assert.equal(mod.exports.maskPhoneNumber(''), 'Protected');
  assert.equal(mod.exports.maskPhoneNumber('12345'), '••••••');
  assert.equal(mod.exports.maskPhoneNumber('+919876543210'), '+91 ••••• •3210');
  assert.equal(mod.exports.maskPhoneNumber('+91-98-76-54-32-10'), '+91 ••••• •3210');
  assert.equal(mod.exports.maskPhoneNumber('(040) 2311-4455'), '••••• •4455');
});

test('QA Regression: Phase 13 GPS-01 Failure Classification & Telemetry Deduplication', () => {
  const locSource = fs.readFileSync(path.resolve('apps/mobile/src/services/location.service.ts'), 'utf8');
  const transpiled = ts.transpileModule(locSource, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;

  const mod = { exports: {} };
  vm.runInNewContext(transpiled, {
    exports: mod.exports,
    module: mod,
    __DEV__: true,
    require: (spec) => {
      if (spec.includes('adaptiveSampler')) return { AdaptiveSampler: class { reset() {} } };
      if (spec.includes('geofenceEngine')) return { GeofenceEngine: class { reset() {} } };
      if (spec.includes('foregroundTask')) {
        return { SCHOOLRIDE_BG_LOCATION_TASK: 'bg', registerBackgroundFixHandler: () => {} };
      }
      if (spec.includes('speech.service')) return { speechService: { stop() {} } };
      if (spec.includes('geo')) return { calculateBearingDegrees: () => 0 };
      return {};
    },
    Date,
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
  });

  const { classifyLocationFailure } = mod.exports;
  assert.equal(
    classifyLocationFailure('Location request failed due to unsatisfied device settings').failureCode,
    'HIGH_ACCURACY_SETTINGS_NEEDED'
  );
  assert.equal(
    classifyLocationFailure('Location request failed due to unsatisfied device settings').settingsTarget,
    'LOCATION_SETTINGS'
  );
  assert.equal(
    classifyLocationFailure('Device GPS is turned off').failureCode,
    'LOCATION_SERVICES_DISABLED'
  );
  assert.equal(
    classifyLocationFailure('Approximate coarse location only').failureCode,
    'APPROXIMATE_ONLY'
  );
  assert.equal(
    classifyLocationFailure('Approximate coarse location only').settingsTarget,
    'APP_SETTINGS'
  );
  assert.equal(
    classifyLocationFailure('Location permission denied').failureCode,
    'PERMISSION_DENIED'
  );

  const telSrc = fs.readFileSync(path.resolve('apps/mobile/src/services/telemetry.service.ts'), 'utf8');
  assert.ok(telSrc.includes('status.isStale'), 'TelemetryService must drop stale watchdog status ticks');
  assert.ok(telSrc.includes('lastRecordedFixKey'), 'TelemetryService must deduplicate non-fix status callbacks');
  assert.ok(telSrc.includes('prewarmChannel'), 'TelemetryService must prewarm Realtime broadcast channel');

  // Phase 14: Verify dual-watcher (foreground + background) coordinate+timestamp deduplication
  assert.ok(locSource.includes('lastNativeFix'), 'LocationService must track lastNativeFix for dual-watcher dedup');
  const dedupMod = { exports: {} };
  vm.runInNewContext(transpiled, {
    exports: dedupMod.exports,
    module: dedupMod,
    __DEV__: true,
    require: (spec) => {
      if (spec.includes('adaptiveSampler')) {
        return {
          AdaptiveSampler: class {
            reset() {}
            validateFix() { return { accepted: true }; }
            computeSamplingConfig() { return { mode: 'CRUISING' }; }
          },
        };
      }
      if (spec.includes('geofenceEngine')) return { GeofenceEngine: class { reset() {} evaluate() { return []; } } };
      if (spec.includes('foregroundTask')) {
        return { SCHOOLRIDE_BG_LOCATION_TASK: 'bg', registerBackgroundFixHandler: () => {} };
      }
      if (spec.includes('speech.service')) return { speechService: { stop() {}, announceGpsLost() {} } };
      if (spec.includes('geo')) return { calculateBearingDegrees: () => 0 };
      return {};
    },
    Date,
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
  });

  const svc = dedupMod.exports.locationService;
  let notifyCount = 0;
  const unsub = svc.subscribe((s) => {
    if (s.lastFixTime) notifyCount += 1;
  });
  const tsNow = Date.now();
  const sampleLoc = {
    coords: { latitude: 17.4294, longitude: 78.4126, speed: 8.5, heading: 90, accuracy: 5 },
    timestamp: tsNow,
  };
  // Dual-watcher delivery of identical fix from foreground + background watchers
  svc.ingestNativeLocation(sampleLoc);
  svc.ingestNativeLocation({ ...sampleLoc, timestamp: tsNow + 50 });
  assert.equal(notifyCount, 1, 'Dual-watcher duplicate fix within window must be deduplicated');

  // Genuinely new fix with different coordinates must NOT be discarded
  svc.ingestNativeLocation({
    coords: { latitude: 17.4301, longitude: 78.4132, speed: 8.5, heading: 90, accuracy: 5 },
    timestamp: tsNow + 1000,
  });
  assert.equal(notifyCount, 2, 'Genuinely new GPS coordinates must always pass through');
  unsub();
});

test('QA Regression: Phase 13 Notification Tap Routing, A11Y-01 & BUG-033 Fallback', () => {
  const deepSrc = fs.readFileSync(path.resolve('apps/mobile/src/navigation/deepLinks.ts'), 'utf8');
  const transpiled = ts.transpileModule(deepSrc, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;

  const mod = { exports: {} };
  const fn = new vm.Script(`(function(exports, require, module) {\n${transpiled}\n})`).runInThisContext();
  fn(
    mod.exports,
    (spec) => {
      if (spec === '@react-navigation/native') {
        return { createNavigationContainerRef: () => ({ isReady: () => false }) };
      }
      if (spec === 'expo-notifications') {
        return {
          addNotificationResponseReceivedListener: () => ({ remove: () => {} }),
          getLastNotificationResponseAsync: async () => null,
        };
      }
      return {};
    },
    mod
  );

  const { parseNotificationTarget } = mod.exports;
  assert.deepEqual(parseNotificationTarget({ tripId: 'trip-1', studentId: 'stu-1' }), {
    screen: 'ParentLiveMap',
    params: { studentId: 'stu-1' },
  });
  assert.deepEqual(parseNotificationTarget({ trip_id: 'trip-1', student_id: 'stu-2' }), {
    screen: 'ParentLiveMap',
    params: { studentId: 'stu-2' },
  });
  assert.deepEqual(parseNotificationTarget({ screen: 'Notifications' }), {
    screen: 'ParentAlertsTab',
  });
  assert.deepEqual(parseNotificationTarget({ event_type: 'STUDENT_BOARDED' }), {
    screen: 'ParentAlertsTab',
  });
  assert.deepEqual(parseNotificationTarget(undefined), { screen: null });
  assert.ok(deepSrc.includes('getLastNotificationResponseAsync'), 'Must recover cold-start notification taps');

  const headerSrc = fs.readFileSync(path.resolve('apps/mobile/src/components/Header.tsx'), 'utf8');
  assert.ok(headerSrc.includes('accessibilityLabel="Sign out"'), 'A11Y-01: Header logout button must have TalkBack label');
  assert.ok(headerSrc.includes('!gpsStatus.lastFixTime'), 'GPS-01: Header must not show LOCKED before first fix');

  const mapSrc = fs.readFileSync(path.resolve('apps/mobile/src/components/SchoolBusLiveMap.tsx'), 'utf8');
  assert.ok(mapSrc.includes('aria-label="Live School Bus"'), 'A11Y-01: WebView bus marker must have accessible name');
  assert.ok(mapSrc.includes('iconSize: [48, 48]'), 'A11Y-01: Leaflet markers must have >=48px hit targets');

  const phoneOtpSrc = fs.readFileSync(path.resolve('apps/mobile/src/screens/auth/PhoneOtpScreen.tsx'), 'utf8');
  assert.ok(phoneOtpSrc.includes('minHeight: 48'), 'A11Y-01: Login role tabs must enforce >=48dp touch target height');
  assert.ok(/sliderTrack:\s*\{[^}]*height:\s*60/s.test(phoneOtpSrc), 'A11Y-01: sliderTrack must provide >=48dp inner height after border and padding');

  const routesPageSrc = fs.readFileSync(
    path.resolve('apps/web/src/app/institution/(portal)/routes/page.tsx'),
    'utf8'
  );
  assert.ok(!routesPageSrc.includes('demotiles.maplibre.org'), 'BUG-033: Must not rely on blank yellow demotiles basemap');
  assert.ok(routesPageSrc.includes('buildResilientBasemapStyle'), 'BUG-033: Must use local resilient MapLibre style');
  assert.ok(routesPageSrc.includes('schematic-corridor-fallback'), 'BUG-033: Must provide SVG schematic corridor fallback');
});
