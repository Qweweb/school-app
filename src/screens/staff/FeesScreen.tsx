import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useDialog } from '../../context/DialogContext';
import { apiRequest } from '../../lib/api';
import { formatDate, formatINR, isValidISODate, openWhatsApp } from '../../lib/format';
import type { FeeInvoiceRecord, FeeInvoicesResponse, PaymentMethod } from '../../types';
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
import { colors, radius, spacing } from '../../theme';

type StatusFilter = '' | 'PENDING' | 'OVERDUE' | 'PARTIAL' | 'PAID';
const METHODS: PaymentMethod[] = ['CASH', 'UPI', 'BANK', 'CHEQUE'];

function generateIdempotencyKey(): string {
  const randA = Math.random().toString(16).slice(2, 10);
  const randB = Math.random().toString(16).slice(2, 10);
  return `fee-${Date.now().toString(36)}-${randA}-${randB}`;
}

export const FeesScreen: React.FC = () => {
  const { t, canCollectFees } = useAuth();
  const dialog = useDialog();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<StatusFilter>('');
  const [invoices, setInvoices] = useState<FeeInvoiceRecord[]>([]);
  const [summary, setSummary] = useState<FeeInvoicesResponse['summary'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Collect payment modal
  const [selectedInv, setSelectedInv] = useState<FeeInvoiceRecord | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [referenceNo, setReferenceNo] = useState('');
  const [chequeBank, setChequeBank] = useState('');
  const [chequeDate, setChequeDate] = useState('');
  const [sendWhatsApp, setSendWhatsApp] = useState(true);
  const [collecting, setCollecting] = useState(false);
  const [remindingId, setRemindingId] = useState<string | null>(null);
  const idempotencyKeyRef = useRef<string | null>(null);

  const resetDraftKey = () => {
    idempotencyKeyRef.current = null;
  };

  const load = useCallback(async (isPull = false) => {
    if (isPull) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (status) params.set('status', status);
      const res = await apiRequest<FeeInvoicesResponse>(
        `/api/v1/finance/invoices${params.toString() ? `?${params.toString()}` : ''}`
      );
      setInvoices(res.data ?? []);
      setSummary(res.summary ?? null);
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

  const openCollect = (inv: FeeInvoiceRecord) => {
    const due = Math.max(0, inv.totalInr - inv.paidInr);
    resetDraftKey();
    setSelectedInv(inv);
    setPayAmount(String(due));
    setMethod('CASH');
    setReferenceNo('');
    setChequeBank('');
    setChequeDate('');
    setSendWhatsApp(true);
  };

  const handleCollect = async () => {
    if (!selectedInv) return;
    const trimmedAmt = payAmount.trim();
    if (!/^\d+$/.test(trimmedAmt)) {
      dialog.alert({
        title: 'Invalid Amount',
        message: 'Enter a whole rupee amount greater than ₹0 (no decimals).',
        tone: 'warning',
      });
      return;
    }
    const amt = Number(trimmedAmt);
    const due = Math.max(0, selectedInv.totalInr - selectedInv.paidInr);
    if (!Number.isSafeInteger(amt) || amt <= 0) {
      dialog.alert({
        title: 'Invalid Amount',
        message: 'Enter a valid whole rupee amount greater than ₹0.',
        tone: 'warning',
      });
      return;
    }
    if (amt > due) {
      dialog.alert({
        title: 'Amount Exceeds Balance',
        message: `Enter an amount up to ${formatINR(due)}.`,
        tone: 'warning',
      });
      return;
    }
    const trimmedChequeDate = chequeDate.trim();
    if (method === 'CHEQUE' && trimmedChequeDate && !isValidISODate(trimmedChequeDate)) {
      dialog.alert({
        title: 'Invalid Cheque Date',
        message: 'Use YYYY-MM-DD format for the cheque date.',
        tone: 'warning',
      });
      return;
    }

    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = generateIdempotencyKey();
    }
    const idempotencyKey = idempotencyKeyRef.current;

    setCollecting(true);
    try {
      const res = await apiRequest<{ ok: boolean; receiptNo: string }>('/api/v1/finance/payments', {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: {
          invoiceId: selectedInv.id,
          amountInr: amt,
          method,
          referenceNo: referenceNo.trim() || undefined,
          chequeBank: method === 'CHEQUE' ? chequeBank.trim() || undefined : undefined,
          chequeDate: method === 'CHEQUE' ? trimmedChequeDate || undefined : undefined,
          sendWhatsApp,
        },
      });
      resetDraftKey();
      dialog.alert({
        title: 'Payment Collected',
        message: `Payment recorded. Receipt No: ${res.receiptNo}`,
        tone: 'success',
      });
      setSelectedInv(null);
      await load(true);
    } catch (err) {
      dialog.alert({
        title: 'Collection Error',
        message: err instanceof Error ? err.message : t('errorGeneric'),
        tone: 'danger',
      });
    } finally {
      setCollecting(false);
    }
  };

  const handleReminder = async (inv: FeeInvoiceRecord) => {
    setRemindingId(inv.id);
    try {
      const res = await apiRequest<{ ok: boolean; sent: number }>('/api/v1/finance/reminders', {
        method: 'POST',
        body: { invoiceIds: [inv.id] },
      });
      if (res.sent > 0) {
        dialog.alert({
          title: 'Reminder Sent',
          message: `WhatsApp fee due reminder queued/sent (${res.sent}).`,
          tone: 'success',
          icon: 'logo-whatsapp',
        });
      } else if (inv.student?.parentWhatsapp) {
        const due = Math.max(0, inv.totalInr - inv.paidInr);
        const parentPhone = inv.student.parentWhatsapp;
        const studentName = inv.student.fullName;
        dialog.confirm({
          title: 'Automated Reminder Not Sent',
          message:
            'No automated WhatsApp reminder was sent (sent: 0). Open WhatsApp to send a manual reminder instead?',
          confirmLabel: 'Open WhatsApp',
          cancelLabel: t('close'),
          tone: 'warning',
          icon: 'logo-whatsapp',
          onConfirm: () =>
            openWhatsApp(
              parentPhone,
              `Fee reminder: ${formatINR(due)} is pending for ${studentName} (${inv.title}, due ${formatDate(inv.dueDate)}).`
            ),
        });
      } else {
        dialog.alert({
          title: 'Reminder Not Sent',
          message: 'No automated WhatsApp reminder was sent (sent: 0), and no parent WhatsApp number is on record.',
          tone: 'warning',
        });
      }
    } catch (err) {
      dialog.alert({
        title: 'Error',
        message: err instanceof Error ? err.message : t('errorGeneric'),
        tone: 'danger',
      });
    } finally {
      setRemindingId(null);
    }
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        {summary ? (
          <View style={styles.summaryRow}>
            <View style={styles.sumBox}>
              <Text style={styles.sumLbl}>{t('totalCollected')}</Text>
              <Text style={[styles.sumVal, { color: colors.success }]}>
                {formatINR(summary.totalCollectedInr)}
              </Text>
            </View>
            <View style={styles.sumBox}>
              <Text style={styles.sumLbl}>{t('totalPending')}</Text>
              <Text style={[styles.sumVal, { color: colors.danger }]}>
                {formatINR(summary.totalPendingInr)}
              </Text>
              <Text style={styles.sumSub}>{summary.overdueCount} overdue</Text>
            </View>
          </View>
        ) : null}
        <SearchBar value={q} onChangeText={setQ} placeholder="Search student, GR, invoice…" />
        <View style={{ marginTop: 4 }}>
          <FilterChips<StatusFilter>
            selected={status}
            onSelect={setStatus}
            items={[
              { key: '', label: t('all') },
              { key: 'PENDING', label: t('pending') },
              { key: 'OVERDUE', label: t('overdue') },
              { key: 'PARTIAL', label: t('partial') },
              { key: 'PAID', label: t('paid') },
            ]}
          />
        </View>
      </View>

      {loading && invoices.length === 0 ? (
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
          {invoices.length === 0 ? (
            <EmptyState icon="receipt-outline" title={t('noInvoices')} />
          ) : (
            invoices.map((inv) => {
              const due = Math.max(0, inv.totalInr - inv.paidInr);
              return (
                <Card key={inv.id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.title}>{inv.student?.fullName ?? inv.title}</Text>
                      <Text style={styles.meta}>
                        {inv.student ? `${inv.student.schoolClass.name}-${inv.student.section.name} · ` : ''}
                        {inv.title}
                      </Text>
                      <Text style={styles.meta}>
                        {inv.invoiceNo} · Due {formatDate(inv.dueDate)}
                      </Text>
                    </View>
                    <Badge label={inv.status} status={inv.status} />
                  </View>

                  <View style={styles.amountsRow}>
                    <Text style={styles.amt}>Total: {formatINR(inv.totalInr)}</Text>
                    <Text style={[styles.amt, { color: colors.success }]}>
                      Paid: {formatINR(inv.paidInr)}
                    </Text>
                    <Text style={[styles.amt, { color: due > 0 ? colors.danger : colors.textMuted }]}>
                      Due: {formatINR(due)}
                    </Text>
                  </View>

                  {canCollectFees && due > 0 ? (
                    <View style={styles.actionsRow}>
                      <Button
                        title={t('collectFee')}
                        size="sm"
                        icon="cash-outline"
                        onPress={() => openCollect(inv)}
                        style={{ flex: 1 }}
                      />
                      <Button
                        title={t('sendReminder')}
                        size="sm"
                        variant="secondary"
                        icon="logo-whatsapp"
                        loading={remindingId === inv.id}
                        onPress={() => void handleReminder(inv)}
                        style={{ flex: 1 }}
                      />
                    </View>
                  ) : null}
                </Card>
              );
            })
          )}
        </ScrollView>
      )}

      <ModalSheet
        visible={Boolean(selectedInv)}
        title={t('collectFee')}
        onClose={() => setSelectedInv(null)}
      >
        {selectedInv ? (
          <View>
            <Text style={styles.modalStudent}>{selectedInv.student?.fullName}</Text>
            <Text style={styles.meta}>
              {selectedInv.title} · Balance:{' '}
              {formatINR(Math.max(0, selectedInv.totalInr - selectedInv.paidInr))}
            </Text>

            <TextField
              label={t('amount')}
              value={payAmount}
              onChangeText={(val) => {
                resetDraftKey();
                setPayAmount(val);
              }}
              keyboardType="number-pad"
              containerStyle={{ marginTop: spacing.md }}
            />

            <Text style={styles.methodLbl}>{t('paymentMethod')}</Text>
            <View style={styles.methodRow}>
              {METHODS.map((m) => {
                const active = method === m;
                return (
                  <TouchableOpacity
                    key={m}
                    onPress={() => {
                      resetDraftKey();
                      setMethod(m);
                    }}
                    style={[styles.methodChip, active ? styles.methodChipActive : null]}
                  >
                    <Text style={[styles.methodText, active ? { color: '#FFFFFF' } : null]}>{m}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TextField
              label={t('referenceNo')}
              value={referenceNo}
              onChangeText={(val) => {
                resetDraftKey();
                setReferenceNo(val);
              }}
              placeholder="UTR / Cheque no."
              containerStyle={{ marginTop: spacing.md }}
            />

            {method === 'CHEQUE' ? (
              <>
                <TextField
                  label="Cheque Bank (optional)"
                  value={chequeBank}
                  onChangeText={(val) => {
                    resetDraftKey();
                    setChequeBank(val);
                  }}
                  placeholder="e.g. State Bank of India"
                  containerStyle={{ marginTop: spacing.md }}
                />
                <TextField
                  label="Cheque Date (YYYY-MM-DD, optional)"
                  value={chequeDate}
                  onChangeText={(val) => {
                    resetDraftKey();
                    setChequeDate(val);
                  }}
                  placeholder="YYYY-MM-DD"
                  containerStyle={{ marginTop: spacing.md }}
                />
              </>
            ) : null}

            <View style={styles.switchRow}>
              <Text style={styles.switchLbl}>{t('sendWaReceipt')}</Text>
              <Switch
                value={sendWhatsApp}
                onValueChange={(val) => {
                  resetDraftKey();
                  setSendWhatsApp(val);
                }}
                trackColor={{ true: colors.primaryLight, false: colors.borderStrong }}
                thumbColor={sendWhatsApp ? colors.primary : '#FFFFFF'}
              />
            </View>

            <Button
              title={t('collectFee')}
              onPress={() => void handleCollect()}
              loading={collecting}
              icon="checkmark-circle-outline"
              style={{ marginTop: spacing.lg }}
            />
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
  sumBox: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sumLbl: { fontSize: 11.5, fontWeight: '600', color: colors.textMuted },
  sumVal: { fontSize: 17, fontWeight: '800', marginTop: 2 },
  sumSub: { fontSize: 11, color: colors.textLight, marginTop: 1 },
  content: { padding: spacing.lg, paddingBottom: 32, flexGrow: 1 },
  card: { marginBottom: spacing.md },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  title: { fontSize: 15.5, fontWeight: '700', color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  amountsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.surfaceAlt,
  },
  amt: { fontSize: 12.5, fontWeight: '700', color: colors.textSecondary },
  actionsRow: { flexDirection: 'row', gap: 8, marginTop: spacing.md },
  modalStudent: { fontSize: 17, fontWeight: '800', color: colors.text },
  methodLbl: { fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginTop: spacing.md, marginBottom: 6 },
  methodRow: { flexDirection: 'row', gap: 8 },
  methodChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    backgroundColor: colors.bg,
  },
  methodChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  methodText: { fontSize: 12.5, fontWeight: '700', color: colors.textSecondary },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  switchLbl: { fontSize: 14, fontWeight: '600', color: colors.textSecondary },
});
