import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useParentData } from '../../context/ParentContext';
import { formatDate, formatINR } from '../../lib/format';
import type { FeeInvoiceRecord } from '../../types';
import {
  Badge,
  Card,
  EmptyState,
  FilterChips,
  InfoRow,
  LoadingView,
  ModalSheet,
} from '../../components/ui';
import { colors, spacing } from '../../theme';

type Filter = 'ALL' | 'DUE' | 'PAID';

export const ParentFeesScreen: React.FC = () => {
  const { t } = useAuth();
  const { loading, refreshing, selectedChild, refresh } = useParentData();
  const [filter, setFilter] = useState<Filter>('ALL');
  const [selectedInv, setSelectedInv] = useState<FeeInvoiceRecord | null>(null);

  if (loading && !selectedChild) return <LoadingView label={t('loading')} />;
  if (!selectedChild) return <EmptyState icon="wallet-outline" title={t('noData')} />;

  const invoices = selectedChild.feeInvoices.filter((inv) => {
    if (filter === 'PAID') return inv.status === 'PAID';
    if (filter === 'DUE') return inv.status !== 'PAID';
    return true;
  });

  const totalDue = selectedChild.feeInvoices.reduce(
    (s, i) => s + Math.max(0, i.totalInr - i.paidInr),
    0
  );
  const totalPaid = selectedChild.feeInvoices.reduce((s, i) => s + i.paidInr, 0);

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.summaryRow}>
          <View style={styles.summaryBox}>
            <Text style={styles.summaryLabel}>{t('paid')}</Text>
            <Text style={[styles.summaryVal, { color: colors.success }]}>{formatINR(totalPaid)}</Text>
          </View>
          <View style={styles.summaryBox}>
            <Text style={styles.summaryLabel}>{t('pending')}</Text>
            <Text style={[styles.summaryVal, { color: totalDue > 0 ? colors.danger : colors.success }]}>
              {formatINR(totalDue)}
            </Text>
          </View>
        </View>
        <FilterChips<Filter>
          selected={filter}
          onSelect={setFilter}
          items={[
            { key: 'ALL', label: t('all') },
            { key: 'DUE', label: t('pending') },
            { key: 'PAID', label: t('paid') },
          ]}
        />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void refresh(true)} colors={[colors.primary]} />
        }
      >
        {invoices.length === 0 ? (
          <EmptyState icon="receipt-outline" title={t('noInvoices')} />
        ) : (
          invoices.map((inv) => {
            const due = Math.max(0, inv.totalInr - inv.paidInr);
            return (
              <Card key={inv.id} style={styles.card} onPress={() => setSelectedInv(inv)}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>{inv.title}</Text>
                    <Text style={styles.meta}>
                      {inv.invoiceNo} · Due {formatDate(inv.dueDate)}
                    </Text>
                  </View>
                  <Badge label={inv.status} status={inv.status} />
                </View>
                <View style={styles.amountsRow}>
                  <Text style={styles.amtText}>Total: {formatINR(inv.totalInr)}</Text>
                  <Text style={[styles.amtText, { color: colors.success }]}>
                    Paid: {formatINR(inv.paidInr)}
                  </Text>
                  <Text style={[styles.amtText, { color: due > 0 ? colors.danger : colors.textMuted }]}>
                    Due: {formatINR(due)}
                  </Text>
                </View>
              </Card>
            );
          })
        )}
      </ScrollView>

      <ModalSheet
        visible={Boolean(selectedInv)}
        title={t('receiptDetails')}
        onClose={() => setSelectedInv(null)}
      >
        {selectedInv ? (
          <View>
            <InfoRow label="Invoice No." value={selectedInv.invoiceNo} />
            <InfoRow label="Title" value={selectedInv.title} />
            <InfoRow label="Status" value={selectedInv.status} />
            <InfoRow label="Due Date" value={formatDate(selectedInv.dueDate)} />
            <InfoRow label="Total" value={formatINR(selectedInv.totalInr)} />
            <InfoRow label="Paid" value={formatINR(selectedInv.paidInr)} />
            <InfoRow label="Balance" value={formatINR(Math.max(0, selectedInv.totalInr - selectedInv.paidInr))} />
            {selectedInv.payments.length > 0 ? (
              <View style={{ marginTop: spacing.md }}>
                <Text style={styles.sectionSub}>Receipts</Text>
                {selectedInv.payments.map((p) => (
                  <View key={p.id} style={styles.receiptBox}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.receiptNo}>{p.receiptNo}</Text>
                      {p.amountInr != null ? (
                        <Text style={styles.receiptAmt}>{formatINR(p.amountInr)}</Text>
                      ) : null}
                    </View>
                    <Text style={styles.meta}>
                      {p.method} · {formatDate(p.paidAt)}
                    </Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={[styles.meta, { marginTop: spacing.md }]}>
                No payments recorded yet. Please pay at the school fee counter.
              </Text>
            )}
          </View>
        ) : null}
      </ModalSheet>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: 4 },
  summaryRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  summaryBox: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  summaryLabel: { fontSize: 11.5, fontWeight: '600', color: colors.textMuted },
  summaryVal: { fontSize: 18, fontWeight: '800', marginTop: 2 },
  content: { padding: spacing.lg, paddingBottom: 32, flexGrow: 1 },
  card: { marginBottom: spacing.md },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  title: { fontSize: 15, fontWeight: '700', color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  amountsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.surfaceAlt,
  },
  amtText: { fontSize: 12.5, fontWeight: '700', color: colors.textSecondary },
  sectionSub: { fontSize: 13, fontWeight: '700', color: colors.text, marginBottom: 6 },
  receiptBox: {
    backgroundColor: colors.primarySoft,
    borderRadius: 10,
    padding: spacing.md,
    marginBottom: spacing.xs,
  },
  receiptNo: { fontSize: 14, fontWeight: '800', color: colors.primaryDark },
  receiptAmt: { fontSize: 14, fontWeight: '800', color: colors.success },
});
