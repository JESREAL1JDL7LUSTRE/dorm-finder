import Feather from '@expo/vector-icons/Feather';
import { colors, radius, space } from '@dorm/ui';
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, Text, View, type LayoutRectangle } from 'react-native';

type Anchor = ComponentRef<typeof Pressable>;
type Options = { align?: 'start' | 'end'; minWidth?: number };
type Menu = { id: string; anchor: LayoutRectangle; content: ReactNode; options: Options };
type Controller = {
  activeId?: string;
  show: (id: string, anchor: Anchor, content: ReactNode, options: Options) => void;
  close: (id?: string) => void;
};

const Dropdown = createContext<Controller | null>(null);
const edge = space.sm;

export function DropdownHost({ children }: { children: ReactNode }) {
  const frame = useRef<ComponentRef<typeof View>>(null);
  const panel = useRef<ComponentRef<typeof View>>(null);
  const pending = useRef<{ id: string } | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [menu, setMenu] = useState<Menu | null>(null);
  const activeId = menu?.id;

  const close = useCallback((id?: string) => {
    if (!id || pending.current?.id === id) pending.current = null;
    setMenu((current) => !id || current?.id === id ? null : current);
  }, []);

  function show(id: string, anchor: Anchor, content: ReactNode, options: Options) {
    const request = { id };
    pending.current = request;
    frame.current?.measureInWindow((frameX, frameY) => {
      anchor.measureInWindow((x, y, width, height) => {
        if (pending.current !== request || width <= 0 || height <= 0) return;
        setMenu({ id, anchor: { x: x - frameX, y: y - frameY, width, height }, content, options });
      });
    });
  }

  useEffect(() => {
    if (!activeId) return;
    if (Platform.OS === 'web') panel.current?.focus();
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { close(); return true; });
    return () => subscription.remove();
  }, [activeId, close]);

  let position;
  if (menu && size.width > 0 && size.height > 0) {
    const { anchor, options } = menu;
    const width = Math.min(size.width - edge * 2, Math.max(anchor.width, options.minWidth ?? 0));
    const preferredLeft = options.align === 'end' ? anchor.x + anchor.width - width : anchor.x;
    const left = Math.max(edge, Math.min(preferredLeft, size.width - width - edge));
    const below = anchor.y + anchor.height + space.xs;
    const above = anchor.y - space.xs;
    const roomBelow = size.height - below - edge;
    const roomAbove = above - edge;
    position = roomBelow >= 184 || roomBelow >= roomAbove
      ? { width, left, top: below, maxHeight: Math.max(0, roomBelow) }
      : { width, left, bottom: size.height - above, maxHeight: Math.max(0, roomAbove) };
  }

  return (
    <Dropdown.Provider value={{ activeId, show, close }}>
      <View ref={frame} collapsable={false} style={styles.frame} onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        if (size.width && size.width !== width) close();
        setSize({ width, height });
      }} onKeyDown={(event) => { if (activeId && event.nativeEvent.key === 'Escape') close(); }}>
        {children}
        {menu && position && (
          <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, styles.layer]}>
            <Pressable accessible={false} tabIndex={-1} style={StyleSheet.absoluteFill} onPress={() => close()} />
            <View ref={panel} tabIndex={-1} onAccessibilityEscape={() => close()} style={[styles.menu, position]}>
              <ScrollView keyboardShouldPersistTaps="handled" style={styles.menuScroll} contentContainerStyle={styles.menuContent}>
                {menu.content}
              </ScrollView>
            </View>
          </View>
        )}
      </View>
    </Dropdown.Provider>
  );
}

export function useDropdown() {
  const context = useContext(Dropdown);
  if (!context) throw new Error('Dropdown controls require a DropdownHost.');
  const { activeId, show, close } = context;
  const id = useId();
  const anchor = useRef<Anchor>(null);
  const setAnchor = useCallback((node: Anchor | null) => { anchor.current = node; }, []);
  const expanded = activeId === id;
  const dismiss = useCallback(() => close(id), [close, id]);
  useEffect(() => dismiss, [dismiss]);

  function toggle(content: ReactNode, options: Options = {}) {
    if (expanded) dismiss();
    else if (anchor.current) show(id, anchor.current, content, options);
  }

  return { setAnchor, expanded, close: dismiss, toggle };
}

export function DropdownOption({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole={selected === undefined ? 'button' : 'radio'} accessibilityLabel={label}
      aria-checked={selected} onPress={onPress} style={({ pressed }) => [styles.option, (pressed || selected) && styles.highlighted]}>
      <Text style={[styles.label, selected && styles.selected]}>{label}</Text>
      {selected && <Feather name="check" size={15} color={colors.accent} aria-hidden />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, backgroundColor: colors.canvas },
  layer: { zIndex: 20 },
  menu: { position: 'absolute', backgroundColor: colors.surface, borderRadius: radius.control, borderWidth: 1,
    borderColor: colors.line, elevation: 8, boxShadow: '0 5px 18px #17312b26' },
  menuScroll: { flexGrow: 0, flexShrink: 1 },
  menuContent: { padding: 4 },
  option: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44,
    paddingHorizontal: space.sm, gap: space.xs, borderRadius: radius.control - 4 },
  highlighted: { backgroundColor: colors.soft },
  label: { flexShrink: 1, color: colors.ink, fontSize: 13, fontWeight: '600' },
  selected: { color: colors.accent, fontWeight: '700' },
});
