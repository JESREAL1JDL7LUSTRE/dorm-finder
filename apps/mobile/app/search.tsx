import Feather from '@expo/vector-icons/Feather';
import { Button, Field, Heading, Message, colors, radius, space } from '@dorm/ui';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { trackDiscovery } from '../src/features/firebase-analytics';
import { ListingRow, ListingRowsSkeleton } from '../src/features/listings/browse-ui';
import { BudgetField } from '../src/features/listings/budget-field';
import type { Budget } from '../src/features/listings/budget';
import type { ListingOrder, ListingQuery } from '../src/features/listings/data';
import { ListingLoadMore } from '../src/features/listings/listing-load-more';
import { useListingPage } from '../src/features/listings/use-listing-page';
import { searchMaxLength, useDebouncedSearch, useSearchHistory } from '../src/features/listings/use-search-state';
import { Page } from '../src/layout';
import { SelectField } from '../src/features/select-field';

const orders = [['latest', 'Latest'], ['price_asc', 'Lowest price'], ['price_desc', 'Highest price']] as const;

export default function Search() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [typing, setTyping] = useState(false);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(blurTimer.current), []);
  const [budget, setBudget] = useState<Budget>({});
  const [order, setOrder] = useState<ListingOrder>('latest');
  const search = useDebouncedSearch(query);
  const history = useSearchHistory();
  const filters = useMemo<ListingQuery>(() => ({ scope: 'public', search, budget, order }), [search, budget, order]);
  const listings = useListingPage(filters);
  const results = listings.data?.items ?? [];
  const typedTerm = query.trim().toLowerCase();
  const suggestions = typing && typedTerm ? history.recent.filter((term) => term.toLowerCase().includes(typedTerm)) : [];

  function submit(term: string, source: 'keyboard' | 'recent') {
    setQuery(term);
    setTyping(false);
    history.remember(term);
    Keyboard.dismiss();
    if (term.trim()) trackDiscovery('search_submitted', { source });
  }

  return (
    <Page narrow refresh={listings.refresh} scrollKey={listings.scrollKey} onEndReached={listings.loadMore}>
      <Field label="Listing name or area" placeholder="Try Diliman" value={query} returnKeyType="search"
        onChangeText={(value) => { setQuery(value); setTyping(true); }}
        onFocus={() => clearTimeout(blurTimer.current)}
        onBlur={() => {
          clearTimeout(blurTimer.current);
          blurTimer.current = setTimeout(() => setTyping(false), 150);
        }}
        maxLength={searchMaxLength} onSubmitEditing={() => submit(query, 'keyboard')}
        leadingIcon={<Feather name="search" size={15} color={colors.muted} aria-hidden />} />
      {suggestions.length > 0 && (
        <View style={styles.suggestions}>
          {suggestions.map((term) => (
            <Pressable key={term} accessibilityRole="button" accessibilityLabel={'Search for ' + term}
              onPress={() => submit(term, 'recent')} style={({ pressed }) => [styles.term, pressed && styles.pressed]}>
              <Feather name="clock" size={14} color={colors.muted} aria-hidden />
              <Text style={styles.termText}>{term}</Text>
            </Pressable>
          ))}
        </View>
      )}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <BudgetField value={budget} onChange={(value) => {
          setBudget(value);
          trackDiscovery('budget_filter_changed', { enabled: value.min !== undefined || value.max !== undefined });
        }} />
        <SelectField label="Sort by" value={order} options={orders} onChange={(value) => {
          if (value === order) return;
          setOrder(value);
          trackDiscovery('listing_sort_changed', { order: value });
        }} />
      </View>
      <View style={{ gap: 9 }}>
        <Heading size="card">Search results</Heading>
        {listings.loading && <ListingRowsSkeleton label="Loading search results" count={5} />}
        {listings.error && <Message kind="error" title="Couldn’t load search results" detail={listings.error}
          action={<Button label="Try again" tone="secondary" onPress={listings.reload} />} />}
        {!listings.loading && !listings.error && !results.length && <Message title="No listings match your search" />}
        {results.map((item) => <ListingRow key={item.id} listing={item}
          onPress={() => {
            setTyping(false);
            history.remember(search);
            router.push({ pathname: '/listing/[id]', params: { id: item.id, source: 'search' } });
          }} />)}
        <ListingLoadMore page={listings} />
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  suggestions: { marginTop: -space.xs, overflow: 'hidden', borderRadius: radius.control,
    borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  term: { flexDirection: 'row', alignItems: 'center', minHeight: 44, maxWidth: '100%', gap: space.xs,
    paddingHorizontal: space.sm, paddingVertical: space.xs },
  pressed: { backgroundColor: colors.soft },
  termText: { flexShrink: 1, color: colors.ink, fontSize: 13 },
});

