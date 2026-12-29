import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { roleLabel } from '../../lib/format';
import { Card } from '../../components/ui';
import { colors, radius, spacing } from '../../theme';

interface HubItem {
  key: string;
  label: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  tint: string;
  bg: string;
  screen: string;
  visible: boolean;
}

export const MoreHubScreen: React.FC<{
  navigation: { navigate: (screen: string) => void };
}> = ({ navigation }) => {
  const { user, school, t, hasPermission, isModuleEnabled } = useAuth();
  const isPlatformOnly = user?.role === 'SUPER_ADMIN' && !school;

  const items: HubItem[] = [
    {
      key: 'exams',
      label: t('tabExams'),
      subtitle: 'Schedules & published exams',
      icon: 'ribbon-outline',
      tint: colors.primary,
      bg: colors.primarySoft,
      screen: 'Exams',
      visible: !isPlatformOnly && hasPermission('exams:read') && isModuleEnabled('Examination'),
    },
    {
      key: 'staff',
      label: `${t('staff')} & ${t('tabLeave')}`,
      subtitle: 'Directory & leave approvals',
      icon: 'briefcase-outline',
      tint: colors.info,
      bg: colors.infoBg,
      screen: 'StaffLeaves',
      visible: !isPlatformOnly && hasPermission('staff:read') && isModuleEnabled('Teacher'),
    },
    {
      key: 'library',
      label: t('library'),
      subtitle: 'Books, issues & returns',
      icon: 'library-outline',
      tint: colors.warning,
      bg: colors.warningBg,
      screen: 'Library',
      visible: !isPlatformOnly && hasPermission('library:read') && isModuleEnabled('Library'),
    },
    {
      key: 'transport',
      label: t('transport'),
      subtitle: 'Routes, stops & drivers',
      icon: 'bus-outline',
      tint: colors.success,
      bg: colors.successBg,
      screen: 'Transport',
      visible: !isPlatformOnly && hasPermission('transport:read') && isModuleEnabled('Transport'),
    },
    {
      key: 'hostel',
      label: `${t('hostel')} & Meals`,
      subtitle: 'Buildings, beds & mess menu',
      icon: 'bed-outline',
      tint: '#7C3AED',
      bg: '#EDE9FE',
      screen: 'Hostel',
      visible: !isPlatformOnly && hasPermission('hostel:read') && isModuleEnabled('Hostel'),
    },
    {
      key: 'notices',
      label: `${t('notices')} & ${t('events')}`,
      subtitle: 'Announcements & calendar',
      icon: 'megaphone-outline',
      tint: '#0284C7',
      bg: '#E0F2FE',
      screen: 'Notices',
      visible: !isPlatformOnly && isModuleEnabled('SMS'),
    },
    {
      key: 'profile',
      label: t('tabProfile'),
      subtitle: 'Language (EN/GU), Password & Logout',
      icon: 'settings-outline',
      tint: colors.textSecondary,
      bg: colors.surfaceAlt,
      screen: 'Profile',
      visible: true,
    },
  ];

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Card style={styles.userCard} onPress={() => navigation.navigate('Profile')}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {(user?.fullName || 'U').slice(0, 1).toUpperCase()}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.userName}>{user?.fullName}</Text>
          <Text style={styles.userRole}>
            {roleLabel(user?.role || '')}
            {school?.name ? ` · ${school.name}` : ''}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textLight} />
      </Card>

      <View style={styles.menuList}>
        {items
          .filter((i) => i.visible)
          .map((item) => (
            <TouchableOpacity
              key={item.key}
              activeOpacity={0.8}
              style={styles.menuRow}
              onPress={() => navigation.navigate(item.screen)}
            >
              <View style={[styles.iconBox, { backgroundColor: item.bg }]}>
                <Ionicons name={item.icon} size={20} color={item.tint} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.menuTitle}>{item.label}</Text>
                <Text style={styles.menuSub}>{item.subtitle}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textLight} />
            </TouchableOpacity>
          ))}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: 32 },
  userCard: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: spacing.lg },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 19, fontWeight: '800', color: '#FFFFFF' },
  userName: { fontSize: 16, fontWeight: '800', color: colors.text },
  userRole: { fontSize: 12.5, color: colors.textMuted, marginTop: 2 },
  menuList: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.bg,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  menuSub: { fontSize: 12, color: colors.textMuted, marginTop: 1 },
});
