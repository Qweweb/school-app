import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useDialog } from '../../context/DialogContext';
import { apiRequest } from '../../lib/api';
import { formatDate, formatINR } from '../../lib/format';
import type { BookIssueRecord, BookRecord } from '../../types';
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

type Tab = 'BOOKS' | 'ISSUES' | 'OVERDUE';

export const LibraryScreen: React.FC = () => {
  const { t, canManageLibrary } = useAuth();
  const dialog = useDialog();
  const [tab, setTab] = useState<Tab>('BOOKS');
  const [q, setQ] = useState('');
  const [books, setBooks] = useState<BookRecord[]>([]);
  const [issues, setIssues] = useState<BookIssueRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [returningId, setReturningId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
      const [bRes, iRes] = await Promise.all([
        apiRequest<{ data: BookRecord[] }>(`/api/v1/library/books${qs}`),
        apiRequest<{ data: BookIssueRecord[] }>('/api/v1/library/issues'),
      ]);
      setBooks(bRes.data ?? []);
      setIssues(iRes.data ?? []);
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

  const handleReturn = async (issue: BookIssueRecord) => {
    dialog.confirm({
      title: t('returnBook'),
      message: `Mark "${issue.book.title}" as returned?${
        (issue.estimatedFineInr ?? 0) > 0 ? `\nEstimated fine: ${formatINR(issue.estimatedFineInr)}` : ''
      }`,
      cancelLabel: t('cancel'),
      confirmLabel: t('returnBook'),
      tone: 'primary',
      icon: 'book-outline',
      onConfirm: async () => {
        setReturningId(issue.id);
        try {
          const res = await apiRequest<{ ok: boolean; fineInr: number }>(
            `/api/v1/library/issues/${issue.id}/return`,
            { method: 'POST', body: {} }
          );
          dialog.alert({
            title: 'Book Returned',
            message: res.fineInr > 0 ? `Book returned. Fine: ${formatINR(res.fineInr)}` : 'Book returned successfully.',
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
          setReturningId(null);
        }
      },
    });
  };

  const visibleIssues =
    tab === 'OVERDUE'
      ? issues.filter((i) => (i.displayStatus ?? i.status) === 'OVERDUE')
      : issues;

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <FilterChips<Tab>
          selected={tab}
          onSelect={setTab}
          items={[
            { key: 'BOOKS', label: `${t('books')} (${books.length})` },
            { key: 'ISSUES', label: `${t('issues')} (${issues.length})` },
            {
              key: 'OVERDUE',
              label: `${t('overdue')} (${issues.filter((i) => (i.displayStatus ?? i.status) === 'OVERDUE').length})`,
            },
          ]}
        />
        {tab === 'BOOKS' ? (
          <View style={{ marginTop: spacing.xs }}>
            <SearchBar value={q} onChangeText={setQ} placeholder="Title, author, ISBN, shelf…" />
          </View>
        ) : null}
      </View>

      {loading && books.length === 0 && issues.length === 0 ? (
        <LoadingView label={t('loading')} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} colors={[colors.primary]} />
          }
        >
          {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

          {tab === 'BOOKS' ? (
            books.length === 0 ? (
              <EmptyState icon="book-outline" title={t('noData')} />
            ) : (
              books.map((b) => (
                <Card key={b.id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.title}>{b.title}</Text>
                      <Text style={styles.sub}>{b.author}</Text>
                    </View>
                    <Badge
                      label={`${b.availableCopies}/${b.totalCopies}`}
                      bg={b.availableCopies > 0 ? colors.successBg : colors.dangerBg}
                      fg={b.availableCopies > 0 ? colors.success : colors.danger}
                    />
                  </View>
                  <View style={styles.metaRow}>
                    {b.category?.name ? <Text style={styles.meta}>{b.category.name}</Text> : null}
                    {b.shelfNo ? <Text style={styles.meta}>Shelf {b.shelfNo}</Text> : null}
                    {b.isbn ? <Text style={styles.meta}>ISBN {b.isbn}</Text> : null}
                  </View>
                </Card>
              ))
            )
          ) : visibleIssues.length === 0 ? (
            <EmptyState icon="library-outline" title={t('noData')} />
          ) : (
            visibleIssues.map((iss) => {
              const displayStatus = iss.displayStatus ?? iss.status;
              const borrower =
                iss.borrowerType === 'STUDENT'
                  ? `${iss.student?.fullName ?? 'Student'} (${iss.student?.grNo ?? ''})`
                  : `${iss.staff?.fullName ?? 'Staff'} (${iss.staff?.employeeCode ?? ''})`;
              return (
                <Card key={iss.id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.title}>{iss.book.title}</Text>
                      <Text style={styles.sub}>{borrower}</Text>
                    </View>
                    <Badge label={displayStatus} status={displayStatus} />
                  </View>
                  <View style={styles.metaRow}>
                    <Text style={styles.meta}>Issued: {formatDate(iss.issuedAt)}</Text>
                    <Text style={styles.meta}>Due: {formatDate(iss.dueDate)}</Text>
                    {(iss.estimatedFineInr ?? 0) > 0 ? (
                      <Text style={[styles.meta, { color: colors.danger, fontWeight: '700' }]}>
                        Fine: {formatINR(iss.estimatedFineInr)}
                      </Text>
                    ) : null}
                  </View>
                  {canManageLibrary && iss.status !== 'RETURNED' ? (
                    <Button
                      title={t('returnBook')}
                      size="sm"
                      variant="secondary"
                      icon="return-down-back-outline"
                      loading={returningId === iss.id}
                      onPress={() => void handleReturn(iss)}
                      style={{ marginTop: spacing.sm, alignSelf: 'flex-start' }}
                    />
                  ) : null}
                </Card>
              );
            })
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
  title: { fontSize: 15, fontWeight: '700', color: colors.text },
  sub: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: spacing.sm },
  meta: { fontSize: 12, color: colors.textMuted },
});
