# SmartSchool v2 — Google Play Store Release Checklist

Release target generated from `app.json`, `package.json`, `Dockerfile.android`, and `src/` inspection. Do not upload any build until all external blockers and checks below are green.

## 1. App Identity & Versioning

| Field | Value | Source |
| :--- | :--- | :--- |
| App Name | `SmartSchool v2` | `app.json` |
| Expo Slug / Scheme | `smartschool-v2` / `smartschool` | `app.json` |
| Android Package ID | `cloud.smartschools.app` | `app.json` (`expo.android.package`) |
| Marketing Version | `1.0.1` | `app.json`, `package.json` |
| Android `versionCode` | `2` | `app.json` (`expo.android.versionCode`) |
| Target / Compile SDK | API `35` (Build-Tools `35.0.0`) | `Dockerfile.android` |
| Architecture | New Architecture disabled (`newArchEnabled: false`), Expo SDK `52.0.49` / RN `0.76.9` | `app.json`, `package.json` |

- [ ] Confirm `versionCode` (`2`) is strictly greater than the highest uploaded version code in Google Play Console.
- [ ] Confirm `package="cloud.smartschools.app"` in the compiled bundle manifest matches the Play Console listing (immutable after first upload).

## 2. HTTPS & Domain Validation

- [ ] Pass the final production API origin via `--build-arg EXPO_PUBLIC_API_URL=https://<final-domain>` (and matching runtime `-e EXPO_PUBLIC_API_URL=...`) with `--build-arg REQUIRE_RELEASE_SIGNING=true`.
- [ ] Verify `Dockerfile.android` rejects:
  - Missing `EXPO_PUBLIC_API_URL` when `REQUIRE_RELEASE_SIGNING=true`
  - Non-`https://` schemes, whitespace, or embedded `user:pass@` credentials
  - Temporary/local hosts: `.sslip.io`, `.nip.io`, `localhost`, `127.0.0.1`
- [ ] Note: `src/lib/api.ts` contains a staging fallback (`https://smartschool.200.234.33.141.sslip.io`) used only when `EXPO_PUBLIC_API_URL` is unset. Confirm the built JS bundle contains the final HTTPS domain and zero `.sslip.io` references.
- [ ] Confirm `src/lib/api.ts` runtime enforcement: `normalizeBaseUrl()` blocks `http://` when `!__DEV__`, blocks embedded credentials, and checks origin equality before attaching `Authorization: Bearer`.
- [ ] Confirm TLS certificate chain is valid (non-expired, no self-signed cert) and `usesCleartextTraffic` is `false` in the merged `AndroidManifest.xml`.

## 3. ProGuard / R8, Hermes & Crash Reporting

- [ ] After `npx expo prebuild --platform android`, inspect `/app/android/gradle.properties` and `/app/android/app/build.gradle`:
  - [ ] `hermesEnabled=true` (Hermes bytecode enabled for release).
  - [ ] Decide/confirm R8 minification (`enableProguardInReleaseBuilds`) and resource shrinking (`enableShrinkResourcesInReleaseBuilds`). If enabled, verify keep rules preserve `expo-secure-store`, `expo-image-picker`, `expo-document-picker`, `react-native-gesture-handler`, and `react-native-screens` reflection/JNI entry points, then re-run the full smoke test on the minified build.
- [ ] Archive release symbol artifacts alongside each `versionCode` in encrypted release storage (never commit to git):
  - `app/build/outputs/mapping/release/mapping.txt` (if R8/ProGuard enabled; also upload to Play Console for deobfuscated stack traces)
  - Hermes source map (`index.android.bundle.map`) if emitted during bundling
- [ ] **Crash Reporting Gap:** No crash-reporting SDK (e.g., Sentry, Firebase Crashlytics) is currently installed in `package.json`. Before GA, either monitor Google Play Console **Android Vitals** (crashes & ANRs) or explicitly approve adding a crash-reporting SDK (which requires updating the Data Safety form).
- [ ] **Dependency Audit (read-only snapshot):** `npm audit --omit=dev` currently reports `23 vulnerabilities (17 moderate, 5 high, 1 critical)` — all in transitive Expo/CLI build-time packages (`@xmldom/xmldom`, `image-size`, `glob`, `minimatch`, `postcss`, `tar`, `uuid`). Re-evaluate during planned Expo SDK upgrades; do **not** run `npm audit fix --force` right before release (it jumps to `expo@58.1.5`).

## 4. Play Store Data Safety Form Mapping

Mapped directly from `app.json` permissions/plugins, `package.json`, and `src/` API calls.

### Declared Android Permissions
- `android.permission.INTERNET` (`app.json` explicit)
- `expo-image-picker` plugin declares `photosPermission` and `cameraPermission` strings (`app.json`). In `src/screens/student/StudentHomeworkScreen.tsx`, the app currently invokes `ImagePicker.launchImageLibraryAsync` and `DocumentPicker.getDocumentAsync` (system SAF picker). Inspect the merged `AndroidManifest.xml` to verify whether `CAMERA` / `READ_MEDIA_IMAGES` are present and declare them accurately (or remove unused camera permission via config if camera capture is not shipped).
- No `expo-notifications`, location, contacts, microphone, SMS, or ad-ID SDKs are installed.

