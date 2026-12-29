import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { openPhoneCall } from '../../lib/format';
import type { StudentPortalResponse } from '../../types';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  InfoBanner,
  KpiTile,
  LoadingView,
  SectionTitle,
} from '../../components/ui';
import { colors, radius, spacing } from '../../theme';

interface StudentCtxVal {
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  data: StudentPortalResponse | null;
  refresh: (isPull?: boolean) => Promise<void>;
}

const StudentContext = createContext<StudentCtxVal | null>(null);

export const StudentProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<StudentPortalResponse | null>(null);

  const load = useCallback(async (isPull = false) => {
    if (isPull) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<StudentPortalResponse>('/api/v1/student/portal');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load student portal.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const val = useMemo(
    () => ({ loading, refreshing, error, data, refresh: load }),
    [loading, refreshing, error, data, load]
  );

  return <StudentContext.Provider value={val}>{children}</StudentContext.Provider>;
};

export function useStudentData(): StudentCtxVal {
  const ctx = useContext(StudentContext);
  if (!ctx) throw new Error('useStudentData must be used inside StudentProvider');
  return ctx;
}

export const StudentHomeScreen: React.FC = () => {
  const { t } = useAuth();
  const { loading, refreshing, error, data, refresh } = useStudentData();

  if (loading && !data) return <LoadingView label={t('loading')} />;

  if (!data?.student) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={{ flexGrow: 1 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void refresh(true)} colors={[colors.primary]} />
        }
      >
        {error ? <View style={{ padding: spacing.lg }}><ErrorBanner message={error} onRetry={() => void refresh()} /></View> : null}
        <EmptyState icon="school-outline" title="No student profile linked" subtitle={data?.message} />
      </ScrollView>
    );
  }

  const st = data.student;
  const pendingHw = data.assignments.filter((a) => !a.progress || a.progress.status === 'PENDING').length;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => void refresh(true)} colors={[colors.primary]} />
      }
    >
      {error ? <ErrorBanner message={error} onRetry={() => void refresh()} /> : null}
      {data.isPreview ? <InfoBanner message={t('previewMode')} /> : null}

      <Card style={styles.heroCard}>
        <View style={styles.heroTop}>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{st.fullName}</Text>
            <Text style={styles.sub}>
              {st.className} – {st.sectionName} · GR {st.grNo}
            </Text>
            <Text style={styles.meta}>{st.academicYear}</Text>
          </View>
          {st.rollNo ? (
            <Badge label={`Roll ${st.rollNo}`} bg={colors.primaryLight} fg={colors.primaryDark} />
          ) : null}
        </View>
        {st.classTeacher ? (
          <View style={styles.teacherRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.teacherLbl}>{t('classTeacher')}</Text>
              <Text style={styles.teacherName}>{st.classTeacher.fullName}</Text>
            </View>
            {st.classTeacher.phone ? (
              <Button
                title={t('call')}
                size="sm"
                variant="secondary"
                icon="call-outline"
                onPress={() => void openPhoneCall(st.classTeacher?.phone)}
              />
            ) : null}
          </View>
        ) : null}
      </Card>

      <View style={styles.kpiGrid}>
        <KpiTile
          label={t('attendance')}
          value={data.attendance.percentage != null ? `${data.attendance.percentage}%` : '—'}
          sublabel={`${data.attendance.presentDays}/${data.attendance.totalDays} days`}
          icon="checkmark-circle-outline"
          tint={
            data.attendance.percentage == null
              ? colors.textMuted
              : data.attendance.percentage >= 75
              ? colors.success
              : colors.danger
          }
          tintBg={
            data.attendance.percentage == null
              ? colors.surfaceAlt
              : data.attendance.percentage >= 75
              ? colors.successBg
              : colors.dangerBg
          }
        />
        <KpiTile
          label={t('homework')}
          value={pendingHw}
          sublabel={`${data.assignments.length} total`}
          icon="document-text-outline"
          tint={colors.info}
          tintBg={colors.infoBg}
        />
        <KpiTile
          label={t('tabExams')}
          value={data.exams.length}
          icon="ribbon-outline"
          tint={colors.primary}
          tintBg={colors.primarySoft}
        />
        <KpiTile
          label={t('library')}
          value={data.library.filter((b) => b.status !== 'RETURNED').length}
          sublabel="active books"
          icon="library-outline"
          tint={colors.warning}
          tintBg={colors.warningBg}
        />
      </View>

      <SectionTitle title={`${t('todayRoutine')} (${data.today})`} />
      {data.todayTimetable.length === 0 ? (
        <Card><Text style={styles.meta}>No periods scheduled for today.</Text></Card>
      ) : (
        <Card>
          {data.todayTimetable.map((slot) => (
            <View key={slot.id} style={styles.slotRow}>
              <View style={styles.periodBadge}>
                <Text style={styles.periodText}>P{slot.periodNo}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.slotTitle}>{slot.subject.name}</Text>
                <Text style={styles.meta}>
                  {slot.startTime}–{slot.endTime}
                  {slot.teacher?.fullName ? ` · ${slot.teacher.fullName}` : ''}
                </Text>
              </View>
            </View>
          ))}
        </Card>
      )}

      {data.transport ? (
        <>
          <SectionTitle title={t('transport')} />
          <Card>
            <Text style={styles.slotTitle}>{data.transport.route.name}</Text>
            <Text style={styles.meta}>
              Stop: {data.transport.stop?.name ?? '—'} · Pickup {data.transport.stop?.pickupTime ?? data.transport.route.morningTime}
            </Text>
            {data.transport.route.vehicle ? (
              <Text style={styles.meta}>
                {data.transport.route.vehicle.vehicleNo} · Driver {data.transport.route.vehicle.driverName}
              </Text>
            ) : null}
          </Card>
        </>
      ) : null}

      {data.hostel ? (
        <>
          <SectionTitle title={t('hostel')} />
          <Card>
            <Text style={styles.slotTitle}>
              {data.hostel.building.name} · Room {data.hostel.room.roomNo}
            </Text>
            <Text style={styles.meta}>Warden: {data.hostel.building.wardenName}</Text>
            {data.hostelMealsToday.length > 0 ? (
              <View style={styles.mealsWrap}>
                <Text style={styles.teacherLbl}>{t('mealsToday')}</Text>
                {data.hostelMealsToday.map((m) => (
                  <Text key={m.id} style={styles.mealLine}>
                    <Text style={{ fontWeight: '700' }}>{m.mealType}: </Text>
                    {m.menuText}
                  </Text>
                ))}
              </View>
            ) : null}
          </Card>
        </>
      ) : null}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: 32 },
  heroCard: { borderLeftWidth: 4, borderLeftColor: colors.primary, marginBottom: spacing.md },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  name: { fontSize: 20, fontWeight: '800', color: colors.text },
  sub: { fontSize: 13.5, color: colors.textSecondary, marginTop: 2 },
  meta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  teacherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.surfaceAlt,
  },
  teacherLbl: { fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' },
  teacherName: { fontSize: 14, fontWeight: '700', color: colors.text },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  slotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.bg,
  },
  periodBadge: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodText: { fontSize: 12, fontWeight: '800', color: colors.primaryDark },
  slotTitle: { fontSize: 14.5, fontWeight: '700', color: colors.text },
  mealsWrap: { marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.surfaceAlt },
  mealLine: { fontSize: 13, color: colors.textSecondary, marginTop: 4 },
});
