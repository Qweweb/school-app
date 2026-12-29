import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useParentData } from '../../context/ParentContext';
import { formatDate, formatINR, openPhoneCall } from '../../lib/format';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  InfoBanner,
  KpiTile,
  LoadingView,
  SectionTitle,
} from '../../components/ui';
import { colors, radius, spacing } from '../../theme';

export const ParentHomeScreen: React.FC = () => {
  const { user, t } = useAuth();
  const {
    loading,
    refreshing,
    error,
    childrenList,
    selectedChild,
    selectChild,
    isPreview,
    notices,
    events,
    refresh,
  } = useParentData();

  if (loading && !selectedChild) return <LoadingView label={t('loading')} />;

  if (!selectedChild) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={{ flexGrow: 1 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void refresh(true)} colors={[colors.primary]} />
        }
      >
        {error ? <View style={{ padding: spacing.lg }}><ErrorBanner message={error} onRetry={() => void refresh()} /></View> : null}
        <EmptyState icon="people-outline" title="No linked children found" subtitle="Contact the school office to link your child." />
      </ScrollView>
    );
  }

  const pendingFees = selectedChild.feeInvoices
    .filter((inv) => inv.status !== 'PAID' && inv.status !== 'CANCELLED')
    .reduce((sum, inv) => sum + Math.max(0, inv.totalInr - inv.paidInr), 0);

  const pendingHomework = selectedChild.homework.filter(
    (hw) => !hw.progress || hw.progress.status === 'PENDING'
  ).length;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => void refresh(true)} colors={[colors.primary]} />
      }
    >
      {error ? <ErrorBanner message={error} onRetry={() => void refresh()} /> : null}
      {isPreview ? <InfoBanner message={t('previewMode')} /> : null}

      <Text style={styles.greeting}>
        {t('welcomeBack')}, {user?.fullName.split(' ')[0]}
      </Text>

      {childrenList.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.switcherRow}>
          {childrenList.map((child) => {
            const active = child.id === selectedChild.id;
            return (
              <TouchableOpacity
                key={child.id}
                onPress={() => selectChild(child.id)}
                activeOpacity={0.8}
                style={[styles.childPill, active ? styles.childPillActive : null]}
              >
                <Text style={[styles.childPillName, active ? styles.childPillNameActive : null]}>
                  {child.fullName}
                </Text>
                <Text style={[styles.childPillMeta, active ? styles.childPillMetaActive : null]}>
                  {child.schoolClass.name}-{child.section.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      ) : null}

      <Card style={styles.heroCard}>
        <View style={styles.heroTop}>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroName}>{selectedChild.fullName}</Text>
            <Text style={styles.heroSub}>
              {selectedChild.schoolClass.name} – {selectedChild.section.name} · GR {selectedChild.grNo}
            </Text>
          </View>
          {selectedChild.rollNo ? (
            <Badge label={`Roll ${selectedChild.rollNo}`} bg={colors.primaryLight} fg={colors.primaryDark} />
          ) : null}
        </View>

        {selectedChild.section.classTeacher ? (
          <View style={styles.teacherRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.teacherLabel}>{t('classTeacher')}</Text>
              <Text style={styles.teacherName}>{selectedChild.section.classTeacher.fullName}</Text>
            </View>
            {selectedChild.section.classTeacher.phone ? (
              <Button
                title={t('call')}
                size="sm"
                variant="secondary"
                icon="call-outline"
                onPress={() => void openPhoneCall(selectedChild.section.classTeacher?.phone)}
              />
            ) : null}
          </View>
        ) : null}
      </Card>

      <View style={styles.kpiGrid}>
        <KpiTile
          label={t('attendance')}
          value={
            selectedChild.attendanceSummary.percentage != null
              ? `${selectedChild.attendanceSummary.percentage}%`
              : '—'
          }
          sublabel={`${selectedChild.attendanceSummary.present}/${selectedChild.attendanceSummary.total} days`}
          icon="checkmark-circle-outline"
          tint={
            selectedChild.attendanceSummary.percentage == null
              ? colors.textMuted
              : selectedChild.attendanceSummary.percentage >= 75
              ? colors.success
              : colors.danger
          }
          tintBg={
            selectedChild.attendanceSummary.percentage == null
              ? colors.surfaceAlt
              : selectedChild.attendanceSummary.percentage >= 75
              ? colors.successBg
              : colors.dangerBg
          }
        />
        <KpiTile
          label={t('pending')}
          value={formatINR(pendingFees)}
          icon="wallet-outline"
          tint={pendingFees > 0 ? colors.warning : colors.success}
          tintBg={pendingFees > 0 ? colors.warningBg : colors.successBg}
        />
        <KpiTile
          label={t('homework')}
          value={pendingHomework}
          sublabel="pending"
          icon="book-outline"
          tint={colors.info}
          tintBg={colors.infoBg}
        />
        <KpiTile
          label={t('reportCards')}
          value={selectedChild.reportCards.length}
          sublabel="published"
          icon="ribbon-outline"
          tint={colors.primary}
          tintBg={colors.primarySoft}
        />
      </View>

      <SectionTitle title={t('todayRoutine')} />
      {selectedChild.section.timetableSlots.length === 0 ? (
        <Card><Text style={styles.muted}>No timetable slots published yet.</Text></Card>
      ) : (
        <Card>
          {selectedChild.section.timetableSlots.slice(0, 6).map((slot) => (
            <View key={slot.id} style={styles.slotRow}>
              <View style={styles.slotPeriod}>
                <Text style={styles.slotPeriodText}>{slot.dayOfWeek} P{slot.periodNo}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.slotSub}>{slot.subject.name}</Text>
                <Text style={styles.muted}>
                  {slot.startTime}–{slot.endTime}
                  {slot.teacher?.fullName ? ` · ${slot.teacher.fullName}` : ''}
                </Text>
              </View>
            </View>
          ))}
        </Card>
      )}

      {notices.length > 0 ? (
        <>
          <SectionTitle title={t('notices')} />
          {notices.slice(0, 3).map((n) => (
            <Card key={n.id} style={styles.itemCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.itemTitle} numberOfLines={1}>{n.title}</Text>
                <Text style={styles.muted}>{formatDate(n.publishedAt)}</Text>
              </View>
              <Text style={styles.itemBody} numberOfLines={2}>{n.body}</Text>
            </Card>
          ))}
        </>
      ) : null}

      {events.length > 0 ? (
        <>
          <SectionTitle title={t('events')} />
          {events.slice(0, 3).map((ev) => (
            <Card key={ev.id} style={styles.itemCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.itemTitle} numberOfLines={1}>{ev.title}</Text>
                <Badge label={formatDate(ev.startDate)} bg={colors.infoBg} fg={colors.info} />
              </View>
              {ev.location ? <Text style={styles.muted}>{ev.location}</Text> : null}
            </Card>
          ))}
        </>
      ) : null}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: 32 },
  greeting: { fontSize: 20, fontWeight: '800', color: colors.text, marginBottom: spacing.sm },
  switcherRow: { gap: 8, paddingBottom: spacing.md },
  childPill: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  childPillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  childPillName: { fontSize: 13.5, fontWeight: '700', color: colors.text },
  childPillNameActive: { color: '#FFFFFF' },
  childPillMeta: { fontSize: 11, color: colors.textMuted, marginTop: 1 },
  childPillMetaActive: { color: colors.primaryLight },
  heroCard: { borderLeftWidth: 4, borderLeftColor: colors.primary, marginBottom: spacing.md },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  heroName: { fontSize: 19, fontWeight: '800', color: colors.text },
  heroSub: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  teacherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.surfaceAlt,
  },
  teacherLabel: { fontSize: 11, color: colors.textMuted, fontWeight: '600', textTransform: 'uppercase' },
  teacherName: { fontSize: 14, fontWeight: '700', color: colors.text },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  slotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.bg,
  },
  slotPeriod: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.sm,
  },
  slotPeriodText: { fontSize: 11, fontWeight: '700', color: colors.primaryDark },
  slotSub: { fontSize: 14, fontWeight: '600', color: colors.text },
  itemCard: { marginBottom: spacing.sm },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  itemTitle: { flex: 1, fontSize: 14.5, fontWeight: '700', color: colors.text },
  itemBody: { fontSize: 13, color: colors.textSecondary, marginTop: 4, lineHeight: 19 },
  muted: { fontSize: 12.5, color: colors.textMuted },
});
