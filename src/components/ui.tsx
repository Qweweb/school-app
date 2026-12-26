import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, shadow, spacing } from '../theme';
import { statusColors } from '../lib/format';

export const ScreenContainer: React.FC<{
  children: React.ReactNode;
  style?: ViewStyle;
}> = ({ children, style }) => (
  <View style={[styles.screen, style]}>{children}</View>
);

export const Card: React.FC<{
  children: React.ReactNode;
  style?: ViewStyle;
  onPress?: () => void;
}> = ({ children, style, onPress }) => {
  if (onPress) {
    return (
      <TouchableOpacity activeOpacity={0.85} onPress={onPress} style={[styles.card, style]}>
        {children}
      </TouchableOpacity>
    );
  }
  return <View style={[styles.card, style]}>{children}</View>;
};

export const SectionTitle: React.FC<{
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, actionLabel, onAction }) => (
  <View style={styles.sectionTitleRow}>
    <Text style={styles.sectionTitle}>{title}</Text>
    {actionLabel && onAction ? (
      <TouchableOpacity onPress={onAction} hitSlop={8}>
        <Text style={styles.sectionAction}>{actionLabel}</Text>
      </TouchableOpacity>
    ) : null}
  </View>
);

export const KpiTile: React.FC<{
  label: string;
  value: string | number;
  icon: keyof typeof Ionicons.glyphMap;
  tint?: string;
  tintBg?: string;
  sublabel?: string;
}> = ({ label, value, icon, tint = colors.primary, tintBg = colors.primarySoft, sublabel }) => (
  <View style={styles.kpiTile}>
    <View style={[styles.kpiIconWrap, { backgroundColor: tintBg }]}>
      <Ionicons name={icon} size={18} color={tint} />
    </View>
    <Text style={styles.kpiValue} numberOfLines={1} adjustsFontSizeToFit>
      {String(value)}
    </Text>
    <Text style={styles.kpiLabel} numberOfLines={1}>
      {label}
    </Text>
    {sublabel ? (
      <Text style={styles.kpiSublabel} numberOfLines={1}>
        {sublabel}
      </Text>
    ) : null}
  </View>
);

export const Badge: React.FC<{
  label: string;
  status?: string;
  bg?: string;
  fg?: string;
}> = ({ label, status, bg, fg }) => {
  const auto = statusColors(status ?? label);
  return (
    <View style={[styles.badge, { backgroundColor: bg ?? auto.bg }]}>
      <Text style={[styles.badgeText, { color: fg ?? auto.fg }]} numberOfLines={1}>
        {label.replace(/_/g, ' ')}
      </Text>
    </View>
  );
};

