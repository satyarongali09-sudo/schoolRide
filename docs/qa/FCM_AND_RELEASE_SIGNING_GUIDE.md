# SchoolRide Android — FCM Push Delivery & Production Release Signing Setup Guide

**Status:** Code integration complete locally; external Firebase credentials (`BUG-014`) and production upload keystore (`SIGN-01`) require human provisioning before production store distribution.

---

## 1. Firebase Cloud Messaging (`BUG-014`) Checklist

### Current Codebase State
- **Expo Notification Channels (6 channels):** Configured in `apps/mobile/src/services/notification.service.ts` (`schoolride_emergencies`, `schoolride_student_transit`, `schoolride_driver_tracking`, `schoolride_announcements`, `schoolride_otp_verification`, `schoolride_custody`).
- **Token Lifecycle & Single-Device Logout:** `registerDeviceToken()` upserts `(profile_id, device_token)` in `public.device_push_tokens`; `unregisterDeviceToken()` deactivates **only** `this.currentDeviceToken` on logout so sibling family devices continue receiving alerts.
- **Tap Deep-Link & Cold-Start Recovery:** `apps/mobile/src/navigation/deepLinks.ts` handles foreground, background, and cold-start (`getLastNotificationResponseAsync`) notification taps for both snake_case (`trip_id`, `student_id`) and camelCase (`tripId`, `studentId`) payloads.
- **Graceful Degradation Without FCM:** When `google-services.json` is absent, `getExpoPushTokenAsync` catches the error cleanly, records `pushUnavailableReason`, and continues delivering immediate **Android local channel notifications** via Supabase Realtime `notifications` table subscriptions.

### Human Provisioning Steps
1. Open [Firebase Console](https://console.firebase.google.com/) and create or select the institutional SchoolRide project.
2. Register an **Android App** with exact package identifier:
   - `in.schoolride.app`
3. Add both the **QA debug SHA-1/SHA-256** and **Production Upload Keystore SHA-1/SHA-256** fingerprints under *Project Settings → Your Apps → Android*.
4. Download `google-services.json` and place it at:
   - `apps/mobile/google-services.json` *(keep untracked / injected via CI secret; never commit credentials to public git history)*
5. Reference the file in `apps/mobile/app.json` under `expo.android.googleServicesFile`:
   ```json
   "googleServicesFile": "./google-services.json"
   ```
6. In Firebase Console → *Project Settings → Service Accounts*, generate a **Firebase Admin SDK (FCM HTTP v1)** service account JSON and upload it to **Expo EAS Credentials** for EAS project `1d9ead0c-968d-444c-8c9d-e5f9122e8dd3` (`eas credentials -p android`).
7. Rebuild the native Android binary (`npx expo prebuild --platform android` or EAS Build) and verify end-to-end remote push delivery with the app terminated (`am force-stop in.schoolride.app`).

---

## 2. Production Android Release Signing (`SIGN-01`) Guide

### Current Build Architecture (`apps/mobile/android/app/build.gradle`)
Debug and production signing configurations are strictly separated:
- `signingConfigs.debug` uses `apps/mobile/android/app/debug.keystore` (`CN=Android Debug`).
- `signingConfigs.release` activates **automatically** when all four environment variables below are present and `SCHOOLRIDE_UPLOAD_STORE_FILE` points to an existing keystore file on disk.
- When those environment variables are absent, Gradle logs `[SchoolRide Signing] Production keystore env vars not configured — signing QA candidate with debug keystore` and produces a QA-only debug-signed APK without failing local CI/QA builds.

### Required Environment Variables (Names Only — Never Commit Values)
| Variable Name | Purpose |
|---|---|
| `SCHOOLRIDE_UPLOAD_STORE_FILE` | Absolute path to the production `.jks` / `.keystore` upload key outside the git repository |
| `SCHOOLRIDE_UPLOAD_STORE_PASSWORD` | Keystore password stored in secret manager / CI environment |
| `SCHOOLRIDE_UPLOAD_KEY_ALIAS` | Key alias inside the upload keystore (for example `schoolride-upload`) |
| `SCHOOLRIDE_UPLOAD_KEY_PASSWORD` | Private key password stored in secret manager / CI environment |

### Creating & Backing Up the Upload Keystore (Human Release Manager Only)
1. Generate a 4096-bit RSA PKCS12 upload keystore **outside** the repository (for example in an encrypted vault volume):
   ```powershell
   keytool -genkeypair -v -storetype PKCS12 `
     -keystore C:\secure-vault\schoolride-upload.jks `
     -alias schoolride-upload `
     -keyalg RSA -keysize 4096 -validity 9125
   ```
2. Back up the `.jks` file, alias, and passwords into two independent encrypted secret stores (e.g. organizational password manager + Google Play App Signing enrollment).
3. Enroll in **Google Play App Signing** so Google manages the final distribution key and the upload key can be rotated if ever compromised.
4. Set the four `SCHOOLRIDE_UPLOAD_*` environment variables in the release shell/CI runner, run `gradlew assembleRelease`, and verify the certificate with:
   ```powershell
   apksigner verify --print-certs app-release.apk
   ```
   Confirm the signer DN is your institutional Distinguished Name (and **not** `CN=Android Debug`).
