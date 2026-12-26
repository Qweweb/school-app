# SmartSchool v2 — Mobile App (Android)

React Native (Expo SDK 52 + TypeScript) mobile companion app for **SmartSchool v2**, connected 100% to live REST APIs at `https://smartschool.200.234.33.141.sslip.io` (customizable on the Login screen).

## Tech Stack
- **Expo SDK 52** (`52.0.49`) + **React Native `0.76.9`** + **React `18.3.1`** (`newArchEnabled: false`)
- **Navigation:** `@react-navigation/native`, `@react-navigation/native-stack`, `@react-navigation/bottom-tabs`
- **Storage:** `expo-secure-store` (encrypted JWT Bearer token), `@react-native-async-storage/async-storage` (locale & server URL)
- **Uploads:** `expo-image-picker` + `expo-document-picker` (real multipart FormData upload to `/api/v1/uploads`)
- **Languages:** English (`en`) & Gujarati (`gu`) synced with `PATCH /api/v1/auth/locale`

## Role-Specific Tabs
- **Parent:** Home (multi-child switcher), Academics (homework, syllabus, report cards, library, transport), Fees, Leave, Profile
- **Student:** Home (attendance, today's routine, transport, hostel meals), Homework (real file/photo upload), Exams (marks + library), Notices, Profile
- **School Admin / Receptionist:** Home, Students (search, call & WhatsApp), Attend (mark P/A/L + WhatsApp absent alerts + student leaves), Fees (collect Cash/UPI/Bank/Cheque + WA reminders), More
- **Teacher:** Home, Students, Attend, Exams, More
- **Accountant:** Home, Fees, Staff & Leaves, Transport, More
- **Librarian:** Home, Library (books, issues, returns), Notices, More
- **Super Admin:** Platform Overview (MRR, plans, logs), Schools, Profile

## Local Checks (Lightweight JS Only)
```bash
npm install
npm run typecheck
NODE_OPTIONS=--max-old-space-size=1536 npx expo export --platform android --output-dir dist-android-check
```

## Build Signed Release APK via Docker (Linux x86_64)
```bash
docker build -f Dockerfile.android -t smartschool-apk-builder .
docker run --rm \
  -v /path/to/keystore:/keystore:ro \
  -v $(pwd)/out:/out \
  -e KEYSTORE_PASSWORD="***" \
  -e KEY_ALIAS="smartschool" \
  -e KEY_PASSWORD="***" \
  smartschool-apk-builder
```
Output: `./out/smartschool-v2-release.apk`
