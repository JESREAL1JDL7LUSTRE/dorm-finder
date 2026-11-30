import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { errorMessage } from './supabase';
import { useResource } from './use-resource';

type Tail<Item> = {
  feed: object;
  items: Item[];
  nextOffset: number;
  hasMore: boolean;
  loading: boolean;
  error?: string;
};

export function usePagedResource<Item extends { id: string }, Query extends object>(
  query: Query, getPage: (query: Query, offset: number) => Promise<{ items: Item[]; hasMore: boolean }>,
  pageSize: number, enabled = true,
) {
  const focused = useIsFocused();
  const refreshVersion = useRef(0);
  const request = useRef<{ feed: object; offset: number; pending: boolean } | null>(null);
  const [tail, setTail] = useState<Tail<Item>>();
  const load = useCallback(async () => {
    const version = refreshVersion.current;
    return { ...await getPage(query, 0), version };
  }, [getPage, query]);
  const resource = useResource(load, { enabled, keepData: true });
  const first = resource.data;
  const firstIds = first?.items.map(({ id }) => id).join(',');
  // Retain appended pages on return from a detail screen when the first page is unchanged.
  const feed = useMemo(() => ({ query, firstIds, version: first?.version }), [query, firstIds, first?.version]);
  const extra = tail?.feed === feed ? tail : undefined;
  const items = useMemo(() => {
    if (!first) return undefined;
    if (!extra?.items.length) return first.items;
    const seen = new Set(first.items.map(({ id }) => id));
    return [...first.items, ...extra.items.filter(({ id }) => !seen.has(id))];
  }, [first, extra?.items]);
  const hasMore = Boolean(first?.hasMore && (extra?.hasMore ?? true));

  useEffect(() => () => {
    if (request.current?.feed === feed) request.current = null;
  }, [feed]);

  async function fetchMore(retry = false) {
    const offset = extra?.nextOffset ?? pageSize;
    const previous = request.current?.feed === feed ? request.current : null;
    if (!focused || !hasMore || resource.refresh.refreshing || resource.error || previous?.pending ||
      (!retry && (extra?.error || previous?.offset === offset))) return;
    const token = { feed, offset, pending: true };
    request.current = token;
    setTail({ feed, items: extra?.items ?? [], nextOffset: offset, hasMore, loading: true });
    try {
      const page = await getPage(query, offset);
      if (request.current !== token) return;
      setTail((current) => {
        if (current?.feed !== feed) return current;
        const seen = new Set(current.items.map(({ id }) => id));
        const added = page.items.filter(({ id }) => !seen.has(id));
        return { feed, items: [...current.items, ...added], nextOffset: offset + pageSize, hasMore: page.hasMore, loading: false };
      });
    } catch (error) {
      if (request.current === token) setTail((current) => current?.feed === feed
        ? { ...current, loading: false, error: errorMessage(error) } : current);
    } finally {
      token.pending = false;
    }
  }

  return {
    ...resource,
    data: items === undefined ? undefined : { items, hasMore },
    scrollKey: query,
    loadingMore: Boolean(extra?.loading),
    moreError: extra?.error,
    loadMore: () => void fetchMore(),
    retryMore: () => void fetchMore(true),
    updateItem: (id: string, update: (item: Item) => Item) => {
      const updateItems = (page: Item[]) => page.map((item) => item.id === id ? update(item) : item);
      if (first) resource.update({ ...first, items: updateItems(first.items) });
      setTail((current) => current?.feed === feed ? { ...current, items: updateItems(current.items) } : current);
    },
    reload: () => { refreshVersion.current += 1; resource.reload(); },
    refresh: {
      refreshing: resource.refresh.refreshing,
      onRefresh: () => { refreshVersion.current += 1; resource.refresh.onRefresh(); },
    },
  };
}
