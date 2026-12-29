import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { formatDate, openPhoneCall, openWhatsApp } from '../../lib/format';
import type { SchoolClassItem, StudentDetailResponse, StudentRecord } from '../../types';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  FilterChips,
  InfoRow,
  LoadingView,
  ModalSheet,
  SearchBar,
} from '../../components/ui';
import { colors, spacing } from '../../theme';

export const StudentsScreen: React.FC = () => {
  const { t } = useAuth();
  const [classes, setClasses] = useState<SchoolClassItem[]>([]);
  const [classId, setClassId] = useState<string>('');
  const [q, setQ] = useState('');
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [detail, setDetail] = useState<StudentDetailResponse | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    apiRequest<{ data: SchoolClassItem[] }>('/api/v1/academic/classes')
      .then((res) => setClasses(res.data ?? []))
      .catch(() => undefined);
  }, []);

  const load = useCallback(
    async (nextPage = 1, mode: 'initial' | 'refresh' | 'more' = 'initial') => {
      if (mode === 'refresh') setRefreshing(true);
      else if (mode === 'more') setLoadingMore(true);
      else setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          page: String(nextPage),
          pageSize: '20',
        });
        if (q.trim()) params.set('q', q.trim());
        if (classId) params.set('classId', classId);
        const res = await apiRequest<{
          data: StudentRecord[];
          pagination: { page: number; totalPages: number };
        }>(`/api/v1/students?${params.toString()}`);
        const rows = res.data ?? [];
        setStudents((prev) => (nextPage === 1 ? rows : [...prev, ...rows]));
        setPage(res.pagination?.page ?? nextPage);
        setTotalPages(res.pagination?.totalPages ?? 1);
      } catch (err) {
        setError(err instanceof Error ? err.message : t('errorGeneric'));
      } finally {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [classId, q, t]
  );

  useEffect(() => {
    const timer = setTimeout(() => void load(1, 'initial'), 250);
    return () => clearTimeout(timer);
  }, [load]);

  const openStudent = async (id: string) => {
    setDetailOpen(true);
    setDetailLoading(true);
    setDetail(null);
    try {
      const res = await apiRequest<StudentDetailResponse>(`/api/v1/students/${id}`);
      setDetail(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('errorGeneric'));
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <SearchBar value={q} onChangeText={setQ} placeholder={t('searchStudents')} />
        {classes.length > 0 ? (
          <View style={{ marginTop: 4 }}>
            <FilterChips<string>
              selected={classId}
              onSelect={setClassId}
              items={[
                { key: '', label: t('all') },
                ...classes.map((c) => ({ key: c.id, label: c.name })),
              ]}
            />
          </View>
        ) : null}
      </View>

      {error ? (
        <View style={{ paddingHorizontal: spacing.lg }}>
          <ErrorBanner message={error} onRetry={() => void load(1, 'initial')} />
        </View>
      ) : null}

      {loading && students.length === 0 ? (
        <LoadingView label={t('loading')} />
      ) : (
        <FlatList
          data={students}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void load(1, 'refresh')}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={<EmptyState icon="people-outline" title={t('noData')} />}
          renderItem={({ item }) => (
            <Card style={styles.card} onPress={() => void openStudent(item.id)}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{item.fullName}</Text>
                  <Text style={styles.meta}>
                    {item.schoolClass.name} – {item.section.name} · {t('grNo')} {item.grNo}
                    {item.rollNo ? ` · Roll ${item.rollNo}` : ''}
                  </Text>
                </View>
                <Badge label={item.status} status={item.status} />
              </View>
              <View style={styles.actionsRow}>
                <Button
                  title={t('call')}
                  size="sm"
                  variant="secondary"
                  icon="call-outline"
                  onPress={() => void openPhoneCall(item.parentWhatsapp)}
                />
                <Button
                  title={t('whatsapp')}
                  size="sm"
                  variant="secondary"
                  icon="logo-whatsapp"
                  onPress={() =>
                    void openWhatsApp(item.parentWhatsapp, `Hello, regarding ${item.fullName} (${item.grNo}).`)
                  }
                />
              </View>
            </Card>
          )}
          ListFooterComponent={
            page < totalPages ? (
              <Button
                title={t('loadMore')}
                variant="secondary"
                loading={loadingMore}
                onPress={() => void load(page + 1, 'more')}
                style={{ marginTop: spacing.sm }}
              />
            ) : null
          }
        />
      )}

      <ModalSheet
        visible={detailOpen}
        title={detail?.data.fullName ?? t('studentDetails')}
        onClose={() => setDetailOpen(false)}
      >
        {detailLoading || !detail ? (
          <View style={{ paddingVertical: 32 }}>
            <LoadingView label={t('loading')} />
          </View>
        ) : (
          <View>
            <View style={styles.contactBtns}>
              <Button
                title={t('call')}
                icon="call-outline"
                onPress={() => void openPhoneCall(detail.data.parentWhatsapp)}
                style={{ flex: 1 }}
              />
              <Button
                title={t('whatsapp')}
                variant="secondary"
                icon="logo-whatsapp"
                onPress={() =>
                  void openWhatsApp(
                    detail.data.parentWhatsapp,
                    `Hello ${detail.data.guardian?.fullName ?? 'Parent'}, regarding ${detail.data.fullName}.`
                  )
                }
                style={{ flex: 1 }}
              />
            </View>
            <InfoRow label={t('grNo')} value={detail.data.grNo} />
            <InfoRow label={t('rollNo')} value={detail.data.rollNo} />
            <InfoRow
              label="Class / Section"
              value={`${detail.data.schoolClass.name} – ${detail.data.section.name}`}
            />
            <InfoRow
              label={t('attendance')}
              value={`${
                detail.attendanceSummary.percentage != null
                  ? `${detail.attendanceSummary.percentage}%`
                  : '—'
              } (${detail.attendanceSummary.presentDays}/${detail.attendanceSummary.totalDays})`}
            />
            <InfoRow label="Gender" value={detail.data.gender} />
            <InfoRow label="DOB" value={formatDate(detail.data.dob)} />
            <InfoRow label={t('bloodGroup')} value={detail.data.bloodGroup} />
            <InfoRow label={t('guardian')} value={detail.data.guardian?.fullName} />
            <InfoRow label="Parent WhatsApp" value={detail.data.parentWhatsapp} />
            <InfoRow label={t('classTeacher')} value={detail.data.section.classTeacher?.fullName} />
            <InfoRow label="Address" value={[detail.data.address, detail.data.city].filter(Boolean).join(', ')} />
            {detail.siblings.length > 0 ? (
              <InfoRow
                label={t('siblings')}
                value={detail.siblings.map((s) => `${s.fullName} (${s.schoolClass.name}-${s.section.name})`).join(', ')}
              />
            ) : null}
          </View>
        )}
      </ModalSheet>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: 4 },
  list: { padding: spacing.lg, paddingBottom: 32, flexGrow: 1 },
  card: { marginBottom: spacing.sm },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  name: { fontSize: 15.5, fontWeight: '700', color: colors.text },
  meta: { fontSize: 12.5, color: colors.textMuted, marginTop: 2 },
  actionsRow: { flexDirection: 'row', gap: 8, marginTop: spacing.sm },
  contactBtns: { flexDirection: 'row', gap: 10, marginBottom: spacing.md },
});
