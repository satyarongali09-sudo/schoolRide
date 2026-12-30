import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const mobileRoot = path.resolve(process.cwd(), 'apps/mobile/src');

function loadTsModule(relPath) {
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
  const customRequire = (specifier) => {
    if (specifier.startsWith('.')) {
      const resolvedBase = path.resolve(path.dirname(fullPath), specifier);
      const tsFile = resolvedBase.endsWith('.ts') ? resolvedBase : `${resolvedBase}.ts`;
      if (fs.existsSync(tsFile)) {
        return loadTsModule(path.relative(mobileRoot, tsFile));
      }
    }
    if (specifier === 'expo-notifications') {
      return {
        setNotificationHandler: () => {},
        setNotificationChannelAsync: async () => {},
        scheduleNotificationAsync: async () => 'demo-notif-id',
        addNotificationResponseReceivedListener: () => ({ remove: () => {} }),
        AndroidImportance: { MAX: 5, HIGH: 4, DEFAULT: 3 },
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
    if (specifier === '@react-navigation/native') {
      return { createNavigationContainerRef: () => ({ isReady: () => false }) };
    }
    if (specifier === '@supabase/supabase-js') {
      return {
        createClient: () => ({
          auth: {
            signInWithOtp: async () => ({ error: { message: 'Paused offline' } }),
            verifyOtp: async () => ({ data: {}, error: { message: 'Offline' } }),
          },
        }),
      };
    }
    if (specifier === 'react-native') {
      return { Platform: { OS: 'android', Version: 34 } };
    }
    if (specifier === 'expo-constants') {
      return { default: { expoConfig: { extra: {} } } };
    }
    if (specifier === 'expo-device') {
      return { isDevice: false, modelName: 'Emulator' };
    }
    return require(specifier);
  };

  const fn = new vm.Script(`(function(exports, require, module) {\n${transpiled}\n})`).runInThisContext();
  fn(mod.exports, customRequire, mod);
  return mod.exports;
}

const { colors } = loadTsModule('theme/colors.ts');
const { classifyUsAqi, buildPickupPassQrUrl } = loadTsModule('services/free-apis.service.ts');
const { authService, resolveDemoOtpRole } = loadTsModule('services/auth.service.ts');

describe('Phase 6: Pastel Light Theme, Free Public APIs (AQI & QR Pass) & Demo OTP', () => {
  test('1. Pastel Light Palette: high-luminance ivory background with high-contrast dark ink', () => {
    assert.equal(colors.background, '#FAF7F2');
    assert.equal(colors.surface, '#FFFFFF');
    assert.equal(colors.textPrimary, '#1F2937');
    assert.equal(colors.textOnSolid, '#FFFFFF');
    assert.ok(colors.primarySoft.startsWith('#FE'));
    assert.ok(colors.lavenderBackground.startsWith('#F'));
    assert.ok(colors.successBackground.startsWith('#E'));
  });

  test('2. Open-Meteo AQI Classifier: classifies GOOD, MODERATE, SENSITIVE, and UNHEALTHY tiers', () => {
    assert.deepEqual(classifyUsAqi(32), {
      category: 'GOOD',
      label: 'Good Air',
      isAdvisory: false,
    });
    assert.equal(classifyUsAqi(85).category, 'MODERATE');
    assert.equal(classifyUsAqi(85).isAdvisory, false);

    const sens = classifyUsAqi(125);
    assert.equal(sens.category, 'SENSITIVE');
    assert.equal(sens.isAdvisory, true);
    assert.ok(sens.advisoryMessage && sens.advisoryMessage.includes('indoors'));

    const un = classifyUsAqi(175);
    assert.equal(un.category, 'UNHEALTHY');
    assert.equal(un.isAdvisory, true);
  });

  test('3. Digital Pickup QR Pass: generates encoded api.qrserver.com QR image URL', () => {
    const url = buildPickupPassQrUrl({
      studentName: 'Aarav Sharma',
      admissionNumber: 'DPS-2024-0101',
      recipientName: 'Kavita Verma',
      pin: '7829',
      authorizedDate: '2026-12-11',
    });

    assert.ok(url.startsWith('https://api.qrserver.com/v1/create-qr-code/'));
    assert.ok(url.includes('color=1F2937'));
    assert.ok(url.includes('bgcolor=FFFFFF'));
    const decodedData = decodeURIComponent(url.split('&data=')[1]);
    const parsed = JSON.parse(decodedData);
    assert.equal(parsed.type, 'CUSTODY_PASS');
    assert.equal(parsed.pin, '7829');
    assert.equal(parsed.collector, 'Kavita Verma');
  });

  test('4. Free In-App Demo OTP: issues 6-digit OTP, verifies valid code once, rejects bad code', async () => {
    const req = await authService.requestOtp('+919876543210');
    assert.equal(req.success, true);
    assert.equal(req.isDemoOtp, true);
    assert.match(req.demoOtpCode, /^\d{6}$/);

    const bad = await authService.verifyOtp('+919876543210', '000000');
    if (req.demoOtpCode !== '000000') {
      assert.equal(bad.success, false);
    }

    const ok = await authService.verifyOtp('+919876543210', req.demoOtpCode);
    assert.equal(ok.success, true);
    assert.equal(ok.isDemoFallback, true);
    assert.equal(ok.demoRole, 'PARENT');

    assert.equal(resolveDemoOtpRole('+919876543201'), 'DRIVER');
    assert.equal(resolveDemoOtpRole('+919876543202'), 'ATTENDANT');
    assert.equal(resolveDemoOtpRole('+919876543210'), 'PARENT');
  });
});
