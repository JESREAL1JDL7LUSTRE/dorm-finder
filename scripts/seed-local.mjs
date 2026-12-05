import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const mobile = createRequire(new URL('../apps/mobile/package.json', import.meta.url));
const { createClient } = mobile('@supabase/supabase-js');
const manifest = require.resolve('supabase/package.json');
const cli = resolve(dirname(manifest), require(manifest).bin.supabase);
const root = fileURLToPath(new URL('..', import.meta.url));
const credentials = JSON.parse(await readFile(new URL('../apps/mobile/src/demo-accounts.json', import.meta.url), 'utf8'));
const status = JSON.parse(execFileSync(process.execPath, [cli, 'status', '-o', 'json'], {
  cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
}));
const api = new URL(status.API_URL);
if (!['127.0.0.1', 'localhost'].includes(api.hostname) || !status.DB_URL?.includes('127.0.0.1:')) {
  throw new Error('Seed data requires the local Supabase stack.');
}
const client = createClient(api.href, status.SECRET_KEY || status.SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const sql = (query) => execFileSync('docker', ['exec', 'supabase_db_dorm-finder', 'psql', '-U', 'postgres', '-d', 'postgres',
  '-At', '-v', 'ON_ERROR_STOP=1', '-c', query], { encoding: 'utf8' }).trim();
const checked = ({ data, error }) => {
  if (error) throw new Error(error.message);
  return data;
};

async function account(email) {
  if (!/^[a-z]+@silong\.example$/.test(email)) throw new Error('Invalid demo account address.');
  const existing = sql("select id from auth.users where email = '" + email + "';");
  if (existing) return existing;
  const result = checked(await client.auth.admin.createUser({ email, password: credentials.password, email_confirm: true }));
  return result.user.id;
}

const [admin, mara, joel] = await Promise.all([account(credentials.admin), account(credentials.landlord), account(credentials.otherLandlord)]);
if (![admin, mara, joel].every((id) => /^[a-f0-9-]{36}$/.test(id))) throw new Error('Invalid demo account ID.');
sql("insert into private.admins (user_id) values ('" + admin + "') on conflict do nothing;");
sql("update auth.users set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || " +
  "jsonb_build_object('full_name', 'Ana Cruz') where id = '" + admin + "' and nullif(raw_user_meta_data->>'full_name', '') is null;");
sql("insert into private.landlord_approvals (user_id) values ('" + mara + "'), ('" + joel + "') on conflict do nothing;");
checked(await client.from('landlord_profiles').upsert([
  { user_id: mara, display_name: 'Mara Reyes', public_email: 'mara@example.com', public_phone: '+63 900 000 0000',
    facebook_url: 'https://www.facebook.com/marareyes.stays', instagram_url: 'https://instagram.com/marareyes.rooms',
    messenger_url: 'https://m.me/marareyes.stays' },
  { user_id: joel, display_name: 'Joel Santos', public_email: 'joel@example.com', public_phone: '+63 917 555 0142',
    facebook_url: 'https://www.facebook.com/joelsantos.boarding', instagram_url: '', messenger_url: '' },
], { onConflict: 'user_id', ignoreDuplicates: true }));

const listingId = (number) => 'e0010000-0000-4000-8000-' + String(number).padStart(12, '0');
const listings = [
  [1, mara, 'Sunlit Room near UP', 'Diliman, Quezon City', 6500, ['sunlit.jpg', 'garden.jpg'], 14.6549, 121.0684, 'approved',
    'A bright room near UP Diliman with space to study.'],
  [2, mara, 'The Garden Studio', 'Teachers Village, Quezon City', 8900, ['garden.jpg', 'acacia-portrait.jpg'], 14.6453, 121.0555, 'pending',
    'A studio with a garden-facing window and a work table.'],
  [3, mara, 'Corner House Boarding', 'Katipunan, Quezon City', 5200, ['corner.jpg', 'acacia-portrait.jpg'], 14.6408, 121.0736, 'approved',
    'A furnished room near Katipunan Avenue.'],
  [4, joel, 'Krus na Ligas Residence', 'Krus na Ligas, Quezon City', 5800, ['sunlit.jpg', 'acacia-portrait.jpg', 'garden.jpg'],
    14.6495, 121.0612, 'approved',
    'A quiet boarding house near local shops and campus.'],
  [5, joel, 'Maginhawa Loft Suites', 'Teachers Village East, QC', 7400, ['garden.jpg', 'sunlit.jpg'], 14.6468, 121.0601, 'pending',
    'A loft near Maginhawa’s food and transit stops.'],
  [6, mara, 'Acacia Corner Room', 'Loyola Heights, Quezon City', 7100, ['acacia-portrait.jpg', 'sunlit.jpg'],
    14.6378, 121.0754, 'approved', 'A private single room with a window-side desk and access to a shared kitchen.'],
  [7, joel, 'Balara Window Room', 'Old Balara, Quezon City', 6200, ['corner.jpg', 'garden.jpg'],
    14.6654, 121.0794, 'approved', 'A furnished room with afternoon light and a shared dining area.'],
  [8, mara, 'Sikatuna Study Room', 'Sikatuna Village, Quezon City', 4800, ['sunlit.jpg', 'acacia-portrait.jpg'],
    14.6362, 121.0589, 'approved', 'A single room with a desk and nearby public transport.'],
  [9, joel, 'UP Village Shared Room', 'UP Village, Quezon City', 3900, ['corner.jpg', 'sunlit.jpg'],
    14.6492, 121.0580, 'approved', 'A bed space in a shared room with a common kitchen and laundry area.'],
  [10, mara, 'Xavierville Studio', 'Loyola Heights, Quezon City', 10900, ['garden.jpg', 'corner.jpg'],
    14.6307, 121.0745, 'approved', 'A furnished studio with a private bathroom and space for a small dining table.'],
  [11, joel, 'Mapayapa Boarding House', 'Pasong Tamo, Quezon City', null, ['corner.jpg', 'sunlit.jpg'],
    14.6776, 121.0603, 'approved', 'A private room on a residential street. Ask the landlord for the current rent.'],
  [12, mara, 'Botocan Corner Studio', 'Botocan, Quezon City', 8300, ['garden.jpg', 'sunlit.jpg'],
    14.6402, 121.0512, 'pending', 'A studio with a private bathroom and a corner window.'],
  [13, mara, 'Pinyahan Room for Two', 'Pinyahan, Quezon City', 7600, ['corner.jpg', 'garden.jpg'],
    14.6347, 121.0458, 'draft', 'A room for two with access to a shared kitchen and common bathroom.'],
];

// Fictional listings with approximate city locations for testing map browsing.
const regionalListings = [
  [14, 'University Belt Study Room', 'Sampaloc, Manila', 6400, 14.608, 120.990],
  [15, 'Intramuros Courtyard Room', 'Intramuros, Manila', 7200, 14.591, 120.974],
  [16, 'Taft Avenue Boarders House', 'Malate, Manila', 8300, 14.568, 120.992],
  [17, 'Pine View Study Room', 'Baguio City, Benguet', 7500, 16.414, 120.598],
  [18, 'Dagupan Riverside Room', 'Dagupan City, Pangasinan', 4900, 16.043, 120.334],
  [19, 'La Union Town Room', 'San Fernando City, La Union', 5800, 16.615, 120.319],
  [20, 'Tarlac Town Studio', 'Tarlac City, Tarlac', 5100, 15.479, 120.597],
  [21, 'Angeles Garden Room', 'Angeles City, Pampanga', 5900, 15.145, 120.589],
  [22, 'Malolos Campus Room', 'Malolos City, Bulacan', 5200, 14.852, 120.816],
  [23, 'Antipolo Hillside Room', 'Antipolo City, Rizal', 6100, 14.587, 121.176],
  [24, 'Tagaytay Window Room', 'Tagaytay City, Cavite', 7600, 14.101, 120.962],
  [25, 'Calamba Shared Room', 'Calamba City, Laguna', 4500, 14.203, 121.155],
  [26, 'Batangas Town Boarding', 'Batangas City, Batangas', 5700, 13.755, 121.059],
  [27, 'Lucena Balcony Room', 'Lucena City, Quezon', 5300, 13.941, 121.623],
  [28, 'Naga Study Nook', 'Naga City, Camarines Sur', 4400, 13.624, 123.185],
  [29, 'Legazpi Corner Room', 'Legazpi City, Albay', 5600, 13.140, 123.743],
  [30, 'Palawan Airport Area Studio', 'Puerto Princesa City, Palawan', 8000, 9.744, 118.748],
  [31, 'Iloilo Riverside Room', 'Iloilo City, Iloilo', 6700, 10.720, 122.554],
  [32, 'Bacolod Town Study Room', 'Bacolod City, Negros Occidental', 5500, 10.677, 122.955],
  [33, 'Cebu Campus Boarding', 'Cebu City, Cebu', 6900, 10.309, 123.894],
  [34, 'Lahug Garden Studio', 'Lahug, Cebu City', 8900, 10.328, 123.894],
  [35, 'Mandaue Shared Room', 'Mandaue City, Cebu', 4800, 10.330, 123.943],
  [36, 'Dumaguete University Room', 'Dumaguete City, Negros Oriental', 6400, 9.313, 123.308],
  [37, 'Tagbilaran Town Room', 'Tagbilaran City, Bohol', 5900, 9.650, 123.855],
  [38, 'Tacloban Bayview Room', 'Tacloban City, Leyte', 5100, 11.242, 125.003],
  [39, 'Cagayan de Oro Study Room', 'Cagayan de Oro City, Misamis Oriental', 6100, 8.482, 124.647],
  [40, 'Iligan Town Boarders House', 'Iligan City, Lanao del Norte', 4600, 8.228, 124.245],
  [41, 'Davao Campus Room', 'Davao City, Davao del Sur', 6400, 7.075, 125.613],
  [42, 'Davao South Studio', 'Matina, Davao City', 7800, 7.053, 125.587],
  [43, 'General Santos Garden Room', 'General Santos City, South Cotabato', 5700, 6.118, 125.171],
  [44, 'Zamboanga Town Studio', 'Zamboanga City, Zamboanga del Sur', 6600, 6.921, 122.079],
  [45, 'Butuan Riverside Room', 'Butuan City, Agusan del Norte', 4900, 8.950, 125.542],
];
const regionalPhotos = [
  ['sunlit.jpg', 'acacia-portrait.jpg'], ['corner.jpg', 'garden.jpg'], ['garden.jpg', 'sunlit.jpg'],
];
for (const [index, [number, title, address, rent, latitude, longitude]] of regionalListings.entries()) {
  listings.push([number, index % 2 ? joel : mara, title, address, rent, regionalPhotos[index % regionalPhotos.length],
    latitude, longitude, 'approved', 'A furnished boarding room with a shared kitchen and nearby public transport.']);
}
const takenDemos = new Set([17, 25, 35]);

for (const [number, owner_id, title, address, monthly_rent, files, latitude, longitude, listingStatus, description] of listings) {
  const id = listingId(number);
  const photoPaths = files.map((file) => owner_id + '/' + id + '/' + file);
  const [cover] = photoPaths;
  const existing = checked(await client.from('listings').select('owner_id,photo_paths').eq('id', id).maybeSingle());
  if (existing) {
    if (existing.owner_id !== owner_id) throw new Error('A fixture listing ID is already in use.');
    // Upgrade the original one-photo gallery. Preserve edited photo lists.
    if (existing.photo_paths.length !== 1 || existing.photo_paths[0] !== cover) continue;
  }
  for (const [index, file] of files.entries()) {
    if (existing && index === 0) continue;
    const image = await readFile(new URL('../apps/mobile/assets/' + file, import.meta.url));
    const upload = await client.storage.from('listing-photos').upload(photoPaths[index], image, { contentType: 'image/jpeg' });
    if (upload.error && String(upload.error.statusCode) !== '409' && upload.error.error !== 'Duplicate') throw upload.error;
  }
  if (existing) {
    checked(await client.from('listings').update({ photo_paths: photoPaths })
      .eq('id', id).eq('owner_id', owner_id).eq('photo_paths', '{' + cover + '}'));
    continue;
  }
  const date = new Date(Date.now() - (number - 1) * 60000).toISOString();
  checked(await client.from('listings').insert({ id, owner_id, title, address, description, monthly_rent, latitude, longitude,
    status: listingStatus, is_taken: takenDemos.has(number), photo_paths: photoPaths, created_at: date, updated_at: date }));
}

const weekly = [[6, 9, 8, 12, 9, 15, 18], [], [3, 4, 3, 5, 5, 6, 8], [35, 45, 40, 55, 52, 63, 70]];
for (const [index, kind, count, offset] of [[0, 'view', 130, 1000], [2, 'view', 56, 2000], [3, 'view', 1296, 3000],
  [0, 'contact', 18, 5000], [2, 'contact', 6, 6000]]) {
  let cumulative = 0;
  const buckets = (kind === 'view' ? weekly[index] : []).map((value, day) => {
    cumulative += value;
    return 'when n <= ' + cumulative + ' then ' + (6 - day) + ' ';
  }).join('');
  const age = buckets ? 'case ' + buckets + 'else n % 22 + 7 end' : 'n % 28';
  sql("insert into private.listing_events (id, listing_id, kind, occurred_at) overriding system value " +
    "select -(n+" + offset + "), '" + listingId(index + 1) + "', '" + kind + "', date_trunc('day', now()) - interval '1 day' * " +
    "(" + age + ") from generate_series(1," + count + ") n on conflict (id) do update set occurred_at = excluded.occurred_at;");
}
console.log('Local demo data is ready. Use the demo account buttons on Sign in.');

