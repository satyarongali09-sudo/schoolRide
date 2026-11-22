# SchoolRide Android — Development Build & Preview Guide
**Phase 1 Native Foundation Milestone**  
*Target Package:* `in.schoolride.app` | *Expo SDK:* `58.0.0` | *React Native:* `0.88.1` | *React:* `19.3.1`  
*Generated Build ID:* `e5033b9a-69fd-4928-98a7-5386aa03a5a7`  
*Status:* **FINISHED (SUCCESS)**

---

## 1. Direct Installable APK Download

The first installable Android development APK has been built and signed via Expo Application Services (EAS):

| Attribute | Specification |
| :--- | :--- |
| **Download Link (Direct APK)** | [Download SchoolRide Dev APK (EAS Artifact)](https://expo.dev/artifacts/eas/fbpBV1Mvba6W5vKncRZzG7Mhl7ZRXwkk9IndHXm9_w8.apk) |
| **Build Console Logs** | [EAS Build Details #e5033b9a](https://expo.dev/accounts/satyarongali09/projects/schoolride/builds/e5033b9a-69fd-4928-98a7-5386aa03a5a7) |
| **Application ID** | `in.schoolride.app` |
| **Build Type / Profile** | Development Client APK (`buildType: apk`, `developmentClient: true`) |
| **EAS Project ID** | `1d9ead0c-968d-444c-8c9d-e5f9122e8dd3` (`@satyarongali09/schoolride`) |
| **Git Commit** | `fe07f16b003af8edb33bc2d5dd82011effc38195` |

---

## 2. Issues Diagnosed and Resolved

### 2.1 Stale React Native 0.76.6 Duplicate Artifact Elimination
- **Root Cause:** A residual `node_modules/react-native@0.76.6` was unhoisted in `apps/mobile/node_modules/react-native`, triggering `Duplicate native package` warnings in `expo-doctor`.
- **Resolution:** Purged unhoisted directories, hoisted `react-native@0.88.1` directly to root `node_modules/react-native`, added root `@types/react@19.3.0` to resolve React 19 JSX typing, and reconciled `package-lock.json`. `npx expo-doctor` now reports **20/20 checks passed**.

### 2.2 Hardened Secure Storage (`SecureStorageAdapter`)
- **Root Cause:** In `apps/mobile/src/utilities/storage.ts`, when `SecureStore.isAvailableAsync()` failed or threw, the adapter silently routed writes to an unencrypted, volatile in-memory Map (`MemoryStorageFallback`), which risked silent session drops in production.
- **Resolution:** 
  - Release builds (`!__DEV__` or `NODE_ENV === 'production'`) now throw a fatal `SecureStoreUnavailableError` if hardware Keystore is unavailable or throws, completely prohibiting insecure session storage.
  - Development and test environments emit explicit warnings (`[SecureStorageAdapter:DEV_FALLBACK]`) when using fallback storage.
  - Added an automated contract verification test in `tests/mobile/phase1-auth-and-roles.test.mjs`. All 63 tests pass across 14 suites.

### 2.3 Cross-Platform Linux CI Lockfile Reconciliation
- **Root Cause:** `apps/web/package.json` had a hardcoded Windows binary `@next/swc-win32-x64-msvc` in `devDependencies`, causing Linux cloud build workers on EAS to abort with `EBADPLATFORM (wanted {"os":"win32"} current: {"os":"linux"})`.
- **Resolution:** Removed the redundant devDependency from `apps/web/package.json` (Next.js automatically manages SWC binaries via `optionalDependencies`) and ensured `optional: true` on all platform binaries in `package-lock.json`.

### 2.4 Environmental Configuration & Security Assertions
- Added compile-time and runtime checks in `apps/mobile/src/constants/config.ts` that immediately throw a fatal error if `SUPABASE_SERVICE_ROLE_KEY` is present in the bundle.
- Configured public variables `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
- **Known Operational Blocker:** The configured Supabase endpoint (`kgzmxozajbpqkjxpbmtt.supabase.co`) currently fails DNS resolution (`getaddrinfo ENOTFOUND`). The app UI and navigation will render completely, but live OTP requests will fail until an active Supabase project is supplied.

---

## 3. How to Install and Preview on Physical Android Phone

### Step 1: Install the APK on your Android Device
1. On your Android phone, open the [Direct APK Download Link](https://expo.dev/artifacts/eas/fbpBV1Mvba6W5vKncRZzG7Mhl7ZRXwkk9IndHXm9_w8.apk).
2. Download `fbpBV1Mvba6W5vKncRZzG7Mhl7ZRXwkk9IndHXm9_w8.apk` (~110 MB development bundle containing all debugging runtimes, hermes, and native modules).
3. When prompted, tap **Install**. (If required, allow "Install unknown apps" from your browser).
4. Launch the installed **SchoolRide** app. It will open into the Expo Development Client launcher.

### Step 2: Start the Local Metro Development Server
Ensure your computer and your Android phone are connected to the **same Wi-Fi network**.

In your computer terminal, start the Metro development server:
```bash
# Navigate to the mobile workspace
cd apps/mobile

# Start Expo with development client mode
npx expo start --dev-client
```

### Step 3: Connect Device to Development Server
There are two ways to connect:

- **Method A — Wi-Fi (Recommended):**
  1. Once Metro starts, an interactive QR code and URL (e.g. `exp+schoolride://expo-development-client/?url=http%3A%2F%2F192.168.x.x%3A8081`) will appear in your terminal.
  2. In the SchoolRide development client app on your phone, tap **Scan QR Code** and scan the terminal QR code.
  3. Metro will bundle JavaScript and display the SchoolRide native interface immediately.

- **Method B — USB Cable (ADB Reverse):**
  If Wi-Fi isolation is enabled on your router, connect via USB:
  ```bash
  adb reverse tcp:8081 tcp:8081
  ```
  Then in the app, enter `http://localhost:8081` under "Enter URL manually".

---

## 4. Verification Checklist

- [x] Expo SDK 58.0.0 dependency alignment.
- [x] Package name `in.schoolride.app`.
- [x] Hardware Keystore enforcement in release builds (`storage.ts`).
- [x] Native permissions configured (GPS fine/coarse/background, foreground service, notifications).
- [x] `expo-dev-client` installed and verified.
- [x] EAS Build profiles (`development`, `preview`, `production`) configured in `eas.json`.
- [x] Android APK compiled and artifact generated on EAS.
- [x] Automated test suites passing (63/63 passing).
