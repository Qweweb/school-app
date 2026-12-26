import React, { useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { useDialog } from '../../context/DialogContext';
import { apiRequest } from '../../lib/api';
import { roleLabel } from '../../lib/format';
import { Badge, Button, Card, ErrorBanner, InfoRow, ModalSheet, TextField } from '../../components/ui';
import { colors, radius, spacing } from '../../theme';

const APP_VERSION = '1.0.1';

export const ProfileScreen: React.FC = () => {
  const { user, school, academicYear, locale, serverUrl, t, changeLocale, signOut } = useAuth();
  const dialog = useDialog();
  const [pwOpen, setPwOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [revokeOtherSessions, setRevokeOtherSessions] = useState(true);
  const [savingPw, setSavingPw] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);

  const initials = (user?.fullName || 'U')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const handleChangePassword = async () => {
    setPwError(null);
    if (!currentPassword || newPassword.length < 8) {
      setPwError('Enter your current password and a new password (min 8 characters).');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('New password and confirmation do not match.');
      return;
    }
    setSavingPw(true);
    try {
      const res = await apiRequest<{ ok: boolean; message: string }>('/api/v1/auth/change-password', {
        method: 'POST',
        body: { currentPassword, newPassword, revokeOtherSessions },
      });
      setPwOpen(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      dialog.alert({
        title: 'Password Updated',
        message: res.message || 'Password updated successfully.',
        tone: 'success',
        icon: 'checkmark-circle',
      });
    } catch (err) {
      setPwError(err instanceof Error ? err.message : t('errorGeneric'));
    } finally {
      setSavingPw(false);
    }
  };

  const confirmLogout = () => {
    dialog.confirm({
      title: t('logout'),
      message: t('logoutConfirm'),
      confirmLabel: t('logout'),
      cancelLabel: t('cancel'),
      tone: 'danger',
      icon: 'log-out-outline',
      onConfirm: () => signOut(),
    });
  };

  const displayServer = serverUrl.replace(/^https?:\/\//i, '').replace(/\/+$/, '');

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Card style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        <Text style={styles.name}>{user?.fullName}</Text>
        <Text style={styles.email}>{user?.email}</Text>
        <View style={styles.badgeWrap}>
          <Badge label={roleLabel(user?.role || '')} bg={colors.primaryLight} fg={colors.primaryDark} />
        </View>
      </Card>

      <Card style={styles.card}>
        <Text style={styles.cardHeading}>{t('language')}</Text>
        <View style={styles.langSwitchRow}>
          <TouchableOpacity
            onPress={() => void changeLocale('en')}
            style={[styles.langBtn, locale === 'en' ? styles.langBtnActive : null]}
            activeOpacity={0.8}
          >
            <Text style={[styles.langBtnText, locale === 'en' ? styles.langBtnTextActive : null]}>
              {t('english')}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => void changeLocale('gu')}
            style={[styles.langBtn, locale === 'gu' ? styles.langBtnActive : null]}
            activeOpacity={0.8}
          >
            <Text style={[styles.langBtnText, locale === 'gu' ? styles.langBtnTextActive : null]}>
              {t('gujarati')}
            </Text>
          </TouchableOpacity>
        </View>
      </Card>

      <Card style={styles.card}>
        <InfoRow label="School" value={school?.name ?? 'SmartSchool Platform'} />
        <InfoRow label="Board" value={school?.board} />
        <InfoRow label="Academic Year" value={academicYear?.name} />
        <InfoRow label={t('connectedServer')} value={displayServer} singleLine />
        <InfoRow label={t('appVersion')} value={`v${APP_VERSION}`} />
      </Card>

      <TouchableOpacity
        style={styles.actionRow}
        activeOpacity={0.8}
        onPress={() => {
          setPwError(null);
          setPwOpen(true);
        }}
      >
        <View style={[styles.actionIcon, { backgroundColor: colors.primarySoft }]}>
          <Ionicons name="lock-closed-outline" size={18} color={colors.primary} />
        </View>
        <Text style={styles.actionLabel}>{t('changePassword')}</Text>
        <Ionicons name="chevron-forward" size={18} color={colors.textLight} />
      </TouchableOpacity>

      <Button
        title={t('logout')}
        variant="danger"
        icon="log-out-outline"
        onPress={confirmLogout}
        style={{ marginTop: spacing.lg }}
      />

      <ModalSheet
        visible={pwOpen}
        title={t('changePassword')}
        onClose={() => setPwOpen(false)}
      >
        {pwError ? <ErrorBanner message={pwError} /> : null}
        <TextField
          label={t('currentPassword')}
          value={currentPassword}
          onChangeText={setCurrentPassword}
          secureTextEntry
          autoCapitalize="none"
        />
        <TextField
          label={t('newPassword')}
          value={newPassword}
          onChangeText={setNewPassword}
          secureTextEntry
          autoCapitalize="none"
          containerStyle={{ marginTop: spacing.md }}
        />
        <TextField
          label={t('confirmPassword')}
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry
          autoCapitalize="none"
          containerStyle={{ marginTop: spacing.md }}
        />
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>{t('revokeOthers')}</Text>
          <Switch
            value={revokeOtherSessions}
            onValueChange={setRevokeOtherSessions}
            trackColor={{ true: colors.primaryLight, false: colors.borderStrong }}
            thumbColor={revokeOtherSessions ? colors.primary : '#FFFFFF'}
          />
        </View>
        <Button
          title={t('save')}
          onPress={() => void handleChangePassword()}
          loading={savingPw}
          style={{ marginTop: spacing.lg }}
        />
      </ModalSheet>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: 36 },
  profileCard: { alignItems: 'center', paddingVertical: spacing.xl },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  avatarText: { fontSize: 24, fontWeight: '800', color: '#FFFFFF' },
  name: { fontSize: 20, fontWeight: '800', color: colors.text },
  email: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  badgeWrap: { marginTop: spacing.sm },
  card: { marginTop: spacing.md },
  cardHeading: { fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: spacing.sm },
  langSwitchRow: { flexDirection: 'row', gap: 10 },
  langBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    backgroundColor: colors.bg,
  },
  langBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  langBtnText: { fontSize: 14, fontWeight: '700', color: colors.textSecondary },
  langBtnTextActive: { color: '#FFFFFF' },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: spacing.md,
  },
  actionIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.text },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  switchLabel: { fontSize: 14, fontWeight: '600', color: colors.textSecondary },
});
