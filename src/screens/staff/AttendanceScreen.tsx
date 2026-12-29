import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { useDialog } from '../../context/DialogContext';
import { apiRequest } from '../../lib/api';
import { formatDate, shiftISODate, todayISO } from '../../lib/format';
import type {
  AttendanceRosterItem,
  AttendanceStatus,
  SchoolClassItem,
  StudentLeaveRecord,
} from '../../types';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  FilterChips,
  LoadingView,
} from '../../components/ui';
import { colors, radius, spacing } from '../../theme';

type Tab = 'MARK' | 'LEAVES';

const STATUS_BUTTONS: Array<{ key: AttendanceStatus; short: string; activeBg: string }> = [
  { key: 'PRESENT', short: 'P', activeBg: colors.success },
  { key: 'ABSENT', short: 'A', activeBg: colors.danger },
  { key: 'LATE', short: 'L', activeBg: colors.warning },
];

export const AttendanceScreen: React.FC = () => {
  const { t, canMarkAttendance } = useAuth();
  const dialog = useDialog();
  const [tab, setTab] = useState<Tab>('MARK');

  // Classes & selection
  const [classes, setClasses] = useState<SchoolClassItem[]>([]);
  const [classId, setClassId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [dateStr, setDateStr] = useState(todayISO());
  const [roster, setRoster] = useState<AttendanceRosterItem[]>([]);
  const [notifyAbsent, setNotifyAbsent] = useState(false);

  // Student leaves
  const [leaves, setLeaves] = useState<StudentLeaveRecord[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiRequest<{ data: SchoolClassItem[] }>('/api/v1/academic/classes');
        const list = res.data ?? [];
        setClasses(list);
        if (list[0]) {
          setClassId(list[0].id);
          setSectionId(list[0].sections[0]?.id ?? '');
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : t('errorGeneric'));
      } finally {
        setLoading(false);
      }
    })();
  }, [t]);

  const activeClass = classes.find((c) => c.id === classId) ?? null;

  const loadRoster = useCallback(
    async (isPull = false) => {
      if (!sectionId) return;
      if (isPull) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await apiRequest<{ date: string; roster: AttendanceRosterItem[] }>(
          `/api/v1/attendance/students?sectionId=${encodeURIComponent(sectionId)}&date=${encodeURIComponent(dateStr)}`
        );
        setRoster(res.roster ?? []);
      } catch (err) {
        setError(err instanceof Error ? err.message : t('errorGeneric'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [sectionId, dateStr, t]
  );

  const loadLeaves = useCallback(
    async (isPull = false) => {
      if (isPull) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await apiRequest<{ data: StudentLeaveRecord[] }>(
          '/api/v1/attendance/student-leaves'
        );
        setLeaves(res.data ?? []);
      } catch (err) {
        setError(err instanceof Error ? err.message : t('errorGeneric'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [t]
  );

  useEffect(() => {
    if (tab === 'MARK' && sectionId) {
      void loadRoster();
    } else if (tab === 'LEAVES') {
      void loadLeaves();
    }
  }, [tab, sectionId, dateStr, loadRoster, loadLeaves]);

  const setStatus = (studentId: string, status: AttendanceStatus) => {
    setRoster((prev) =>
      prev.map((row) => (row.id === studentId ? { ...row, status } : row))
    );
  };

  const markAllPresent = () => {
    setRoster((prev) => prev.map((r) => ({ ...r, status: 'PRESENT' })));
  };

  const handleSave = async () => {
    if (!sectionId || roster.length === 0) return;
    setSaving(true);
    setError(null);
    try {
      const res = await apiRequest<{
        ok: boolean;
        saved: number;
        absentCount: number;
        alertsSent: number;
        alertsQueued?: number;
        alertsDeduplicated?: number;
      }>('/api/v1/attendance/students', {
        method: 'POST',
        body: {
          sectionId,
          date: dateStr,
          notifyAbsent,
          records: roster.map((r) => ({
            studentId: r.id,
            status: r.status,
            remarks: r.remarks || undefined,
          })),
        },
      });
      const alertParts: string[] = [];
      if (res.alertsSent > 0) alertParts.push(`sent: ${res.alertsSent}`);
      if ((res.alertsQueued ?? 0) > 0) alertParts.push(`queued: ${res.alertsQueued}`);
      if ((res.alertsDeduplicated ?? 0) > 0) {
        alertParts.push(`deduplicated: ${res.alertsDeduplicated}`);
      }
      dialog.alert({
        title: t('attendanceSaved'),
        message: `Saved ${res.saved} students (${res.absentCount} absent)${
          alertParts.length > 0 ? `. WhatsApp alerts ${alertParts.join(', ')}` : ''
        }.`,
        tone: 'success',
      });
      await loadRoster(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('errorGeneric'));
    } finally {
      setSaving(false);
    }
  };

  const reviewLeave = async (id: string, action: 'APPROVE' | 'REJECT') => {
    try {
      await apiRequest('/api/v1/attendance/student-leaves', {
        method: 'PATCH',
        body: { id, action },
      });
      await loadLeaves(true);
    } catch (err) {
      dialog.alert({
        title: 'Error',
        message: err instanceof Error ? err.message : t('errorGeneric'),
        tone: 'danger',
      });
    }
  };

  const absentCount = roster.filter((r) => r.status === 'ABSENT').length;
  const presentCount = roster.filter((r) => r.status === 'PRESENT' || r.status === 'LATE').length;

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <FilterChips<Tab>
          selected={tab}
          onSelect={setTab}
          items={[
            { key: 'MARK', label: t('markAttendance') },
            {
              key: 'LEAVES',
              label: `${t('studentLeaves')} (${leaves.filter((l) => l.status === 'PENDING').length})`,
            },
          ]}
        />
      </View>

      {tab === 'MARK' ? (
        <>
          <View style={styles.selectors}>
            {classes.length > 0 ? (
              <FilterChips<string>
                selected={classId}
                onSelect={(cid) => {
                  setClassId(cid);
                  const cls = classes.find((c) => c.id === cid);
                  setSectionId(cls?.sections[0]?.id ?? '');
                }}
                items={classes.map((c) => ({ key: c.id, label: c.name }))}
              />
            ) : null}

            {activeClass && activeClass.sections.length > 0 ? (
              <FilterChips<string>
                selected={sectionId}
                onSelect={setSectionId}
                items={activeClass.sections.map((s) => ({
                  key: s.id,
                  label: `Sec ${s.name}`,
                }))}
              />
            ) : null}

            <View style={styles.dateBar}>
              <TouchableOpacity
                onPress={() => setDateStr((d) => shiftISODate(d, -1))}
                style={styles.dateBtn}
              >
                <Ionicons name="chevron-back" size={18} color={colors.text} />
              </TouchableOpacity>
              <Text style={styles.dateText}>{formatDate(dateStr)}</Text>
              <TouchableOpacity
                onPress={() => setDateStr((d) => shiftISODate(d, 1))}
                style={styles.dateBtn}
              >
                <Ionicons name="chevron-forward" size={18} color={colors.text} />
              </TouchableOpacity>
            </View>
          </View>

          {loading ? (
            <LoadingView label={t('loading')} />
          ) : (
            <ScrollView
              contentContainerStyle={styles.content}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() => void loadRoster(true)}
                  colors={[colors.primary]}
                />
              }
            >
              {error ? <ErrorBanner message={error} onRetry={() => void loadRoster()} /> : null}

              {roster.length === 0 ? (
                <EmptyState icon="people-outline" title="No students in this section" />
              ) : (
                <>
                  <View style={styles.summaryStrip}>
                    <Text style={styles.stripText}>
                      Present: <Text style={{ color: colors.success, fontWeight: '800' }}>{presentCount}</Text>
                      {'  '}Absent: <Text style={{ color: colors.danger, fontWeight: '800' }}>{absentCount}</Text>
                    </Text>
                    {canMarkAttendance ? (
                      <TouchableOpacity onPress={markAllPresent}>
                        <Text style={styles.markAllLink}>{t('markAllPresent')}</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>

                  {roster.map((st) => (
                    <Card key={st.id} style={styles.rosterCard}>
                      <View style={styles.rosterRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.stName}>{st.fullName}</Text>
                          <Text style={styles.stMeta}>
                            {st.rollNo ? `Roll ${st.rollNo} · ` : ''}GR {st.grNo}
                          </Text>
                        </View>
                        <View style={styles.statusBtns}>
                          {STATUS_BUTTONS.map((btn) => {
                            const active = st.status === btn.key;
                            return (
                              <TouchableOpacity
                                key={btn.key}
                                disabled={!canMarkAttendance}
                                activeOpacity={0.8}
                                onPress={() => setStatus(st.id, btn.key)}
                                style={[
                                  styles.stPill,
                                  active ? { backgroundColor: btn.activeBg, borderColor: btn.activeBg } : null,
                                ]}
                              >
                                <Text
                                  style={[styles.stPillText, active ? { color: '#FFFFFF' } : null]}
                                >
                                  {btn.short}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      </View>
                    </Card>
                  ))}

                  {canMarkAttendance ? (
                    <Card style={styles.saveBox}>
                      <View style={styles.switchRow}>
                        <Text style={styles.switchLabel}>{t('notifyAbsentWA')}</Text>
                        <Switch
                          value={notifyAbsent}
                          onValueChange={setNotifyAbsent}
                          trackColor={{ true: colors.primaryLight, false: colors.borderStrong }}
                          thumbColor={notifyAbsent ? colors.primary : '#FFFFFF'}
                        />
                      </View>
                      <Button
                        title={t('saveAttendance')}
                        onPress={() => void handleSave()}
                        loading={saving}
                        icon="checkmark-done-outline"
                        style={{ marginTop: spacing.sm }}
                      />
                    </Card>
                  ) : null}
                </>
              )}
            </ScrollView>
          )}
        </>
      ) : loading && leaves.length === 0 ? (
        <LoadingView label={t('loading')} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void loadLeaves(true)}
              colors={[colors.primary]}
            />
          }
        >
          {error ? <ErrorBanner message={error} onRetry={() => void loadLeaves()} /> : null}
          {leaves.length === 0 ? (
            <EmptyState icon="calendar-outline" title={t('noData')} />
          ) : (
            leaves.map((lv) => (
              <Card key={lv.id} style={styles.rosterCard}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.stName}>{lv.student.fullName}</Text>
                    <Text style={styles.stMeta}>
                      {lv.student.schoolClass?.name}-{lv.student.section?.name} · {formatDate(lv.startDate)} →{' '}
                      {formatDate(lv.endDate)} ({lv.totalDays}d)
                    </Text>
                  </View>
                  <Badge label={lv.status} status={lv.status} />
                </View>
                <Text style={styles.lvReason}>{lv.reason}</Text>
                {canMarkAttendance && lv.status === 'PENDING' ? (
                  <View style={styles.leaveActions}>
                    <Button
                      title={t('approve')}
                      size="sm"
                      icon="checkmark-outline"
                      onPress={() => void reviewLeave(lv.id, 'APPROVE')}
                      style={{ flex: 1 }}
                    />
                    <Button
                      title={t('reject')}
                      size="sm"
                      variant="danger"
                      icon="close-outline"
                      onPress={() => void reviewLeave(lv.id, 'REJECT')}
                      style={{ flex: 1 }}
                    />
                  </View>
                ) : null}
              </Card>
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  selectors: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xs, gap: 4 },
  dateBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingVertical: 6,
    paddingHorizontal: 8,
    marginTop: 4,
  },
  dateBtn: { padding: 6 },
  dateText: { fontSize: 14, fontWeight: '700', color: colors.text },
  content: { padding: spacing.lg, paddingBottom: 32, flexGrow: 1 },
  summaryStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  stripText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  markAllLink: { fontSize: 13, fontWeight: '700', color: colors.primary },
  rosterCard: { marginBottom: spacing.sm, padding: spacing.md },
  rosterRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  stName: { fontSize: 15, fontWeight: '700', color: colors.text },
  stMeta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  statusBtns: { flexDirection: 'row', gap: 6 },
  stPill: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stPillText: { fontSize: 13.5, fontWeight: '800', color: colors.textSecondary },
  saveBox: { marginTop: spacing.sm },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  switchLabel: { flex: 1, fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  lvReason: { fontSize: 13.5, color: colors.textSecondary, marginTop: 6 },
  leaveActions: { flexDirection: 'row', gap: 10, marginTop: spacing.sm },
});
