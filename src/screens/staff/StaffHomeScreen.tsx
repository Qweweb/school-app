import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { formatDate, formatINR, roleLabel } from '../../lib/format';
import type {
  NoticeRecord,
  SchoolDashboardResponse,
  SuperAdminOverviewResponse,
} from '../../types';
import {
  Badge,
  Card,
  ErrorBanner,
  KpiTile,
  LoadingView,
  SectionTitle,
} from '../../components/ui';
import { colors, radius, spacing } from '../../theme';

export const StaffHomeScreen: React.FC<{
  navigation?: { navigate: (screen: string) => void };
}> = ({ navigation }) => {
  const { user, school, t, hasPermission, isModuleEnabled } = useAuth();
  const isSuper = user?.role === 'SUPER_ADMIN' && !school;

  const [saas, setSaas] = useState<SuperAdminOverviewResponse | null>(null);
  const [dash, setDash] = useState<SchoolDashboardResponse | null>(null);
  const [notices, setNotices] = useState<NoticeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isPull = false) => {
    if (isPull) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      if (isSuper) {
        const res = await apiRequest<SuperAdminOverviewResponse>('/api/v1/super-admin/overview');
        setSaas(res);
      } else {
        const [dRes, nRes] = await Promise.allSettled([
          apiRequest<SchoolDashboardResponse>('/api/v1/school/dashboard'),
          apiRequest<{ data: NoticeRecord[] }>('/api/v1/comms/notices'),
        ]);
        if (dRes.status === 'fulfilled') {
          setDash(dRes.value);
        } else {
          throw dRes.reason;
        }
        if (nRes.status === 'fulfilled') {
          setNotices((nRes.value.data ?? []).slice(0, 3));
        } else {
          setError(
            nRes.reason instanceof Error
              ? `Notices unavailable: ${nRes.reason.message}`
              : 'Unable to load notices.'
          );
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('errorGeneric'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isSuper, t]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !saas && !dash) return <LoadingView label={t('loading')} />;

  if (isSuper && saas) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} colors={[colors.primary]} />
        }
      >
        {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}
        <Card style={styles.heroCard}>
          <Text style={styles.heroEyebrow}>PLATFORM CONTROL</Text>
          <Text style={styles.heroTitle}>{t('saasOverview')}</Text>
          <Text style={styles.heroSub}>
            {user?.fullName} · {roleLabel(user?.role || '')}
          </Text>
        </Card>

        <View style={styles.kpiGrid}>
          <KpiTile
            label={t('totalSchools')}
            value={saas.kpis.totalSchools}
            sublabel={`${saas.kpis.activeSchools} active · ${saas.kpis.trialSchools} trial`}
            icon="business-outline"
          />
          <KpiTile
            label={t('mrr')}
            value={formatINR(saas.kpis.mrrInr)}
            icon="trending-up-outline"
            tint={colors.success}
            tintBg={colors.successBg}
          />
          <KpiTile
            label={t('collected')}
            value={formatINR(saas.kpis.totalCollectedInr)}
            icon="cash-outline"
            tint={colors.info}
            tintBg={colors.infoBg}
          />
          <KpiTile
            label={t('activeUsers')}
            value={saas.kpis.totalUsers}
            icon="people-outline"
            tint={colors.warning}
            tintBg={colors.warningBg}
          />
        </View>

        <SectionTitle title={t('planBreakdown')} />
        <Card>
          {saas.planBreakdown.map((p) => (
            <View key={p.name} style={styles.listRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{p.name}</Text>
                <Text style={styles.muted}>{formatINR(p.priceMonthlyInr)}/mo</Text>
              </View>
              <Badge label={`${p.schools} schools`} bg={colors.primarySoft} fg={colors.primaryDark} />
            </View>
          ))}
        </Card>

        <SectionTitle title={t('recentSchools')} />
        {saas.recentSchools.map((s) => (
          <Card key={s.id} style={styles.itemCard}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{s.name}</Text>
                <Text style={styles.muted}>
                  {s.board} · {s.city || 'India'} · {s.plan.name}
                </Text>
              </View>
              <Badge label={s.status} status={s.status} />
            </View>
          </Card>
        ))}

        {saas.recentLogs.length > 0 ? (
          <>
            <SectionTitle title={t('recentActivity')} />
            <Card>
              {saas.recentLogs.slice(0, 5).map((log) => (
                <View key={log.id} style={styles.listRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.logAction}>{log.action.replace(/_/g, ' ')}</Text>
                    <Text style={styles.muted}>
                      {log.actorUser?.fullName ?? 'System'}
                      {log.school?.name ? ` · ${log.school.name}` : ''}
                    </Text>
                  </View>
                  <Text style={styles.muted}>{formatDate(log.createdAt)}</Text>
                </View>
              ))}
            </Card>
          </>
        ) : null}
      </ScrollView>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} colors={[colors.primary]} />
      }
    >
      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      <Card style={styles.heroCard}>
        <Text style={styles.heroEyebrow}>
          {dash?.school?.board ?? school?.board ?? 'SMARTSCHOOL'} · {dash?.currentYear?.name ?? ''}
        </Text>
        <Text style={styles.heroTitle}>{dash?.school?.name ?? school?.name ?? t('appName')}</Text>
        <Text style={styles.heroSub}>
          {t('welcomeBack')}, {user?.fullName} ({roleLabel(user?.role || '')})
        </Text>
      </Card>

      {dash ? (
        <>
          <View style={styles.kpiGrid}>
            <KpiTile
              label={t('students')}
              value={dash.kpis.studentCount}
              icon="people-outline"
            />
            <KpiTile
              label={t('staff')}
              value={dash.kpis.staffCount}
              icon="briefcase-outline"
              tint={colors.info}
              tintBg={colors.infoBg}
            />
            <KpiTile
              label={t('todayAttendance')}
              value={dash.kpis.todayAttendancePct !== null ? `${dash.kpis.todayAttendancePct}%` : '—'}
              icon="checkmark-done-outline"
              tint={colors.success}
              tintBg={colors.successBg}
            />
            <KpiTile
              label={t('enabledModules')}
              value={`${dash.kpis.enabledModules}/${dash.kpis.totalModules}`}
              sublabel={`${dash.kpis.liveAdapters} live`}
              icon="grid-outline"
              tint={colors.warning}
              tintBg={colors.warningBg}
            />
          </View>

          {navigation && user?.role !== 'LIBRARIAN' ? (
            <>
              <SectionTitle title={t('quickActions')} />
              <View style={styles.quickRow}>
                {user?.role === 'ACCOUNTANT' ? (
                  <>
                    {hasPermission('fees:read') && isModuleEnabled('Finance') ? (
                      <TouchableOpacity
                        style={styles.quickBtn}
                        activeOpacity={0.8}
                        onPress={() => navigation.navigate('Fees')}
                      >
                        <View style={styles.quickIconWrap}>
                          <Ionicons name="wallet-outline" size={20} color={colors.primary} />
                        </View>
                        <Text style={styles.quickLabel}>{t('tabFees')}</Text>
                      </TouchableOpacity>
                    ) : null}
                    {hasPermission('staff:read') && isModuleEnabled('Teacher') ? (
                      <TouchableOpacity
                        style={styles.quickBtn}
                        activeOpacity={0.8}
                        onPress={() => navigation.navigate('StaffLeaves')}
                      >
                        <View style={styles.quickIconWrap}>
                          <Ionicons name="briefcase-outline" size={20} color={colors.primary} />
                        </View>
                        <Text style={styles.quickLabel}>{t('staff')}</Text>
                      </TouchableOpacity>
                    ) : null}
                    {hasPermission('transport:read') && isModuleEnabled('Transport') ? (
                      <TouchableOpacity
                        style={styles.quickBtn}
                        activeOpacity={0.8}
                        onPress={() => navigation.navigate('Transport')}
                      >
                        <View style={styles.quickIconWrap}>
                          <Ionicons name="bus-outline" size={20} color={colors.primary} />
                        </View>
                        <Text style={styles.quickLabel}>{t('transport')}</Text>
                      </TouchableOpacity>
                    ) : null}
                  </>
                ) : (
                  <>
                    {hasPermission('attendance:read') ? (
                      <TouchableOpacity
                        style={styles.quickBtn}
                        activeOpacity={0.8}
                        onPress={() => navigation.navigate('Attend')}
                      >
                        <View style={styles.quickIconWrap}>
                          <Ionicons name="checkmark-circle-outline" size={20} color={colors.primary} />
                        </View>
                        <Text style={styles.quickLabel}>{t('markAttendance')}</Text>
                      </TouchableOpacity>
                    ) : null}
                    {hasPermission('fees:read') && isModuleEnabled('Finance') ? (
                      <TouchableOpacity
                        style={styles.quickBtn}
                        activeOpacity={0.8}
                        onPress={() => navigation.navigate('Fees')}
                      >
                        <View style={styles.quickIconWrap}>
                          <Ionicons name="wallet-outline" size={20} color={colors.primary} />
                        </View>
                        <Text style={styles.quickLabel}>{t('tabFees')}</Text>
                      </TouchableOpacity>
                    ) : user?.role === 'TEACHER' &&
                      hasPermission('exams:read') &&
                      isModuleEnabled('Examination') ? (
                      <TouchableOpacity
                        style={styles.quickBtn}
                        activeOpacity={0.8}
                        onPress={() => navigation.navigate('Exams')}
                      >
                        <View style={styles.quickIconWrap}>
                          <Ionicons name="ribbon-outline" size={20} color={colors.primary} />
                        </View>
                        <Text style={styles.quickLabel}>{t('tabExams')}</Text>
                      </TouchableOpacity>
                    ) : hasPermission('transport:read') && isModuleEnabled('Transport') ? (
                      <TouchableOpacity
                        style={styles.quickBtn}
                        activeOpacity={0.8}
                        onPress={() => navigation.navigate('Transport')}
                      >
                        <View style={styles.quickIconWrap}>
                          <Ionicons name="bus-outline" size={20} color={colors.primary} />
                        </View>
                        <Text style={styles.quickLabel}>{t('transport')}</Text>
                      </TouchableOpacity>
                    ) : null}
                    {hasPermission('students:read') ? (
                      <TouchableOpacity
                        style={styles.quickBtn}
                        activeOpacity={0.8}
                        onPress={() => navigation.navigate('Students')}
                      >
                        <View style={styles.quickIconWrap}>
                          <Ionicons name="search-outline" size={20} color={colors.primary} />
                        </View>
                        <Text style={styles.quickLabel}>{t('tabStudents')}</Text>
                      </TouchableOpacity>
                    ) : null}
                  </>
                )}
              </View>
            </>
          ) : null}

          {notices.length > 0 ? (
            <>
              <SectionTitle title={t('notices')} />
              {notices.map((n) => (
                <Card key={n.id} style={styles.itemCard}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.rowTitle} numberOfLines={1}>{n.title}</Text>
                    <Text style={styles.muted}>{formatDate(n.publishedAt)}</Text>
                  </View>
                  <Text style={styles.noticeBody} numberOfLines={2}>{n.body}</Text>
                </Card>
              ))}
            </>
          ) : null}

          {dash.adapters.length > 0 ? (
            <>
              <SectionTitle title={t('liveAdapters')} />
              <Card>
                <View style={styles.adaptersRow}>
                  {dash.adapters.map((a) => (
                    <View key={a.provider} style={styles.adapterPill}>
                      <Text style={styles.adapterName}>{a.provider}</Text>
                      <Badge label={a.mode} status={a.mode === 'LIVE' ? 'LIVE' : 'DRAFT'} />
                    </View>
                  ))}
                </View>
              </Card>
            </>
          ) : null}

          {dash.recentAudits.length > 0 ? (
            <>
              <SectionTitle title={t('recentActivity')} />
              <Card>
                {dash.recentAudits.slice(0, 5).map((a) => (
                  <View key={a.id} style={styles.listRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.logAction}>{a.action.replace(/_/g, ' ')}</Text>
                      <Text style={styles.muted}>{a.actorUser?.fullName ?? 'System'}</Text>
                    </View>
                    <Text style={styles.muted}>{formatDate(a.createdAt)}</Text>
                  </View>
                ))}
              </Card>
            </>
          ) : null}
        </>
      ) : null}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: 32 },
  heroCard: {
    backgroundColor: colors.primary,
    borderColor: colors.primaryDark,
    marginBottom: spacing.md,
  },
  heroEyebrow: { fontSize: 11, fontWeight: '700', color: colors.primaryLight, letterSpacing: 0.7 },
  heroTitle: { fontSize: 21, fontWeight: '800', color: '#FFFFFF', marginTop: 4 },
  heroSub: { fontSize: 13, color: '#CCFBF1', marginTop: 4 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  quickRow: { flexDirection: 'row', gap: spacing.sm },
  quickBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  quickIconWrap: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: { fontSize: 12.5, fontWeight: '700', color: colors.text, textAlign: 'center' },
  itemCard: { marginBottom: spacing.sm },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  listRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.bg,
    gap: 8,
  },
  rowTitle: { flex: 1, fontSize: 14.5, fontWeight: '700', color: colors.text },
  logAction: { fontSize: 13, fontWeight: '700', color: colors.text },
  noticeBody: { fontSize: 13, color: colors.textSecondary, marginTop: 4, lineHeight: 19 },
  muted: { fontSize: 12, color: colors.textMuted },
  adaptersRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  adapterPill: {
    width: '47%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  adapterName: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
});
