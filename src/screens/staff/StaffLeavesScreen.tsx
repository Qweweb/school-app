import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useDialog } from '../../context/DialogContext';
import { apiRequest } from '../../lib/api';
import { formatDate, isValidISODate, openPhoneCall, todayISO } from '../../lib/format';
import type { LeaveTypeRecord, StaffLeavesResponse, StaffRecord } from '../../types';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  FilterChips,
  LoadingView,
  ModalSheet,
  SearchBar,
  TextField,
} from '../../components/ui';
import { colors, spacing } from '../../theme';

type Tab = 'STAFF' | 'LEAVES';

export const StaffLeavesScreen: React.FC = () => {
  const { t } = useAuth();
  const dialog = useDialog();
  const [tab, setTab] = useState<Tab>('STAFF');
  const [q, setQ] = useState('');
  const [staff, setStaff] = useState<StaffRecord[]>([]);
  const [leavesRes, setLeavesRes] = useState<StaffLeavesResponse | null>(null);
  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Apply leave modal
  const [applyOpen, setApplyOpen] = useState(false);
  const [leaveTypeId, setLeaveTypeId] = useState('');
  const [startDate, setStartDate] = useState(todayISO());
  const [endDate, setEndDate] = useState(todayISO());
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async (isPull = false) => {
    if (isPull) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
      const [sRes, lRes, ltRes] = await Promise.allSettled([
        apiRequest<{ data: StaffRecord[] }>(`/api/v1/staff${qs}`),
        apiRequest<StaffLeavesResponse>('/api/v1/staff/leaves'),
        apiRequest<{ data: LeaveTypeRecord[] }>('/api/v1/staff/leave-types'),
      ]);
      if (sRes.status === 'rejected') throw sRes.reason;
      if (lRes.status === 'rejected') throw lRes.reason;
      setStaff(sRes.value.data ?? []);
      setLeavesRes(lRes.value);
      if (ltRes.status === 'fulfilled') {
        const activeTypes = (ltRes.value.data ?? []).filter((lt) => lt.isActive);
        setLeaveTypes(activeTypes);
        setLeaveTypeId((prev) => prev || activeTypes[0]?.id || '');
      } else {
        setError(
          ltRes.reason instanceof Error
            ? `Unable to load leave types: ${ltRes.reason.message}`
            : 'Unable to load leave types.'
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('errorGeneric'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [q, t]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 250);
    return () => clearTimeout(timer);
  }, [load]);

  const handleReview = async (id: string, action: 'APPROVE' | 'REJECT') => {
    try {
      await apiRequest(`/api/v1/staff/leaves/${id}`, {
        method: 'PATCH',
        body: { action },
      });
      await load(true);
    } catch (err) {
      dialog.alert({
        title: 'Error',
        message: err instanceof Error ? err.message : t('errorGeneric'),
        tone: 'danger',
      });
    }
  };

  const handleApply = async () => {
    if (!leaveTypeId) {
      dialog.alert({ title: 'Missing Type', message: 'No leave types available.', tone: 'warning' });
      return;
    }
    if (!isValidISODate(startDate) || !isValidISODate(endDate)) {
      dialog.alert({ title: 'Invalid Date', message: 'Use YYYY-MM-DD format.', tone: 'warning' });
      return;
    }
    if (reason.trim().length < 3) {
      dialog.alert({ title: 'Reason Needed', message: 'Enter at least 3 characters.', tone: 'warning' });
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/api/v1/staff/leaves', {
        method: 'POST',
        body: {
          leaveTypeId,
          startDate: startDate.trim(),
          endDate: endDate.trim(),
          reason: reason.trim(),
        },
      });
      setApplyOpen(false);
      setReason('');
      dialog.alert({
        title: 'Leave Submitted',
        message: 'Staff leave request submitted.',
        tone: 'success',
      });
      await load(true);
    } catch (err) {
      dialog.alert({
        title: 'Error',
        message: err instanceof Error ? err.message : t('errorGeneric'),
        tone: 'danger',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const leaves = leavesRes?.data ?? [];

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <FilterChips<Tab>
          selected={tab}
          onSelect={setTab}
          items={[
            { key: 'STAFF', label: `${t('staffDirectory')} (${staff.length})` },
            { key: 'LEAVES', label: `${t('staffLeaves')} (${leaves.length})` },
          ]}
        />
        {tab === 'STAFF' ? (
          <View style={{ marginTop: 4 }}>
            <SearchBar value={q} onChangeText={setQ} placeholder="Name, employee code, dept…" />
          </View>
        ) : leavesRes?.myStaff && leaveTypes.length > 0 ? (
          <Button
            title={t('applyLeave')}
            size="sm"
            icon="add-circle-outline"
            onPress={() => setApplyOpen(true)}
            style={{ marginTop: 6, alignSelf: 'flex-start' }}
          />
        ) : null}
      </View>

      {loading && staff.length === 0 && leaves.length === 0 ? (
        <LoadingView label={t('loading')} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void load(true)}
              colors={[colors.primary]}
            />
          }
        >
          {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

          {tab === 'STAFF' ? (
            staff.length === 0 ? (
              <EmptyState icon="briefcase-outline" title={t('noData')} />
            ) : (
              staff.map((s) => (
                <Card key={s.id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.title}>{s.fullName}</Text>
                      <Text style={styles.sub}>
                        {s.roleTitle} · {s.department}
                      </Text>
                      <Text style={styles.meta}>
                        {s.employeeCode} · {s.email}
                      </Text>
                    </View>
                    <Badge label={s.status} status={s.status} />
                  </View>
                  <Button
                    title={`${t('call')} ${s.phone}`}
                    size="sm"
                    variant="secondary"
                    icon="call-outline"
                    onPress={() => void openPhoneCall(s.phone)}
                    style={{ marginTop: spacing.sm, alignSelf: 'flex-start' }}
                  />
                </Card>
              ))
            )
          ) : leaves.length === 0 ? (
            <EmptyState icon="calendar-outline" title={t('noData')} />
          ) : (
            leaves.map((lv) => (
              <Card key={lv.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>{lv.staff.fullName}</Text>
                    <Text style={styles.sub}>
                      {lv.leaveType.name} ({lv.leaveType.isPaid ? 'Paid' : 'Unpaid'})
                    </Text>
                  </View>
                  <Badge label={lv.status} status={lv.status} />
                </View>
                <Text style={styles.dates}>
                  {formatDate(lv.startDate)} → {formatDate(lv.endDate)} ({lv.totalDays}d)
                </Text>
                <Text style={styles.reason}>{lv.reason}</Text>
                {leavesRes?.isManager && lv.status === 'PENDING' ? (
                  <View style={styles.leaveActions}>
                    <Button
                      title={t('approve')}
                      size="sm"
                      onPress={() => void handleReview(lv.id, 'APPROVE')}
                      style={{ flex: 1 }}
                    />
                    <Button
                      title={t('reject')}
                      size="sm"
                      variant="danger"
                      onPress={() => void handleReview(lv.id, 'REJECT')}
                      style={{ flex: 1 }}
                    />
                  </View>
                ) : null}
              </Card>
            ))
          )}
        </ScrollView>
      )}

      <ModalSheet
        visible={applyOpen}
        title={t('applyLeave')}
        onClose={() => setApplyOpen(false)}
      >
        <Text style={styles.meta}>Leave Type</Text>
        <View style={{ marginVertical: 6 }}>
          <FilterChips<string>
            selected={leaveTypeId}
            onSelect={setLeaveTypeId}
            items={leaveTypes.map((lt) => ({ key: lt.id, label: `${lt.code} · ${lt.name}` }))}
          />
        </View>
        <View style={styles.dateRow}>
          <TextField
            label={t('startDate')}
            value={startDate}
            onChangeText={setStartDate}
            containerStyle={{ flex: 1 }}
          />
          <TextField
            label={t('endDate')}
            value={endDate}
            onChangeText={setEndDate}
            containerStyle={{ flex: 1 }}
          />
        </View>
        <TextField
          label={t('reason')}
          value={reason}
          onChangeText={setReason}
          multiline
          containerStyle={{ marginTop: spacing.md }}
        />
        <Button
          title={t('submit')}
          onPress={() => void handleApply()}
          loading={submitting}
          style={{ marginTop: spacing.lg }}
        />
      </ModalSheet>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: 4 },
  content: { padding: spacing.lg, paddingBottom: 32, flexGrow: 1 },
  card: { marginBottom: spacing.md },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  title: { fontSize: 15.5, fontWeight: '700', color: colors.text },
  sub: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  meta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  dates: { fontSize: 12.5, fontWeight: '600', color: colors.primaryDark, marginTop: 6 },
  reason: { fontSize: 13.5, color: colors.textSecondary, marginTop: 4 },
  leaveActions: { flexDirection: 'row', gap: 10, marginTop: spacing.sm },
  dateRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
});
