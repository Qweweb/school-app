import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { formatDate } from '../../lib/format';
import type { ExamRecord } from '../../types';
import { Badge, Card, EmptyState, ErrorBanner, LoadingView } from '../../components/ui';
import { colors, spacing } from '../../theme';

export const ExamsScreen: React.FC = () => {
  const { t } = useAuth();
  const [exams, setExams] = useState<ExamRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ data: ExamRecord[] }>('/api/v1/exams');
      setExams(res.data ?? []);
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

  if (loading) return <LoadingView label={t('loading')} />;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} colors={[colors.primary]} />
      }
    >
      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}
      {exams.length === 0 ? (
        <EmptyState icon="school-outline" title={t('noData')} />
      ) : (
        exams.map((ex) => (
          <Card key={ex.id} style={styles.card}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{ex.name}</Text>
                <Text style={styles.sub}>
                  {ex.term} · {ex.boardFormat} · {ex.academicYear?.name}
                </Text>
              </View>
              <Badge label={ex.status} status={ex.status} />
            </View>
            <Text style={styles.dateRange}>
              {formatDate(ex.startDate)} – {formatDate(ex.endDate)}
            </Text>
            {ex.schedules.length > 0 ? (
              <View style={styles.schedWrap}>
                {ex.schedules.slice(0, 8).map((sc, idx) => {
                  const subName = typeof sc.subject === 'string' ? sc.subject : sc.subject.name;
                  return (
                    <View key={sc.id ?? idx} style={styles.schedRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.schedSub}>
                          {subName}
                          {sc.schoolClass ? ` · ${sc.schoolClass.name}` : ''}
                        </Text>
                        <Text style={styles.schedMeta}>
                          {formatDate(sc.examDate)} · {sc.startTime}–{sc.endTime}
                          {sc.room ? ` · Room ${sc.room}` : ''}
                        </Text>
                      </View>
                      <Text style={styles.maxMarks}>{sc.maxMarks}m</Text>
                    </View>
                  );
                })}
              </View>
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
  card: { marginBottom: spacing.md },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  title: { fontSize: 16, fontWeight: '700', color: colors.text },
  sub: { fontSize: 12.5, color: colors.textSecondary, marginTop: 2 },
  dateRange: { fontSize: 12, color: colors.textMuted, marginTop: 6 },
  schedWrap: { marginTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.surfaceAlt, paddingTop: spacing.xs },
  schedRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.bg },
  schedSub: { fontSize: 13, fontWeight: '600', color: colors.text },
  schedMeta: { fontSize: 11.5, color: colors.textMuted, marginTop: 1 },
  maxMarks: { fontSize: 12, fontWeight: '700', color: colors.primary },
});
