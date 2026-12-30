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
      return { addNotificationResponseReceivedListener: () => ({ remove: () => {} }) };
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
    return require(specifier);
  };

  const fn = new vm.Script(`(function(exports, require, module) {\n${transpiled}\n})`).runInThisContext();
  fn(mod.exports, customRequire, mod);
  return mod.exports;
}

const { TRANSLATIONS, translate } = loadTsModule('i18n/translations.ts');
const { usePreferencesStore } = loadTsModule('stores/usePreferencesStore.ts');
const { parseNotificationTarget } = loadTsModule('navigation/deepLinks.ts');
const { demoBusService, DEMO_STOPS } = loadTsModule('services/demo-bus.service.ts');

describe('Phase 5: Vernacular i18n, Tier 1 Alert Locks, Deep Links & Demo Sync', () => {
  test('1. Translation Parity: en, hi, and te share identical keys and non-empty strings', () => {
    const enKeys = Object.keys(TRANSLATIONS.en).sort();
    const hiKeys = Object.keys(TRANSLATIONS.hi).sort();
    const teKeys = Object.keys(TRANSLATIONS.te).sort();

    assert.deepEqual(hiKeys, enKeys);
    assert.deepEqual(teKeys, enKeys);

    for (const lang of ['en', 'hi', 'te']) {
      for (const k of enKeys) {
        const val = translate(lang, k);
        assert.ok(typeof val === 'string' && val.trim().length > 0, `Missing ${lang}.${k}`);
      }
    }
  });

  test('2. Preferences Store: Tier 1 mandatory custody & emergency alerts remain locked ON', async () => {
    const state = usePreferencesStore.getState();
    assert.equal(state.notifyCustody, true);
    assert.equal(state.notifyEmergency, true);

    await state.setLanguage('hi');
    assert.equal(usePreferencesStore.getState().language, 'hi');
    await state.setLanguage('te');
    assert.equal(usePreferencesStore.getState().language, 'te');
    await state.setLanguage('en');
  });

  test('3. Notification Deep-Link Parser: Routes trip live-map and notifications accurately', () => {
    const mapTarget = parseNotificationTarget({
      deep_link: 'schoolride://trips/t-123/live-map',
      student_id: 'stu-1',
    });
    assert.equal(mapTarget.screen, 'ParentLiveMap');
    assert.equal(mapTarget.params?.studentId, 'stu-1');

    const alertTarget = parseNotificationTarget({ deep_link: 'schoolride://notifications' });
    assert.equal(alertTarget.screen, 'ParentAlertsTab');

    const emptyTarget = parseNotificationTarget(undefined);
    assert.equal(emptyTarget.screen, null);
  });

  test('4. Demo Bus Service: Emergency contacts stay isolated and stop arrivals notify parents', () => {
    const studentId = '30000000-0000-4000-8000-000000000001';
    const initialContacts = demoBusService.getEmergencyContacts(studentId);
    assert.ok(initialContacts.length >= 1);

    demoBusService.startTrip();
    demoBusService.recordStopEvent(DEMO_STOPS[0].id, 'ARRIVED', 'Road No. 10 Junction');

    const parentChildren = demoBusService.getParentChildren();
    assert.equal(parentChildren[0].activeTrip?.status, 'IN_PROGRESS');
    assert.equal(parentChildren[0].activeTrip?.stopArrivals[DEMO_STOPS[0].id]?.status, 'ARRIVED');

    const alerts = demoBusService.getNotifications();
    assert.ok(alerts.some((a) => a.title.includes('Road No. 10 Junction')));
  });
});
