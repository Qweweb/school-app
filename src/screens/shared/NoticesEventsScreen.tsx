import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { formatDate } from '../../lib/format';
import type { EventRecord, NoticeRecord } from '../../types';
import { Badge, Card, EmptyState, ErrorBanner, FilterChips, LoadingView } from '../../components/ui';
import { colors, spacing } from '../../theme';

type Tab = 'NOTICES' | 'EVENTS';

export const NoticesEventsScreen: React.FC = () => {
  const { t } = useAuth();
  const [tab, setTab] = useState<Tab>('NOTICES');
  const [notices, setNotices] = useState<NoticeRecord[]>([]);
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [nRes, eRes] = await Promise.all([
        apiRequest<{ data: NoticeRecord[] }>('/api/v1/comms/notices'),
        apiRequest<{ data: EventRecord[] }>('/api/v1/comms/events'),
      ]);
      setNotices(nRes.data ?? []);
      setEvents(eRes.data ?? []);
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
            { key: 'NOTICES', label: `${t('notices')} (${notices.length})` },
            { key: 'EVENTS', label: `${t('events')} (${events.length})` },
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

        {tab === 'NOTICES' ? (
          notices.length === 0 ? (
            <EmptyState icon="megaphone-outline" title={t('noData')} />
          ) : (
            notices.map((n) => (
              <Card key={n.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={styles.badges}>
                    {n.pinned ? (
                      <Badge label="PINNED" bg={colors.accentLight} fg={colors.warning} />
                    ) : null}
                    <Badge label={n.category} bg={colors.primarySoft} fg={colors.primaryDark} />
                    <Badge label={n.audience} bg={colors.surfaceAlt} fg={colors.textSecondary} />
                  </View>
                  <Text style={styles.date}>{formatDate(n.publishedAt)}</Text>
                </View>
                <Text style={styles.title}>{n.title}</Text>
                <Text style={styles.body}>{n.body}</Text>
                <View style={styles.metaRow}>
                  {n.schoolClass ? (
                    <Text style={styles.meta}>Class: {n.schoolClass.name}</Text>
                  ) : null}
                  {n.createdBy?.fullName ? (
                    <Text style={styles.meta}>By {n.createdBy.fullName}</Text>
                  ) : null}
                </View>
              </Card>
            ))
          )
        ) : events.length === 0 ? (
          <EmptyState icon="calendar-outline" title={t('noData')} />
        ) : (
          events.map((ev) => (
            <Card key={ev.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Badge label={ev.eventType} bg={colors.infoBg} fg={colors.info} />
                <Text style={styles.date}>{formatDate(ev.startDate)}</Text>
              </View>
              <Text style={styles.title}>{ev.title}</Text>
              {ev.description ? <Text style={styles.body}>{ev.description}</Text> : null}
              <View style={styles.eventMeta}>
                {ev.location ? (
                  <View style={styles.iconMeta}>
                    <Ionicons name="location-outline" size={14} color={colors.textMuted} />
                    <Text style={styles.meta}>{ev.location}</Text>
                  </View>
                ) : null}
                {ev.endDate ? (
                  <View style={styles.iconMeta}>
                    <Ionicons name="time-outline" size={14} color={colors.textMuted} />
                    <Text style={styles.meta}>Until {formatDate(ev.endDate)}</Text>
                  </View>
                ) : null}
              </View>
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
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, flex: 1 },
  date: { fontSize: 12, color: colors.textMuted, fontWeight: '500' },
  title: { fontSize: 16, fontWeight: '700', color: colors.text, marginTop: spacing.sm },
  body: { fontSize: 13.5, color: colors.textSecondary, marginTop: 4, lineHeight: 20 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.sm },
  eventMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: spacing.sm },
  iconMeta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  meta: { fontSize: 12, color: colors.textMuted },
});
