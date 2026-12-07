import { FunctionsHttpError } from '@supabase/supabase-js';
import { database } from '../supabase';

export const privacyEmail = 'lustre.jesreal.ustp@gmail.com';
export const privacyOperator = process.env.EXPO_PUBLIC_PRIVACY_OPERATOR?.trim() || 'the DormDito team';

export async function deleteLandlordAccount(email: string, password: string) {
  const client = database();
  const { data: signIn, error: signInError } = await client.auth.signInWithPassword({ email: email.trim(), password });
  if (signInError || !signIn.session) throw new Error('Check your email and password and try again.');
  const { data, error } = await client.functions.invoke<{ deleted: boolean }>('delete-account', {
    method: 'POST', headers: { Authorization: `Bearer ${signIn.session.access_token}` },
  });
  if (error instanceof FunctionsHttpError) {
    const body: { message?: string } | null = await error.context.json().catch(() => null);
    if (body?.message) throw new Error(body.message);
  }
  if (error || !data?.deleted) throw new Error('Account deletion is temporarily unavailable. Try again or email the privacy contact.');
  await client.auth.signOut({ scope: 'local' });
}

export const reportReasons = [
  ['scam', 'Scam or misleading listing'],
  ['personal_information', 'Private contact details or address'],
  ['photo_rights', 'Photos used without permission'],
  ['unsafe', 'Unsafe or abusive content'],
  ['other', 'Other'],
] as const;
type ReportReason = typeof reportReasons[number][0];
export type ListingReport = {
  id: string; listing_id: string; title: string; reason: ReportReason; detail: string; reported_at: string;
};

export async function reportListing(id: string, reason: ReportReason, detail: string) {
  const { error } = await database().rpc('report_listing', { p_listing: id, p_reason: reason, p_detail: detail });
  if (error) throw error;
}

export async function getListingReports(): Promise<ListingReport[]> {
  const { data, error } = await database().rpc('admin_listing_reports');
  if (error) throw error;
  return data;
}

export async function resolveListingReport(id: string) {
  const { error } = await database().rpc('resolve_listing_report', { p_id: id });
  if (error) throw error;
}
