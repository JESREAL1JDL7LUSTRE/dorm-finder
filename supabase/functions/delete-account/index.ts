import { createClient } from '@supabase/supabase-js';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
};

function fail(status: number, message: string) {
  return Response.json({ message }, { status, headers: cors });
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (request.method !== 'POST') return fail(405, 'Use POST to delete an account.');
  const token = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return fail(401, 'Sign in again to confirm account deletion.');

  const url = Deno.env.get('SUPABASE_URL');
  const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}') as { default?: string };
  const key = keys.default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return fail(503, 'Account deletion is temporarily unavailable.');
  const admin = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: claims, error: invalidToken } = await admin.auth.getClaims(token);
  const now = Math.floor(Date.now() / 1000);
  if (invalidToken || !claims?.claims.amr?.some(({ method, timestamp }) =>
    method === 'password' && timestamp <= now && timestamp >= now - 300)) {
    return fail(401, 'Sign in again with your password to confirm account deletion.');
  }

  const { data: identity, error: missingUser } = await admin.auth.getUser(token);
  if (missingUser || !identity.user) return fail(401, 'Sign in again to confirm account deletion.');
  const p_user = identity.user.id;
  const { error: startError } = await admin.rpc('begin_account_deletion', { p_user });
  if (startError?.code === '42501') return fail(403, 'Only landlord accounts can be deleted here.');
  if (startError) return fail(503, 'Account deletion could not start. Try again.');

  // Keep the account hidden and allow a retry if Storage or Auth cannot finish.
  for (let batch = 0; batch < 10; batch += 1) {
    const { data: paths, error: listError } = await admin.rpc('account_deletion_photo_paths', { p_user });
    if (listError || !Array.isArray(paths)) break;
    if (!paths.length) {
      const { error: deleteError } = await admin.auth.admin.deleteUser(p_user);
      if (!deleteError || deleteError.code === 'user_not_found') {
        return Response.json({ deleted: true }, { headers: cors });
      }
      break;
    }
    const { error: removeError } = await admin.storage.from('listing-photos').remove(paths);
    if (removeError) break;
  }
  return fail(503, 'Your listings are hidden. Try again to finish deleting your account.');
});
