import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { openPhoneCall } from '../../lib/format';
import type { HostelBuildingRecord, HostelMealsResponse } from '../../types';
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

type Tab = 'BUILDINGS' | 'MEALS';

export const HostelScreen: React.FC = () => {
  const { t } = useAuth();
  const [tab, setTab] = useState<Tab>('BUILDINGS');
  const [buildings, setBuildings] = useState<HostelBuildingRecord[]>([]);
  const [meals, setMeals] = useState<HostelMealsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [bRes, mRes] = await Promise.all([
        apiRequest<{ data: HostelBuildingRecord[] }>('/api/v1/hostel/buildings'),
        apiRequest<HostelMealsResponse>('/api/v1/hostel/meals'),
      ]);
      setBuildings(bRes.data ?? []);
      setMeals(mRes);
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
    <View style={styles.screen}>
      <View style={styles.header}>
        <FilterChips<Tab>
          selected={tab}
          onSelect={setTab}
          items={[
            { key: 'BUILDINGS', label: `${t('buildings')} (${buildings.length})` },
            { key: 'MEALS', label: `${t('messMenu')} (${meals?.plans.length ?? 0})` },
          ]}
        />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} colors={[colors.primary]} />
        }
      >
        {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

        {tab === 'BUILDINGS' ? (
          buildings.length === 0 ? (
            <EmptyState icon="bed-outline" title={t('noData')} />
          ) : (
            buildings.map((b) => {
              const pct = b.totalBeds > 0 ? Math.round((b.occupiedBeds / b.totalBeds) * 100) : 0;
              return (
                <Card key={b.id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.title}>{b.name}</Text>
                      <Text style={styles.sub}>
                        {b.createdRooms}/{b.totalRooms} rooms · Warden: {b.wardenName}
                      </Text>
                    </View>
                    <Badge label={b.type} bg={colors.primarySoft} fg={colors.primaryDark} />
                  </View>

                  <View style={styles.bedRow}>
                    <Text style={styles.bedStat}>
                      {t('occupied')}: {b.occupiedBeds}/{b.totalBeds} ({pct}%)
                    </Text>
                    <Text style={[styles.bedStat, { color: colors.success }]}>
                      {t('available')}: {b.availableBeds}
                    </Text>
                  </View>
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, { width: `${Math.min(100, pct)}%` }]} />
                  </View>

                  <Button
                    title={`${t('call')} ${b.wardenPhone}`}
                    size="sm"
                    variant="secondary"
                    icon="call-outline"
                    onPress={() => void openPhoneCall(b.wardenPhone)}
                    style={{ marginTop: spacing.md, alignSelf: 'flex-start' }}
                  />
                </Card>
              );
            })
          )
        ) : (meals?.plans.length ?? 0) === 0 ? (
          <EmptyState icon="restaurant-outline" title={t('noData')} />
        ) : (
          meals!.plans.map((p) => (
            <Card key={p.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Badge label={p.dayOfWeek} bg={colors.primarySoft} fg={colors.primaryDark} />
                <Badge label={p.mealType} bg={colors.accentLight} fg={colors.warning} />
              </View>
              <Text style={styles.menuText}>{p.menuText}</Text>
            </Card>
          ))
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: 4 },
  content: { padding: spacing.lg, paddingBottom: 32, flexGrow: 1 },
  card: { marginBottom: spacing.md },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  title: { fontSize: 16, fontWeight: '700', color: colors.text },
  sub: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  bedRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.md },
  bedStat: { fontSize: 12.5, fontWeight: '600', color: colors.textSecondary },
  barTrack: { height: 8, backgroundColor: colors.surfaceAlt, borderRadius: radius.pill, marginTop: 6, overflow: 'hidden' },
  barFill: { height: 8, backgroundColor: colors.primary, borderRadius: radius.pill },
  menuText: { fontSize: 14, color: colors.text, marginTop: spacing.sm, lineHeight: 20 },
});