export const Button: React.FC<{
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  size?: 'sm' | 'md';
}> = ({
  title,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  style,
  size = 'md',
}) => {
  const bg =
    variant === 'primary'
      ? colors.primary
      : variant === 'danger'
      ? colors.danger
      : variant === 'secondary'
      ? colors.surfaceAlt
      : 'transparent';
  const fg =
    variant === 'primary' || variant === 'danger'
      ? '#FFFFFF'
      : variant === 'ghost'
      ? colors.primary
      : colors.text;

  return (
    <TouchableOpacity
      activeOpacity={0.82}
      onPress={onPress}
      disabled={disabled || loading}
      style={[
        styles.button,
        size === 'sm' ? styles.buttonSm : styles.buttonMd,
        { backgroundColor: bg, opacity: disabled || loading ? 0.6 : 1 },
        variant === 'secondary' ? styles.buttonSecondaryBorder : null,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        <View style={styles.buttonInner}>
          {icon ? <Ionicons name={icon} size={size === 'sm' ? 15 : 18} color={fg} /> : null}
          <Text style={[styles.buttonText, size === 'sm' ? styles.buttonTextSm : null, { color: fg }]}>
            {title}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

export const TextField: React.FC<
  TextInputProps & {
    label?: string;
    rightIcon?: keyof typeof Ionicons.glyphMap;
    onRightPress?: () => void;
    containerStyle?: ViewStyle;
  }
> = ({ label, rightIcon, onRightPress, containerStyle, style, ...props }) => (
  <View style={containerStyle}>
    {label ? <Text style={styles.inputLabel}>{label}</Text> : null}
    <View style={styles.inputWrap}>
      <TextInput
        placeholderTextColor={colors.textLight}
        style={[styles.input, props.multiline ? styles.inputMultiline : null, style]}
        {...props}
      />
      {rightIcon ? (
        <TouchableOpacity onPress={onRightPress} hitSlop={10} style={styles.inputRightIcon}>
          <Ionicons name={rightIcon} size={20} color={colors.textMuted} />
        </TouchableOpacity>
      ) : null}
    </View>
  </View>
);

export const SearchBar: React.FC<{
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
}> = ({ value, onChangeText, placeholder = 'Search…' }) => (
  <View style={styles.searchWrap}>
    <Ionicons name="search" size={18} color={colors.textMuted} />
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={colors.textLight}
      style={styles.searchInput}
      returnKeyType="search"
      autoCapitalize="none"
    />
    {value ? (
      <TouchableOpacity onPress={() => onChangeText('')} hitSlop={8}>
        <Ionicons name="close-circle" size={18} color={colors.textLight} />
      </TouchableOpacity>
    ) : null}
  </View>
);

export function FilterChips<T extends string>({
  items,
  selected,
  onSelect,
}: {
  items: Array<{ key: T; label: string }>;
  selected: T;
  onSelect: (key: T) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chipsRow}
    >
      {items.map((item) => {
        const active = item.key === selected;
        return (
          <TouchableOpacity
            key={item.key}
            activeOpacity={0.8}
            onPress={() => onSelect(item.key)}
            style={[styles.chip, active ? styles.chipActive : null]}
          >
            <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>
              {item.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

export const LoadingView: React.FC<{ label?: string }> = ({ label = 'Loading…' }) => (
  <View style={styles.centered}>
    <ActivityIndicator size="large" color={colors.primary} />
    <Text style={styles.loadingText}>{label}</Text>
  </View>
);

export const EmptyState: React.FC<{
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ icon = 'folder-open-outline', title, subtitle, actionLabel, onAction }) => (
  <View style={styles.centered}>
    <View style={styles.emptyIconWrap}>
      <Ionicons name={icon} size={32} color={colors.textMuted} />
    </View>
    <Text style={styles.emptyTitle}>{title}</Text>
    {subtitle ? <Text style={styles.emptySubtitle}>{subtitle}</Text> : null}
    {actionLabel && onAction ? (
      <Button title={actionLabel} onPress={onAction} size="sm" style={{ marginTop: spacing.md }} />
    ) : null}
  </View>
);

export const ErrorBanner: React.FC<{ message: string; onRetry?: () => void }> = ({
  message,
  onRetry,
}) => (
  <View style={styles.errorBanner}>
    <Ionicons name="alert-circle" size={18} color={colors.danger} />
    <Text style={styles.errorText}>{message}</Text>
    {onRetry ? (
      <TouchableOpacity onPress={onRetry} hitSlop={8}>
        <Text style={styles.errorRetry}>Retry</Text>
      </TouchableOpacity>
    ) : null}
  </View>
);

export const InfoBanner: React.FC<{ message: string; icon?: keyof typeof Ionicons.glyphMap }> = ({
  message,
  icon = 'information-circle-outline',
}) => (
  <View style={styles.infoBanner}>
    <Ionicons name={icon} size={17} color={colors.primaryDark} />
    <Text style={styles.infoBannerText}>{message}</Text>
  </View>
);

export const ModalSheet: React.FC<{
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ visible, title, onClose, children }) => (
  <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
    <View style={styles.modalOverlay}>
      <Pressable style={styles.modalBackdrop} onPress={onClose} />
      <View style={styles.modalContent}>
        <View style={styles.modalHandle} />
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle} numberOfLines={1}>
            {title}
          </Text>
          <TouchableOpacity onPress={onClose} hitSlop={10}>
            <Ionicons name="close" size={24} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.modalBody}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      </View>
    </View>
  </Modal>
);

export const InfoRow: React.FC<{
  label: string;
  value: string | number | null | undefined;
  singleLine?: boolean;
}> = ({ label, value, singleLine = false }) => (
  <View style={styles.infoRow}>
    <Text style={styles.infoRowLabel}>{label}</Text>
    <Text
      style={[styles.infoRowValue, singleLine ? { fontSize: 12.5 } : null]}
      selectable
      numberOfLines={singleLine ? 1 : undefined}
      ellipsizeMode={singleLine ? 'middle' : undefined}
    >
      {value !== null && value !== undefined && String(value).trim() !== '' ? String(value) : '—'}
    </Text>
  </View>
);

export const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.card,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  sectionAction: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },
  kpiTile: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.card,
  },
  kpiIconWrap: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  kpiValue: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.text,
  },
  kpiLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
    marginTop: 2,
  },
  kpiSublabel: {
    fontSize: 11,
    color: colors.textLight,
    marginTop: 2,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  button: {
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonMd: {
    paddingVertical: 13,
    paddingHorizontal: spacing.lg,
  },
  buttonSm: {
    paddingVertical: 8,
    paddingHorizontal: spacing.md,
  },
  buttonSecondaryBorder: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  buttonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '700',
  },
  buttonTextSm: {
    fontSize: 13,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 6,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
  },
  input: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.text,
  },
  inputMultiline: {
    minHeight: 84,
    textAlignVertical: 'top',
  },
  inputRightIcon: {
    paddingHorizontal: 12,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: colors.text,
    paddingVertical: 2,
  },
  chipsRow: {
    gap: 8,
    paddingVertical: 4,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
  },
  loadingText: {
    marginTop: spacing.sm,
    fontSize: 14,
    color: colors.textMuted,
  },
  emptyIconWrap: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 13,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 4,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.dangerBg,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    color: colors.danger,
    fontWeight: '500',
  },
  errorRetry: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.danger,
    textDecorationLine: 'underline',
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryLight,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
  },
  infoBannerText: {
    flex: 1,
    fontSize: 12,
    color: colors.primaryDark,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
  modalBackdrop: {
    flex: 1,
  },
  modalContent: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    maxHeight: '88%',
    paddingBottom: spacing.xxl,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderStrong,
    alignSelf: 'center',
    marginTop: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
    marginRight: spacing.sm,
  },
  modalBody: {
    padding: spacing.lg,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceAlt,
    gap: 12,
  },
  infoRowLabel: {
    fontSize: 13,
    color: colors.textMuted,
    fontWeight: '500',
  },
  infoRowValue: {
    flex: 1,
    fontSize: 13,
    color: colors.text,
    fontWeight: '600',
    textAlign: 'right',
  },
});