### Data Collected / Transmitted (All over HTTPS to school's SmartSchool API)

| Play Data Safety Category | Specific Data in App | Collected? | Shared w/ 3rd Parties? | Purpose | Storage / API Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Personal info | Name, email, role, school/student/parent/staff profile | Yes | No | App functionality, Account management | `/api/v1/auth/*`, `/api/v1/parent/children`, `/api/v1/students*`, `/api/v1/staff*` |
| Financial info | Fee invoices, payment receipts & reminders | Yes (school records) | No | App functionality | `/api/v1/finance/*` (no card/bank entry in mobile UI) |
| Photos and videos | Homework submission photos | Yes (user-initiated) | No | App functionality | `expo-image-picker` → `POST /api/v1/uploads` (`category: HOMEWORK`) |
| Files and docs | Homework submission documents | Yes (user-initiated) | No | App functionality | `expo-document-picker` → `POST /api/v1/uploads` (`category: HOMEWORK`) |
| Messages / App content | Leave requests/reasons, school notices, events | Yes | No | App functionality | `/api/v1/attendance/student-leaves`, `/api/v1/staff/leaves`, `/api/v1/comms/*` |
| Credentials / tokens | Session bearer token & bound origin | Local encrypted | No | Authentication | `expo-secure-store` (`ss_auth_token`, `ss_auth_token_origin`) |
| App preferences | Server base URL, UI locale (`en`/`gu`) | Local device only | No | App functionality | `AsyncStorage` (`ss_api_base_url`, locale key) |
| Location / Contacts / Ads / Analytics | None | **No** | **No** | — | No tracking, ads, or analytics SDKs in `package.json` |

### Required Policy Declarations
- [ ] **Encrypted in transit:** Yes (HTTPS enforced in build & runtime).
- [ ] **Account / data deletion:** Provide the school/platform account-deletion request URL and contact email in Play Console (required for apps with account login; note user accounts are provisioned/managed by school admins).
- [ ] **Families / Children policy:** Because Student and Parent portals exist, accurately declare the target age group in Play Console and confirm compliance if under-18 users install directly.
- [ ] **Privacy Policy URL:** Public HTTPS URL accurately matching the table above.

## 5. Keystore Backup & Signing Rotation Rules

- [ ] Generate the real production **upload keystore** offline (never generate or commit fake/temp keystores in git):
  ```bash
  keytool -genkeypair -v -storetype PKCS12 \
    -keystore smartschool-upload.jks \
    -alias smartschool-upload \
    -keyalg RSA -keysize 4096 -validity 9125
  ```
- [ ] Enroll in **Google Play App Signing** so Google safeguards the final app signing key and the local `.jks` serves as the rotatable **upload key**.
- [ ] Verify `.gitignore` and `.dockerignore` block `*.jks`, `*.keystore`, `.env*`, `*.apk`, `*.aab` before saving anything locally.
- [ ] Maintain at least **2 independent encrypted backups** of `smartschool-upload.jks`, key alias, store password, and key password (e.g., org password manager + offline encrypted vault). Test restoring from backup once.
- [ ] Record the upload key's **SHA-256 certificate fingerprint** in your internal release register (not passwords).
- [ ] **CI / Docker injection rules:**
  - Mount keystore read-only at `/keystore/smartschool.jks`.
  - Pass `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD` via CI secret environment variables only (never via `-P` Gradle CLI arguments).
  - `Dockerfile.android` creates a temporary `chmod 600` Gradle init script that reads `System.getenv(...)` and shreds/deletes the script via `trap ... EXIT`.
- [ ] **Rotation & compromise response:** If the upload key is lost or suspected compromised, immediately revoke CI secrets, generate a new upload key offline, export its PEM certificate (`keytool -export -rfc`), and submit an **Upload Key Reset** in Play Console. Schedule periodic access audits for everyone who can trigger signed builds.

## 6. Build & `bundleRelease` AAB Verification

### Build Command (signed AAB + optional APK)
```bash
docker build -f Dockerfile.android \
  --build-arg BUILD_FORMAT=aab \
  --build-arg ANDROID_CMDLINE_TOOLS_SHA256=<official-zip-sha256> \
  --build-arg EXPO_PUBLIC_API_URL=https://<final-domain> \
  --build-arg REQUIRE_RELEASE_SIGNING=true \
  -t smartschool-android:1.0.1 .

docker run --rm \
  -v /secure/path/smartschool-upload.jks:/keystore/smartschool.jks:ro \
  -v "$(pwd)/out:/out" \
  -e BUILD_FORMAT=aab \
  -e REQUIRE_RELEASE_SIGNING=true \
  -e EXPO_PUBLIC_API_URL=https://<final-domain> \
  -e KEYSTORE_PASSWORD \
  -e KEY_ALIAS \
  -e KEY_PASSWORD \
  smartschool-android:1.0.1
```
*(Use `BUILD_FORMAT=both` to produce both `smartschool-v2-release.apk` and `smartschool-v2-release.aab`, or `BUILD_FORMAT=apk` for APK only.)*

