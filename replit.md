# Running BloodIn on Replit

The main project is an Expo and React Native app. Replit runs its web target
with the `Start application` workflow, which starts Expo on port 5000.

## Setup

1. Install dependencies from the repository root with `npm ci`.
2. Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` in
   Replit Secrets to connect the app to your Supabase project. These public
   client settings are required for authentication and database-backed flows.
3. Start the app with `BROWSER=none npm run web -- --port 5000 --host lan`.

For local native development, use `npm start`, `npm run android`, or
`npm run ios` as described in `README.md`.

The separate CareDesk portal is under `health-worker-portal/` and is not part
of the root Expo workflow.
