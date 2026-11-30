import { Button, Message, colors } from '@dorm/ui';
import { ActivityIndicator } from 'react-native';
import type { usePagedResource } from '../../use-paged-resource';

export function ListingLoadMore({ page, noun = 'listings' }: {
  page: Pick<ReturnType<typeof usePagedResource>, 'loadingMore' | 'moreError' | 'retryMore'>;
  noun?: 'listings' | 'accounts';
}) {
  if (page.moreError) return <Message kind="error" title={'Couldn’t load more ' + noun} detail={page.moreError}
    action={<Button label="Try again" tone="secondary" onPress={page.retryMore} />} />;
  return page.loadingMore ? <ActivityIndicator accessibilityLabel={'Loading more ' + noun} color={colors.accent} /> : null;
}
