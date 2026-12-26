import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useDialog } from '../../context/DialogContext';
import { useParentData } from '../../context/ParentContext';
import { apiRequest } from '../../lib/api';
import { formatDate, isValidISODate, todayISO } from '../../lib/format';
import type { StudentLeaveRecord } from '../../types';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingView,
  SectionTitle,
  TextField,
} from '../../components/ui';
import { colors, spacing } from '../../theme';

export const ParentLeaveScreen: React.FC = () => {
  const { t } = useAuth();
  const dialog = useDialog();
  const { loading: parentLoading, selectedChild } = useParentData();
  const [leaves, setLeaves] = useState<StudentLeaveRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [startDate, setStartDate] = useState(todayISO());
  const [endDate, setEndDate] = useState(todayISO());
  const [reason, setReason] = useState('');

  const load = useCallback(async (isPull = false) => {
    if (isPull) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ data: StudentLeaveRecord[] }>('/api/v1/attendance/student-leaves');
      setLeaves(res.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('errorGeneric'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSubmit = async () => {
    if (!selectedChild) return;
    setError(null);
    if (!isValidISODate(startDate) || !isValidISODate(endDate)) {
      setError('Use YYYY-MM-DD date format.');
      return;
    }
    if (reason.trim().length < 3) {
      setError('Please enter a leave reason (min 3 characters).');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/api/v1/attendance/student-leaves', {
        method: 'POST',
        body: {
          studentId: selectedChild.id,
          startDate: startDate.trim(),
          endDate: endDate.trim(),
          reason: reason.trim(),
        },
      });
      setReason('');
      dialog.alert({
        title: 'Leave Submitted',
        message: 'Leave request submitted for approval.',
        tone: 'success',
      });
      await load(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('errorGeneric'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = (id: string) => {
    dialog.confirm({
      title: 'Cancel Leave',
      message: 'Cancel this pending leave request?',
      cancelLabel: 'Keep',
      confirmLabel: 'Yes, Cancel',
      tone: 'danger',
      icon: 'close-circle-outline',
      onConfirm: async () => {
        try {
          await apiRequest('/api/v1/attendance/student-leaves', {
            method: 'PATCH',
            body: { id, action: 'CANCEL' },
          });
          await load(true);
        } catch (err) {
          dialog.alert({
            title: 'Error',
            message: err instanceof Error ? err.message : t('errorGeneric'),
            tone: 'danger',
          });
        }
      },
    });
  };

  if (parentLoading || (loading && leaves.length === 0)) {
    return <LoadingView label={t('loading')} />;
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} colors={[colors.primary]} />
      }
    >
      {error ? <ErrorBanner message={error} /> : null}

      <Card>
        <Text style={styles.formTitle}>
          {t('applyLeave')} {selectedChild ? `· ${selectedChild.fullName}` : ''}
        </Text>
        <View style={styles.dateRow}>
          <TextField
            label={t('startDate')}
            value={startDate}
            onChangeText={setStartDate}
            placeholder="YYYY-MM-DD"
            containerStyle={{ flex: 1 }}
          />
          <TextField
            label={t('endDate')}
            value={endDate}
            onChangeText={setEndDate}
            placeholder="YYYY-MM-DD"
            containerStyle={{ flex: 1 }}
          />
        </View>
        <TextField
          label={t('reason')}
          value={reason}
          onChangeText={setReason}
          placeholder="Medical checkup, family function…"
          multiline
          containerStyle={{ marginTop: spacing.md }}
        />
        <Button
          title={t('submit')}
          onPress={() => void handleSubmit()}
          loading={submitting}
          disabled={!selectedChild}
          icon="send-outline"
          style={{ marginTop: spacing.md }}
        />
      </Card>

      <SectionTitle title={t('leaveHistory')} />
      {leaves.length === 0 ? (
        <EmptyState icon="calendar-clear-outline" title={t('noData')} />
      ) : (
        leaves.map((lv) => (
          <Card key={lv.id} style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.lvTitle}>{lv.student.fullName}</Text>
              <Badge label={lv.status} status={lv.status} />
            </View>
            <Text style={styles.lvDates}>
              {formatDate(lv.startDate)} → {formatDate(lv.endDate)} ({lv.totalDays}d)
            </Text>
            <Text style={styles.lvReason}>{lv.reason}</Text>
            {lv.reviewNote ? (
              <Text style={styles.reviewNote}>Note: {lv.reviewNote}</Text>
            ) : null}
            {lv.status === 'PENDING' ? (
              <Button
                title={t('cancel')}
                variant="secondary"
                size="sm"
                onPress={() => handleCancel(lv.id)}
                style={{ marginTop: spacing.sm, alignSelf: 'flex-start' }}
              />
            ) : null}
          </Card>
        ))
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: 32, flexGrow: 1 },
  formTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: spacing.md },
  dateRow: { flexDirection: 'row', gap: spacing.sm },
  card: { marginBottom: spacing.sm },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  lvTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  lvDates: { fontSize: 12.5, color: colors.primaryDark, fontWeight: '600', marginTop: 4 },
  lvReason: { fontSize: 13.5, color: colors.textSecondary, marginTop: 4 },
  reviewNote: { fontSize: 12, color: colors.textMuted, fontStyle: 'italic', marginTop: 4 },
});
