import { database } from '../supabase';
import { facebookLink } from './listings/listing';

export type PublicProfile = {
  display_name: string; public_email: string; public_phone: string;
  facebook_url: string; instagram_url: string; messenger_url: string;
};

export const emptyProfile: PublicProfile = {
  display_name: '', public_email: '', public_phone: '', facebook_url: '', instagram_url: '', messenger_url: '',
};

export const socialFields = [
  { field: 'facebook_url', label: 'Facebook', icon: 'facebook', hosts: ['facebook.com', 'www.facebook.com', 'm.facebook.com'] },
  { field: 'instagram_url', label: 'Instagram', icon: 'instagram', hosts: ['instagram.com', 'www.instagram.com'] },
  { field: 'messenger_url', label: 'Messenger', icon: 'message-circle', hosts: ['m.me'] },
] as const;

export function socialLink(field: typeof socialFields[number]['field'], input: string) {
  const text = input.trim();
  const network = socialFields.find((item) => item.field === field)!;
  if (!text || text.length > 500 || /\s|\\/.test(text)) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : 'https://' + text);
    if (!network.hosts.some((host) => host === url.hostname) || url.username || url.password || url.port ||
      !/^\/[a-zA-Z0-9_.]+(?:\/|$)/.test(url.pathname)) return null;
    url.protocol = 'https:';
    return field === 'facebook_url' ? facebookLink(url.href) : url.href;
  } catch {
    return null;
  }
}

export async function getProfile(id: string): Promise<PublicProfile | null> {
  const { data, error } = await database().from('landlord_profiles').select('*').eq('user_id', id).maybeSingle();
  if (error) throw error;
  return data as PublicProfile | null;
}

export async function updateProfile(id: string, profile: PublicProfile) {
  const input: PublicProfile = {
    ...profile, display_name: profile.display_name.trim(), public_email: profile.public_email.trim(),
    public_phone: profile.public_phone.trim(),
  };
  if (input.public_phone && !/^\+?[0-9 ()-]{7,28}$/.test(input.public_phone)) throw new Error('Enter a valid public phone number.');
  if (input.public_email && !/^[^\s?&@]+@[^\s?&@]+\.[^\s?&@]+$/.test(input.public_email)) throw new Error('Enter a valid public email.');
  for (const { field, label } of socialFields) {
    const normalized = socialLink(field, input[field]);
    if (input[field].trim() && !normalized) throw new Error('Enter a valid ' + label + ' link.');
    input[field] = normalized ?? '';
  }
  const { error } = await database().from('landlord_profiles').upsert({ user_id: id, ...input });
  if (error) throw error;
  return input;
}

export type ManagedAccount = {
  id: string; email: string; display_name: string; role: 'admin' | 'landlord'; active: boolean; pending_approval: boolean; has_verified_listing: boolean; listings: number;
};

export const accountsPageSize = 10;

export async function getAccountsPage(query: { search?: string; taken?: boolean | null; accountId?: string }, offset: number) {
  const { data, error } = await database().rpc('admin_users_page', {
    p_search: query.search ?? '', p_taken: query.taken ?? null, p_account_id: query.accountId ?? null, p_offset: offset,
  });
  if (error) throw error;
  const page = data as { items: ManagedAccount[]; has_more: boolean };
  return { items: page.items, hasMore: page.has_more };
}

export async function getManagedAccount(id: string) {
  if (!id) return null;
  return (await getAccountsPage({ accountId: id }, 0)).items[0] ?? null;
}

export async function approveLandlord(id: string) {
  const { error } = await database().rpc('approve_landlord', { account_id: id });
  if (error) throw error;
}

export async function setLandlordActive(id: string, active: boolean) {
  const { error } = await database().rpc('set_landlord_active', { account_id: id, active });
  if (error) throw error;
}

