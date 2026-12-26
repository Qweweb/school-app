import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { formatINR, openPhoneCall } from '../../lib/format';
import type { SuperAdminSchool } from '../../types';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  FilterChips,
  LoadingView,
  SearchBar,
} from '../../components/ui';
import { colors, spacing } from '../../theme';

type StatusFilter = '' | 'ACTIVE' | 'TRIAL' | 'SUSPENDED';

export const SuperAdminSchoolsScreen: React.FC = () => {
  const { t } = useAuth();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<StatusFilter>('');
  const [schools, setSchools] = useState<SuperAdminSchool[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isPull = false) => {
    if (isPull) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ pageSize: '50' });
      if (q.trim()) params.set('q', q.trim());
      if (status) params.set('status', status);
      const res = await apiRequest<{ data: SuperAdminSchool[] }>(
        `/api/v1/super-admin/schools?${params.toString()}`
      );
      setSchools(res.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('errorGeneric'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [q, status, t]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 250);
    return () => clearTimeout(timer);
  }, [load]);

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <SearchBar value={q} onChangeText={setQ} placeholder="Search school name, code, city…" />
        <View style={{ marginTop: 4 }}>
          <FilterChips<StatusFilter>
            selected={status}
            onSelect={setStatus}
            items={[
              { key: '', label: t('all') },
              { key: 'ACTIVE', label: t('activeSchools') },
              { key: 'TRIAL', label: t('trialSchools') },
              { key: 'SUSPENDED', label: 'Suspended' },
            ]}
          />
        </View>
      </View>

      {loading && schools.length === 0 ? (
        <LoadingView label={t('loading')} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} colors={[colors.primary]} />
          }
        >
          {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}
          {schools.length === 0 ? (
            <EmptyState icon="business-outline" title={t('noData')} />
          ) : (
            schools.map((s) => (
              <Card key={s.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>{s.name}</Text>
                    <Text style={styles.sub}>
                      {s.code} · {s.board} · {s.city || '—'}
                    </Text>
                  </View>
                  <Badge label={s.status} status={s.status} />
                </View>
                <View style={styles.metaRow}>
                  <Text style={styles.meta}>
                    {s.plan.name} ({formatINR(s.plan.priceMonthlyInr)}/mo)
                  </Text>
                  <Text style={styles.meta}>{s._count.users} users</Text>
                  <Text style={styles.meta}>{s.academicYears[0]?.name ?? ''}</Text>
                </View>
                {s.phone ? (
                  <Button
                    title={`${t('call')} ${s.phone}`}
                    size="sm"
                    variant="secondary"
                    icon="call-outline"
                    onPress={() => void openPhoneCall(s.phone)}
                    style={{ marginTop: spacing.sm, alignSelf: 'flex-start' }}
                  />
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
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: 4 },
  content: { padding: spacing.lg, paddingBottom: 32, flexGrow: 1 },
  card: { marginBottom: spacing.md },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  title: { fontSize: 15.5, fontWeight: '700', color: colors.text },
  sub: { fontSize: 12.5, color: colors.textSecondary, marginTop: 2 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: spacing.sm },
  meta: { fontSize: 12, color: colors.textMuted },
});
