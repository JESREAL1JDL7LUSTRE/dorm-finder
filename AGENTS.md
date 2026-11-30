# Repository Guidelines

## Product Scope

Build an Expo mobile app for finding boarding houses. Visitors browse approved, published listings without an account and can view photos, map locations, and contact details landlords choose to publish. The app has two account roles, landlord and admin. Public registration creates landlord accounts. Provision admin accounts separately. Landlords manage their own listings, submit them for review, and can add an optional Facebook link. Admins review and approve listings, monitor listing activity, and view analytics. Show an “Open on Facebook” action only when a valid link is present.

## Project Structure and Development

Use a Turborepo workspace. Start with `apps/mobile/` for Expo screens, feature code, and assets, `packages/ui/` for reusable components and design tokens, and `supabase/` for local configuration and migrations. Keep Supabase queries in feature data modules and colocate tests with the behavior they cover.

When scaffolding the workspace, wire up `pnpm dev` for local development and `pnpm exec turbo run build lint typecheck test` for project checks. Use Docker for local Supabase and document its startup command once configured.

## Design System and Coding Style

Build an in-app component gallery before feature screens. Use it to preview typography, spacing, colors, icons, and reusable controls, including buttons, inputs, listing cards, photo galleries, and map markers. Demonstrate loading, empty, error, and disabled states where applicable.

Use a shared icon-only left arrow for back navigation with an accessible destination label. Render static headings, navigation, and controls immediately. Use layout-matched skeletons only for unresolved data and keep existing results visible during safe background refreshes. For mutations with a predictable result, update the UI optimistically, reconcile with the server response, and roll back with a clear error on failure.

Use pull-to-refresh on read-only data screens. Keep loaded content visible and show refresh progress while the latest request settles.

Use TypeScript, two-space indentation, and PascalCase for React components. Use shared tokens, consistent icons, and one accent color for primary actions. Give listing photos and contact actions visual priority. Remove filler labels and badges. Check text contrast, headline wrapping, safe areas, and touch targets on phones. Reserve image space to prevent layout shifts. Use short, interruptible animations for meaningful feedback and respect reduced-motion settings.

## Testing and Pull Requests

Name tests `*.test.ts` or `*.test.tsx`. Use Supabase row-level security to verify that visitors can read only approved, published listings, landlords can edit only their own listings, and only admins can approve listings or access moderation and analytics data. Verify listing details with and without a Facebook link. Apply ownership checks to photo storage and keep Supabase service credentials out of the Expo app.

Use short, imperative commit subjects. In pull requests, summarize the change, list checks run, link related issues when available, and include screenshots or a short recording for UI changes.
