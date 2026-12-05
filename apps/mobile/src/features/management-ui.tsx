import { Button, Copy, Heading, Skeleton, SkeletonBlock, SkeletonLine, Status, colors, radius, space } from '@dorm/ui';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import type { ManagedAccount } from './accounts-data';
import type { Listing } from './listings/listing';

export function AccountAvatar({ name, large = false }: { name: string; large?: boolean }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]?.toUpperCase()).join('');
  return <View aria-hidden style={[styles.avatar, large && styles.largeAvatar]}>
    <Text style={[styles.emphasis, large && styles.largeInitials]}>{initials}</Text>
  </View>;
}

export function AccountRow({ account, onOpen, profile = false }: { account: ManagedAccount; onOpen?: () => void; profile?: boolean }) {
  const body = <>
    <AccountAvatar name={account.display_name} />
    <View style={styles.details}>
      <Text style={styles.accountName}>{account.display_name}</Text>
      <Copy>{profile ? 'Landlord account' : account.role === 'admin' ? 'Admin'
        : 'Landlord · ' + account.listings + (account.listings === 1 ? ' listing' : ' listings')}</Copy>
    </View>
    {!account.active && <Text style={styles.warning}>{account.pending_approval ? 'Pending approval' : 'Deactivated'}</Text>}
    {account.active && (profile || account.role === 'admin') && <Text style={styles.badge}>{profile ? 'Active' : 'Admin'}</Text>}
  </>;
  return onOpen ? <Pressable accessibilityRole="button" accessibilityLabel={'Manage ' + account.display_name}
    onPress={onOpen} style={styles.account}>{body}</Pressable> : <View style={styles.account}>{body}</View>;
}

export function AccountRowsSkeleton({ label, count = 3, profile = false }: { label: string; count?: number; profile?: boolean }) {
  return (
    <Skeleton label={label} gap={14}>
      {Array.from({ length: count }, (_, index) => (
        <View key={index} style={styles.account}>
          <View style={styles.avatar} />
          <View style={styles.details}>
            <SkeletonLine width="61%" lineHeight={20} />
            {profile ? <Copy>Landlord account</Copy> : <SkeletonLine width="49%" />}
          </View>
          {profile && <SkeletonBlock width={42} height={18} cornerRadius={radius.pill} />}
        </View>
      ))}
    </Skeleton>
  );
}

export function ListingState({ listing }: { listing: Listing }) {
  if (listing.hidden_at) return <Text style={styles.warning}>Deactivated</Text>;
  if (listing.pendingEdit) return <Copy>Edit in review</Copy>;
  return <Status status={listing.status} />;
}

export type Confirmation = { title: string; detail: string; label: string; danger?: boolean; onConfirm: () => void };

export function listingVisibilityConfirmation(listing: Listing, onConfirm: (hidden: boolean) => void): Confirmation {
  const hidden = !listing.hidden_at;
  const label = hidden ? 'Deactivate listing' : 'Reactivate listing';
  return {
    title: label + '?', label, danger: hidden,
    detail: hidden ? 'Guests will no longer see ' + listing.title + '.'
      : 'An approved listing becomes visible when its landlord is active.',
    onConfirm: () => onConfirm(hidden),
  };
}

export function ConfirmationDialog({ value, onCancel }: { value: Confirmation | null; onCancel: () => void }) {
  if (!value) return null;
  return (
    <Modal transparent animationType="none" onRequestClose={onCancel}>
      <View style={styles.overlay}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close confirmation" onPress={onCancel} style={StyleSheet.absoluteFill} />
        <View accessibilityViewIsModal style={styles.dialog}>
          <Heading size="card">{value.title}</Heading>
          <Copy>{value.detail}</Copy>
          <View style={styles.actions}>
            <Button label="Cancel" tone="secondary" onPress={onCancel} />
            {value.danger ? <Pressable accessibilityRole="button" onPress={value.onConfirm} style={styles.danger}>
              <Text style={styles.dangerLabel}>{value.label}</Text>
            </Pressable> : <Button label={value.label} onPress={value.onConfirm} />}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  account: { flexDirection: 'row', alignItems: 'center', minHeight: 66, gap: 10, padding: space.sm,
    backgroundColor: colors.surface, borderRadius: radius.panel, borderWidth: 1, borderColor: colors.line },
  avatar: { width: 35, height: 35, alignItems: 'center', justifyContent: 'center',
    borderRadius: radius.pill, backgroundColor: colors.soft },
  largeAvatar: { width: 52, height: 52 },
  emphasis: { color: colors.accent, fontWeight: '800' },
  largeInitials: { fontSize: 19 },
  details: { flex: 1, gap: 2 },
  accountName: { color: colors.ink, fontSize: 16, lineHeight: 20, fontWeight: '700' },
  badge: { fontSize: 11, color: colors.accent, paddingHorizontal: 7, paddingVertical: 3,
    borderRadius: radius.pill, backgroundColor: colors.soft, overflow: 'hidden', fontWeight: '800' },
  warning: { color: colors.danger, fontSize: 13, fontWeight: '800' },
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: space.md, backgroundColor: '#17312b73' },
  dialog: { width: '100%', maxWidth: 420, padding: space.lg, borderRadius: radius.panel, backgroundColor: colors.surface, gap: space.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: space.xs },
  danger: { minHeight: 48, padding: space.sm, borderRadius: radius.control, justifyContent: 'center', backgroundColor: colors.danger },
  dangerLabel: { fontWeight: '800', color: colors.surface },
});

