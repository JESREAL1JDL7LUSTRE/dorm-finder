# DormDito

DormDito is an Expo app for finding boarding houses. Visitors browse without an account. Landlords upload photos, pin the location, add public contact details, and submit listings. Admins approve listings or request changes, monitor review decisions, and view activity counts.

The DormDito logo is a green map pin with a door inside the letter D. [SVG logo](apps/mobile/assets/dormdito-logo.svg) · [Original concepts](silong-logo-concepts.png)

## Run locally

Use Node.js 22.13 or newer and pnpm 11. Start Docker Desktop or your Docker daemon, then run these commands from the repository root.

```sh
pnpm install
pnpm dev
```

`pnpm exec turbo run dev` runs the same workflow. Turbo starts Supabase in Docker, applies pending local migrations to the existing database, and launches Expo with the local API URL and publishable key. The first run may take longer while Docker pulls the images. The dev command passes Expo its connection settings automatically.

Run `pnpm db:seed` with the local stack running to add the reference design's demo accounts, listings, photos, and activity. The local development sign-in screen has **Login as admin** and **Login as landlord** shortcuts. Rerunning the seed keeps existing demo listing and profile changes.

Run `pnpm dev:web` to launch the same stack and open the app in a browser. For Expo Go on a phone, use Expo’s default LAN connection and put the phone and development computer on the same network. Open the component gallery from Explore or visit `/components` on web. Press Ctrl+C to stop Expo and run `pnpm db:stop` to stop Supabase.

Supabase’s Docker stack is configured in `supabase/config.toml`. The CLI uses Supabase’s published images and applies the SQL files in `supabase/migrations/`. Search for `dorm-finder` in Docker Desktop’s Containers view.

To run Expo separately against a hosted Supabase project, copy `apps/mobile/.env.example` to `apps/mobile/.env`, set its public connection variables, and run `pnpm --filter @dorm/mobile exec expo start`. Expo shows sample listings when started separately without connection variables. To run a production Android build with an embedded map, supply a restricted Maps SDK for Android key in `GOOGLE_MAPS_ANDROID_API_KEY` when building.

## Expo builds

Run EAS commands from `apps/mobile`. The app is linked to [@dorm-project/dorm-finder](https://expo.dev/accounts/dorm-project/projects/dorm-finder).

The Android `development` profile builds a standalone APK for testers. Set the test Supabase URL and publishable key in the EAS `development` environment. Provision individual tester accounts in an isolated project with synthetic data. Local development with `pnpm dev` and `pnpm db:seed` has loopback-only demo sign-in shortcuts.

Upload the Android Firebase configuration as a secret file variable named `GOOGLE_SERVICES_JSON` in the EAS environment for the build profile. For local Android builds, place the file at `apps/mobile/google-services.json`. The Firebase registration must match `app.dormdito.finder`.

Set `GOOGLE_MAPS_ANDROID_API_KEY` in the EAS `development` environment before building Android. The key must allow the Maps SDK for Android, `app.dormdito.finder`, and the development signing certificate.

The `production` profile uses the EAS `production` environment. Keep Supabase service credentials on the server and developer env files out of Git.

### Android development client

From `apps/mobile`, build with `eas build --platform android --profile dev-client` and install the resulting APK. This profile opens the Expo launcher and loads your working copy from Metro. The `development` profile still builds the standalone tester APK.

From the repository root, run `pnpm --filter @dorm/mobile exec expo start --dev-client` to start Metro. Connect your phone to the same network and scan the QR code. Start local Supabase with `pnpm db:start` for account and listing flows when your `.env` points to the local stack. JavaScript and TypeScript edits load through Fast Refresh. Changes to native packages or native app configuration require a fresh dev-client build.

## Provision an admin

Create an account in Supabase Auth using the dashboard. In the SQL editor, add its user ID to the private admin table.

```sql
insert into private.admins (user_id) values ('REPLACE_WITH_AUTH_USER_UUID');
```

Sign in through the app to open the admin dashboard. New landlords submit one boarding house with photos and a public contact method. Admins approve that listing in **Review**, then select the landlord in **Users** and choose **Approve account**. The listing becomes public after both approvals. Configure email confirmation and delivery for a hosted environment. An approved listing stays visible while its proposed edits await review. Admins can deactivate a listing individually or suspend a landlord account to hide all its listings. The dashboard counts recorded actions over the past 30 days, including repeat opens.

## Public release setup

The public app includes `/privacy`, `/delete-account`, and `/listing-rules`. Set `EXPO_PUBLIC_PRIVACY_OPERATOR` to the legal operator name. The current privacy and moderation contact is `lustre.jesreal.ustp@gmail.com`. Keep the mailbox monitored, and confirm the notice and retention terms match your final operator, app audience, hosting regions, and provider settings.

- Host the web export on your public HTTPS domain with SPA routing to `index.html`, including direct visits to `/privacy` and `/delete-account`. Put the privacy URL in the Apple and Google listings and the deletion URL in Play Console. Complete the App Privacy and Data safety forms using the actual release configuration.
- Apply the Supabase migrations and deploy the `delete-account` Edge Function to the same project. With the correct project linked, use `pnpm exec supabase db push` and `pnpm exec supabase functions deploy delete-account`. The function verifies a recently password-authenticated landlord before hiding their listings, removing listing photos through Storage, and deleting the account through Auth. Verify deletion with a disposable test account in the release environment.
- Remove the old test-account variable from EAS. If a tester APK shipped with embedded credentials, rotate those credentials and revoke active sessions. Confirm that the test and live projects are separate, inspect the production bundle for credentials, and require individual admin accounts with verified MFA. Restrict the Android Maps key to the SDK, package name, and release certificate.
- Verify hosted email confirmations, Auth abuse protection, Supabase usage and spending controls, Google Cloud billing alerts, and database migration status. The database caps incoming app opens at 300 per minute, listing activity at 600, and reports at 30 across the project. The daily Supabase Cron job removes raw usage older than 90 days, resolved reports older than 90 days, and old rate-limit counters. Usage collection is opt-in. Firebase analytics and push auto-registration are disabled in new Android builds.
- Review incoming **Listing reports** from the admin dashboard and assign someone to handle privacy, deletion, and abuse requests. New app uploads are re-encoded as JPEG without source photo metadata. Review or replace older photos that may contain location metadata. Record the age-risk assessment, any applicable NPC registration, and the incident reporting procedure before publishing.

## Checks

- `pnpm exec turbo run build lint typecheck test` exports Android, iOS, and web bundles and runs application checks.
- `pnpm db:test` runs Supabase database policy tests against the local Docker stack.
- `pnpm db:stop` stops the local stack.

The preview uses [room photography from Unsplash](https://unsplash.com/).

# dorm-finder
