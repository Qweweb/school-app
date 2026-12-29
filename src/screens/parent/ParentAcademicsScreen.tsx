import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useDialog } from '../../context/DialogContext';
import { useParentData } from '../../context/ParentContext';
import { apiRequest } from '../../lib/api';
import { formatDate, openPhoneCall } from '../../lib/format';
import type { ReportCardResponse } from '../../types';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  FilterChips,
  InfoRow,
  LoadingView,
  ModalSheet,
} from '../../components/ui';
import { colors, spacing } from '../../theme';

type SubTab = 'HOMEWORK' | 'SYLLABUS' | 'REPORTS' | 'LIBRARY' | 'TRANSPORT';

export const ParentAcademicsScreen: React.FC = () => {
  const { t } = useAuth();
  const dialog = useDialog();
  const { loading, refreshing, selectedChild, refresh } = useParentData();
  const [subTab, setSubTab] = useState<SubTab>('HOMEWORK');
  const [reportCard, setReportCard] = useState<ReportCardResponse | null>(null);
  const [reportLoading, setReportLoading] = useState(false);

  if (loading && !selectedChild) return <LoadingView label={t('loading')} />;
  if (!selectedChild) return <EmptyState icon="book-outline" title={t('noData')} />;

  const openReport = async (examId: string) => {
    setReportLoading(true);
    try {
      const res = await apiRequest<ReportCardResponse>(
        `/api/v1/exams/report-card/${examId}/${selectedChild.id}`
      );
      setReportCard(res);
    } catch (err) {
      setReportCard(null);
      dialog.alert({
        title: 'Report Card Error',
        message: err instanceof Error ? err.message : t('errorGeneric'),
        tone: 'danger',
      });
    } finally {
      setReportLoading(false);
    }
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <FilterChips<SubTab>
          selected={subTab}
          onSelect={setSubTab}
          items={[
            { key: 'HOMEWORK', label: t('homework') },
            { key: 'SYLLABUS', label: t('syllabus') },
            { key: 'REPORTS', label: t('reportCards') },
            { key: 'LIBRARY', label: t('library') },
            { key: 'TRANSPORT', label: t('transport') },
          ]}
        />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void refresh(true)} colors={[colors.primary]} />
        }
      >
        {subTab === 'HOMEWORK' ? (
          selectedChild.homework.length === 0 ? (
            <EmptyState icon="document-text-outline" title={t('noData')} />
          ) : (
            selectedChild.homework.map((hw) => {
              const st = hw.progress?.status ?? 'PENDING';
              return (
                <Card key={hw.id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Badge label={hw.subject.name} bg={colors.primarySoft} fg={colors.primaryDark} />
                    <Badge label={st} status={st} />
                  </View>
                  <Text style={styles.title}>{hw.title}</Text>
                  <Text style={styles.meta}>
                    {hw.lessonType} {hw.dueDate ? `· Due ${formatDate(hw.dueDate)}` : ''}
                  </Text>
                  {hw.progress?.grade ? (
                    <Text style={styles.gradeText}>
                      {t('grade')}: {hw.progress.grade}
                      {hw.progress.feedback ? ` — ${hw.progress.feedback}` : ''}
                    </Text>
                  ) : null}
                </Card>
              );
            })
          )
        ) : subTab === 'SYLLABUS' ? (
          selectedChild.syllabus.length === 0 ? (
            <EmptyState icon="list-outline" title={t('noData')} />
          ) : (
            selectedChild.syllabus.map((s) => (
              <Card key={s.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <Badge label={`${s.subject.name} · ${s.term}`} bg={colors.infoBg} fg={colors.info} />
                  <Badge label={s.status} status={s.status} />
                </View>
                <Text style={styles.title}>{s.title}</Text>
                {s.description ? <Text style={styles.body}>{s.description}</Text> : null}
                {s.targetDate ? <Text style={styles.meta}>Target: {formatDate(s.targetDate)}</Text> : null}
              </Card>
            ))
          )
        ) : subTab === 'REPORTS' ? (
          selectedChild.reportCards.length === 0 ? (
            <EmptyState icon="ribbon-outline" title={t('noData')} />
          ) : (
            selectedChild.reportCards.map((rc) => (
              <Card key={rc.examId} style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>{rc.examName}</Text>
                    <Text style={styles.meta}>
                      {rc.term} · {rc.academicYear} · {rc.subjectsCount} subjects
                    </Text>
                  </View>
                  <Badge label={rc.grade} bg={colors.primaryLight} fg={colors.primaryDark} />
                </View>
                <View style={styles.scoreRow}>
                  <Text style={styles.scoreBig}>
                    {rc.obtained} / {rc.max} ({rc.percentage != null ? `${rc.percentage}%` : '—'})
                  </Text>
                  <Text style={styles.meta}>{rc.remark}</Text>
                </View>
                <Button
                  title="View Marksheet"
                  size="sm"
                  variant="secondary"
                  loading={reportLoading}
                  onPress={() => void openReport(rc.examId)}
                  style={{ marginTop: spacing.sm, alignSelf: 'flex-start' }}
                />
              </Card>
            ))
          )
        ) : subTab === 'LIBRARY' ? (
          selectedChild.bookIssues.length === 0 ? (
            <EmptyState icon="library-outline" title={t('noData')} />
          ) : (
            selectedChild.bookIssues.map((iss) => (
              <Card key={iss.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.title}>{iss.book.title}</Text>
                  <Badge label={iss.status} status={iss.status} />
                </View>
                <Text style={styles.meta}>{iss.book.author}</Text>
                <Text style={styles.meta}>
                  Issued {formatDate(iss.issuedAt)} · Due {formatDate(iss.dueDate)}
                </Text>
              </Card>
            ))
          )
        ) : !selectedChild.transport ? (
          <EmptyState icon="bus-outline" title="No transport assigned" />
        ) : (
          <Card>
            <Text style={styles.title}>{selectedChild.transport.route.name}</Text>
            <InfoRow label="Morning" value={selectedChild.transport.route.morningTime} />
            <InfoRow label="Afternoon" value={selectedChild.transport.route.afternoonTime} />
            <InfoRow label="Stop" value={selectedChild.transport.stop?.name} />
            <InfoRow
              label="Pickup / Drop"
              value={
                selectedChild.transport.stop
                  ? `${selectedChild.transport.stop.pickupTime} / ${selectedChild.transport.stop.dropTime}`
                  : undefined
              }
            />
            <InfoRow label="Vehicle" value={selectedChild.transport.route.vehicle?.vehicleNo} />
            <InfoRow label="Driver" value={selectedChild.transport.route.vehicle?.driverName} />
            {selectedChild.transport.route.vehicle?.driverPhone ? (
              <Button
                title={`${t('call')} Driver`}
                icon="call-outline"
                variant="secondary"
                onPress={() => void openPhoneCall(selectedChild.transport?.route.vehicle?.driverPhone)}
                style={{ marginTop: spacing.md }}
              />
            ) : null}
          </Card>
        )}
      </ScrollView>

      <ModalSheet
        visible={Boolean(reportCard)}
        title={reportCard?.exam.name ?? 'Report Card'}
        onClose={() => setReportCard(null)}
      >
        {reportCard ? (
          <View>
            <InfoRow label="Student" value={`${reportCard.student.fullName} (${reportCard.student.grNo})`} />
            <InfoRow label="Total" value={`${reportCard.summary.totalObtained} / ${reportCard.summary.totalMax}`} />
            <InfoRow
              label="Percentage"
              value={
                reportCard.summary.percentage != null
                  ? `${reportCard.summary.percentage}% (${reportCard.summary.grade})`
                  : `— (${reportCard.summary.grade})`
              }
            />
            {reportCard.summary.rank != null ? (
              <InfoRow
                label="Class Rank"
                value={`#${reportCard.summary.rank} of ${reportCard.summary.classSize}`}
              />
            ) : (
              <InfoRow label="Class Rank" value="—" />
            )}
            <View style={{ marginTop: spacing.md }}>
              {reportCard.subjects.map((sub) => (
                <View key={sub.subjectCode} style={styles.markRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.markSub}>{sub.subjectName}</Text>
                    <Text style={styles.meta}>Pass: {sub.passingMarks} / Max: {sub.maxMarks}</Text>
                  </View>
                  <Text style={styles.markVal}>
                    {sub.isAbsent ? 'AB' : sub.marksObtained} ({sub.grade})
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </ModalSheet>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: 4 },
  content: { padding: spacing.lg, paddingBottom: 32, flexGrow: 1 },
  card: { marginBottom: spacing.md },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  title: { fontSize: 15.5, fontWeight: '700', color: colors.text, marginTop: 6 },
  body: { fontSize: 13, color: colors.textSecondary, marginTop: 4, lineHeight: 19 },
  meta: { fontSize: 12.5, color: colors.textMuted, marginTop: 3 },
  gradeText: { fontSize: 13, color: colors.success, fontWeight: '700', marginTop: 6 },
  scoreRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.sm },
  scoreBig: { fontSize: 16, fontWeight: '800', color: colors.text },
  markRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceAlt,
  },
  markSub: { fontSize: 14, fontWeight: '600', color: colors.text },
  markVal: { fontSize: 14, fontWeight: '800', color: colors.primaryDark },
});
