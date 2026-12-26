import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { formatDate, formatINR, openPhoneCall } from '../../lib/format';
import type { TransportRouteRecord, TransportVehicleRecord } from '../../types';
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

type Tab = 'ROUTES' | 'VEHICLES';

export const TransportScreen: React.FC = () => {
  const { t } = useAuth();
  const [tab, setTab] = useState<Tab>('ROUTES');
  const [routes, setRoutes] = useState<TransportRouteRecord[]>([]);
  const [vehicles, setVehicles] = useState<TransportVehicleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [rRes, vRes] = await Promise.all([
        apiRequest<{ data: TransportRouteRecord[] }>('/api/v1/transport/routes'),
        apiRequest<{ data: TransportVehicleRecord[] }>('/api/v1/transport/vehicles'),
      ]);
      setRoutes(rRes.data ?? []);
      setVehicles(vRes.data ?? []);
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
            { key: 'ROUTES', label: `${t('routes')} (${routes.length})` },
            { key: 'VEHICLES', label: `${t('vehicles')} (${vehicles.length})` },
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

        {tab === 'ROUTES' ? (
          routes.length === 0 ? (
            <EmptyState icon="bus-outline" title={t('noData')} />
          ) : (
            routes.map((rt) => (
              <Card key={rt.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>{rt.name}</Text>
                    <Text style={styles.sub}>
                      {rt.startPoint} → {rt.endPoint}
                    </Text>
                  </View>
                  <Badge label={`${formatINR(rt.monthlyFeeInr)}/mo`} bg={colors.primarySoft} fg={colors.primaryDark} />
                </View>

                <View style={styles.timeRow}>
                  <Text style={styles.meta}>Morning: {rt.morningTime}</Text>
                  <Text style={styles.meta}>Afternoon: {rt.afternoonTime}</Text>
                  {rt._count ? <Text style={styles.meta}>{rt._count.assignments} students</Text> : null}
                </View>

                {rt.vehicle ? (
                  <View style={styles.driverBox}>
                    <Ionicons name="person-circle-outline" size={20} color={colors.primary} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.driverName}>
                        {rt.vehicle.driverName} · {rt.vehicle.vehicleNo}
                      </Text>
                      <Text style={styles.meta}>{rt.vehicle.driverPhone}</Text>
                    </View>
                    <Button
                      title={t('call')}
                      size="sm"
                      variant="secondary"
                      icon="call-outline"
                      onPress={() => void openPhoneCall(rt.vehicle?.driverPhone)}
                    />
                  </View>
                ) : null}

                {rt.stops.length > 0 ? (
                  <View style={styles.stopsWrap}>
                    <Text style={styles.stopsTitle}>Stops ({rt.stops.length})</Text>
                    {rt.stops.map((s) => (
                      <View key={s.id} style={styles.stopRow}>
                        <Text style={styles.stopSeq}>{s.sequence}</Text>
                        <Text style={styles.stopName}>{s.name}</Text>
                        <Text style={styles.stopTime}>
                          {s.pickupTime} / {s.dropTime}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </Card>
            ))
          )
        ) : vehicles.length === 0 ? (
          <EmptyState icon="car-outline" title={t('noData')} />
        ) : (
          vehicles.map((v) => (
            <Card key={v.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{v.vehicleNo}</Text>
                  <Text style={styles.sub}>
                    {v.type} · {v.capacity} seats
                  </Text>
                </View>
                <Badge label={v.status} status={v.status} />
              </View>
              <View style={styles.timeRow}>
                <Text style={styles.meta}>Driver: {v.driverName}</Text>
                {v.insuranceExpiry ? (
                  <Text style={styles.meta}>Ins. exp: {formatDate(v.insuranceExpiry)}</Text>
                ) : null}
              </View>
              <Button
                title={`${t('call')} ${v.driverPhone}`}
                size="sm"
                variant="secondary"
                icon="call-outline"
                onPress={() => void openPhoneCall(v.driverPhone)}
                style={{ marginTop: spacing.sm, alignSelf: 'flex-start' }}
              />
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
  timeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: spacing.sm },
  meta: { fontSize: 12, color: colors.textMuted },
  driverBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: spacing.md,
    padding: spacing.sm,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
  },
  driverName: { fontSize: 13, fontWeight: '700', color: colors.text },
  stopsWrap: { marginTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.surfaceAlt, paddingTop: spacing.sm },
  stopsTitle: { fontSize: 12, fontWeight: '700', color: colors.textMuted, marginBottom: 6 },
  stopRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  stopSeq: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.primaryLight,
    color: colors.primaryDark,
    textAlign: 'center',
    lineHeight: 20,
    fontSize: 11,
    fontWeight: '700',
  },
  stopName: { flex: 1, fontSize: 13, color: colors.text, fontWeight: '500' },
  stopTime: { fontSize: 11.5, color: colors.textMuted },
});
