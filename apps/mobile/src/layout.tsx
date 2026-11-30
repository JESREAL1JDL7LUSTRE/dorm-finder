import { colors, space } from '@dorm/ui';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavClearance, useRoleChrome } from './features/roles';
import { RefreshScrollView, type Refresh } from './refresh-scroll-view';

export function Page({ children, narrow = false, refresh, fullBleed = false, extraBottomPadding = 0, scrollKey, onEndReached }: {
  children: ReactNode; narrow?: boolean; refresh?: Refresh; fullBleed?: boolean; extraBottomPadding?: number;
  scrollKey?: object; onEndReached?: () => void;
}) {
  const chrome = useRoleChrome();
  const navClearance = useNavClearance();
  const body = (
    <View style={[styles.page, narrow && styles.narrow, chrome && styles.inShell,
      chrome && !fullBleed && { paddingBottom: navClearance + space.sm + extraBottomPadding },
      fullBleed && styles.fullBleed]}>{children}</View>
  );

  return (
    <SafeAreaView edges={fullBleed ? [] : chrome?.showsHeader ? [] : chrome ? ['top'] : ['top', 'bottom']} style={styles.safe}>
      {fullBleed ? body : (
        <RefreshScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll} refresh={refresh}
          scrollKey={scrollKey} onEndReached={onEndReached}>
          {body}
        </RefreshScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  scroll: { flexGrow: 1 },
  page: { width: '100%', maxWidth: 1160, alignSelf: 'center', paddingHorizontal: space.md,
    paddingTop: space.sm, paddingBottom: space.xl, gap: space.lg },
  narrow: { maxWidth: 720 },
  inShell: { maxWidth: 428, paddingHorizontal: 12, paddingTop: 7, paddingBottom: 18, gap: 14 },
  fullBleed: { flex: 1, paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0, gap: 0 },
});