### Artifact Verification Commands
- [ ] **AAB signature check (`jarsigner`):**
  ```bash
  jarsigner -verify -verbose -certs out/smartschool-v2-release.aab
  keytool -printcert -jarfile out/smartschool-v2-release.aab
  ```
  Confirm output includes `jar verified.` and the **SHA-256 fingerprint** matches the production upload key (never `CN=Android Debug`).
- [ ] **AAB structure & manifest check (`bundletool`):**
  ```bash
  bundletool validate --bundle=out/smartschool-v2-release.aab
  bundletool dump manifest --bundle=out/smartschool-v2-release.aab
  ```
  Confirm `package="cloud.smartschools.app"`, `versionCode="2"`, `versionName="1.0.1"`, `targetSdkVersion="35"`, and expected permissions only.
- [ ] **Local install test from AAB (`bundletool`):**
  ```bash
  bundletool build-apks --bundle=out/smartschool-v2-release.aab \
    --output=out/smartschool.apks \
    --ks=/secure/path/smartschool-upload.jks \
    --ks-key-alias="$KEY_ALIAS" \
    --mode=universal
  bundletool install-apks --apks=out/smartschool.apks
  ```
- [ ] **APK signature check (when `BUILD_FORMAT=apk` or `both`):**
  ```bash
  /opt/android-sdk/build-tools/35.0.0/apksigner verify --print-certs out/smartschool-v2-release.apk
  ```
  Confirm v2/v3 signing passes and signer cert matches the upload key.
- [ ] **Bundle secret scan:** Inspect extracted JS bundle/resources for any unintended `.sslip.io`, `.nip.io`, `localhost`, passwords, or keystore artifacts.

## 7. Release Smoke Test Checklist (Physical Device, Signed Build)

Run on an Android device using the APK extracted from the exact `smartschool-v2-release.aab` above:

- [ ] **Login & Server URL Validation:**
  - Invalid credentials show clear error without crashing.
  - Valid login routes correctly per role (`SUPER_ADMIN` / `SCHOOL_ADMIN` / `TEACHER` / `ACCOUNTANT` / `LIBRARIAN` / `PARENT` / `STUDENT`).
  - Custom server URL rejects `http://`, invalid URLs, and `user:pass@` embedded credentials.
- [ ] **Session Refresh / Persistence:**
  - Force-close and relaunch restores session via `SecureStore` and hydrates `/api/v1/auth/me` (school, academic year, feature flags, locale).
  - Expired/revoked token returning HTTP `401` clears local session and returns cleanly to Login.
- [ ] **Core API Flows:**
  - Staff: dashboard, attendance marking, student directory, fee invoice list/payment/reminders, staff leaves, notices/events, library/transport/hostel.
  - Parent: child switcher, report card/academics, fees, student leave submission, notices/events.
  - Student: portal, exams/report card, homework list.
  - Language switch (`en` ↔ `gu`) updates UI and persists across relaunch (`PATCH /api/v1/auth/locale`).
  - Forgot password & change password flows respond cleanly.
  - Offline / timeout error states show actionable messages (20 s default / 45 s upload timeout).
- [ ] **File & Photo Uploads (`StudentHomeworkScreen`):**
  - Pick image via `expo-image-picker` and upload (`POST /api/v1/uploads` + `/api/v1/elearning/lessons/:id/progress`).
  - Pick PDF/document via `expo-document-picker` and upload.
  - Deny photo permission gracefully (no crash, helpful message).
- [ ] **Notifications:**
  - In-app notices and events render from `/api/v1/comms/notices` and `/api/v1/comms/events`.
  - Staff fee reminders endpoint (`/api/v1/finance/reminders`) reports sent count.
  - **Note:** Native OS push notifications (`expo-notifications` / FCM) are **not** implemented in `1.0.1`; confirm whether push is deferred or a launch blocker before submitting.
- [ ] **Logout & Origin Isolation:**
  - Logout calls `POST /api/v1/auth/logout`, clears `SecureStore` (`ss_auth_token`, `ss_auth_token_origin`), and resets state even when offline.
  - Switching server origin clears the previous origin's stored auth token before saving the new URL.

## 8. External Blockers (Must Be Provided Outside This Repo)

1. **Production Android Upload Keystore:** Real `.jks` file, alias, store password, and key password generated offline by the release owner.
2. **Final Production HTTPS Domain:** Valid TLS-backed custom domain (non-`.sslip.io`, non-`.nip.io`, non-local) for `EXPO_PUBLIC_API_URL`.
3. **Google Play Console Account & Listing Readiness:** Verified developer account, Play App Signing enrollment, privacy policy URL, account/data deletion URL, Data Safety answers, content rating, target audience declaration, and store graphics/screenshots.
