# Silong

Silong is an Expo app for finding boarding houses. Visitors browse without an account. Landlords upload photos, pin the location, add public contact details, and submit listings. Admins approve listings or request changes, monitor review decisions, and view activity counts.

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

To run Expo separately against a hosted Supabase project, copy `apps/mobile/.env.sample` to `apps/mobile/.env`, set its public connection variables, and run `pnpm --filter @dorm/mobile exec expo start`. Expo shows sample listings when started separately without connection variables. To run a production Android build with an embedded map, supply a restricted Maps SDK for Android key in `GOOGLE_MAPS_ANDROID_API_KEY` when building.

## Provision an admin

Create an account in Supabase Auth using the dashboard. In the SQL editor, add its user ID to the private admin table.

```sql
insert into private.admins (user_id) values ('REPLACE_WITH_AUTH_USER_UUID');
```

Sign in through the app to open the admin dashboard. Public registration creates landlord accounts. Configure email confirmation and delivery for a hosted environment. An approved listing stays visible while its proposed edits await review. Admins can deactivate a listing individually or suspend a landlord account to hide all its listings. The dashboard counts recorded actions over the past 30 days, including repeat opens.

## Checks

- `pnpm exec turbo run build lint typecheck test` exports Android, iOS, and web bundles and runs application checks.
- `pnpm db:test` runs Supabase database policy tests against the local Docker stack.
- `pnpm db:stop` stops the local stack.

The preview uses [room photography from Unsplash](https://unsplash.com/).

# dorm-finder
