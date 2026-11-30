import Feather from '@expo/vector-icons/Feather';
import { Button, ButtonSkeleton, Copy, Message, SkeletonBlock, SkeletonLine, colors, radius, space } from '@dorm/ui';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ContactIconButton, SocialLinks, type availableSocials } from '../social-links';

export type ContactLayout = 'split' | 'icons' | 'rows';
type ContactAction = 'call' | 'email' | 'social' | 'facebook';
type ContactCardProps = {
  name?: string; phone?: string; email?: string; socials: ReturnType<typeof availableSocials>;
  onOpen: (url: string, action: ContactAction) => void; layout: ContactLayout; error?: string;
};

export function ContactCard({ name, phone, email, socials, onOpen, layout, error }: ContactCardProps) {
  const methods = [
    ...(phone ? [{ icon: 'phone' as const, label: 'Call landlord', value: phone,
      onPress: () => onOpen('tel:' + phone.replace(/[^+\d]/g, ''), 'call') }] : []),
    ...(email ? [{ icon: 'mail' as const, label: 'Email landlord', value: email,
      onPress: () => onOpen('mailto:' + encodeURIComponent(email), 'email') }] : []),
  ];
  const contactName = name ? <Text style={styles.name}>{name}</Text> : null;
  const socialLinks = <SocialLinks items={socials} fillRow={layout === 'icons'}
    onOpen={(url, field) => onOpen(url, field === 'facebook_url' ? 'facebook' : 'social')} />;
  const hasMethods = methods.length > 0;

  return (
    <View style={styles.panel} testID={'listing-contact-' + layout}>
      {layout === 'split' && (
        <>
          <View style={styles.split}>
            {(name || hasMethods) ? (
              <View style={styles.details}>
                {contactName}
                {methods.map(({ value, icon }) => <Copy key={icon}>{value}</Copy>)}
              </View>
            ) : null}
            {socialLinks}
          </View>
          {hasMethods && (
            <View style={styles.actions}>
              {methods.map(({ label, onPress }, index) => (
                <Button key={label} stretch label={label} tone={index === 0 ? 'primary' : 'secondary'} onPress={onPress} />
              ))}
            </View>
          )}
        </>
      )}
      {layout === 'icons' && (
        <>
          {contactName}
          {hasMethods && (
            <View style={styles.inlineValues}>
              {methods.map(({ icon, value }) => <Copy key={icon}>{value}</Copy>)}
            </View>
          )}
          {(hasMethods || socials.length > 0) && (
            <View style={styles.iconBar}>
              {methods.map(({ icon, label, onPress }, index) => (
                <ContactIconButton key={icon} icon={icon} label={label} primary={index === 0} onPress={onPress} stretch />
              ))}
              {socialLinks}
            </View>
          )}
        </>
      )}
      {layout === 'rows' && (
        <>
          {(name || socials.length > 0) ? <View style={styles.split}>{contactName}{socialLinks}</View> : null}
          {hasMethods && (
            <View style={styles.methodRows}>
              {methods.map(({ icon, label, value, onPress }) => (
                <Pressable key={icon} accessibilityRole="button" accessibilityLabel={label + ', ' + value}
                  onPress={onPress} style={({ pressed }) => [styles.methodRow, pressed && styles.pressed]}>
                  <Feather name={icon} size={17} color={colors.accent} aria-hidden />
                  <Text style={styles.methodValue}>{value}</Text>
                  <Feather name="chevron-right" size={16} color={colors.accent} aria-hidden />
                </Pressable>
              ))}
            </View>
          )}
        </>
      )}
      {!hasMethods && socials.length === 0 && <Copy>Contact details are unavailable for this listing.</Copy>}
      {error ? <Message title={error} kind="error" /> : null}
    </View>
  );
}

export function ContactCardSkeleton() {
  return (
    <View style={styles.panel}>
      <View style={styles.split}>
        <View style={styles.details}>
          <SkeletonLine width="65%" lineHeight={20} />
          <SkeletonLine width="76%" />
          <SkeletonLine width="85%" />
        </View>
        <View style={styles.iconBar}>
          {[0, 1, 2].map((index) => <SkeletonBlock key={index} width={44} height={44} cornerRadius={radius.control} />)}
        </View>
      </View>
      <View style={styles.actions}>
        <ButtonSkeleton stretch />
        <ButtonSkeleton stretch />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: colors.surface, borderRadius: radius.panel, borderColor: colors.line,
    borderWidth: 1, padding: space.sm, gap: space.xs },
  split: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.xs },
  details: { flexGrow: 1, flexShrink: 1, flexBasis: 132, minWidth: 0, gap: 2 },
  name: { color: colors.ink, fontSize: 16, lineHeight: 20, fontWeight: '800', flexShrink: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  inlineValues: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.sm, rowGap: 2 },
  iconBar: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  methodRows: { gap: space.xs },
  methodRow: { flexDirection: 'row', alignItems: 'center', minHeight: 44, borderRadius: radius.control, borderWidth: 1,
    borderColor: colors.line, backgroundColor: colors.canvas, paddingHorizontal: space.sm, paddingVertical: space.xs, gap: space.xs },
  methodValue: { color: colors.ink, fontSize: 13, fontWeight: '600', flex: 1 },
  pressed: { opacity: 0.7 },
});
