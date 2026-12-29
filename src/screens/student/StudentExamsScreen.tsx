import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useDialog } from '../../context/DialogContext';
import { useStudentData } from './StudentHomeScreen';
import { apiRequest } from '../../lib/api';
import { formatDate } from '../../lib/format';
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

type Tab = 'EXAMS' | 'LIBRARY';

export const StudentExamsScreen: React.FC = () => {
  const { t } = useAuth();
  const dialog = useDialog();
  const { loading, refreshing, data, refresh } = useStudentData();
  const [tab, setTab] = useState<Tab>('EXAMS');
  const [report, setReport] = useState<ReportCardResponse | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);

  if (loading && !data) return <LoadingView label={t('loading')} />;

  const openReport = async (examId: string) => {
    if (!data?.student) return;
    setLoadingReport(true);
    try {
      const res = await apiRequest<ReportCardResponse>(
        `/api/v1/exams/report-card/${examId}/${data.student.id}`
      );
      setReport(res);
    } catch (err) {
      setReport(null);
      dialog.alert({
        title: 'Report Card Error',
        message: err instanceof Error ? err.message : t('errorGeneric'),
        tone: 'danger',
      });
    } finally {
      setLoadingReport(false);
    }
  };

  const exams = data?.exams ?? [];
  const books = data?.library ?? [];

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <FilterChips<Tab>
          selected={tab}
          onSelect={setTab}
          items={[
            { key: 'EXAMS', label: `${t('tabExams')} (${exams.length})` },
            { key: 'LIBRARY', label: `${t('library')} (${books.length})` },
          ]}
        />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void refresh(true)} colors={[colors.primary]} />
        }
      >
        {tab === 'EXAMS' ? (
          exams.length === 0 ? (
            <EmptyState icon="ribbon-outline" title={t('noData')} />
          ) : (
            exams.map((ex) => (
              <Card key={ex.examId} style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>{ex.name}</Text>
                    <Text style={styles.meta}>
                      {ex.term} · {ex.academicYear}
                    </Text>
                  </View>
                  {ex.hasMarks ? (
                    <Badge
                      label={
                        ex.percentage != null
                          ? `${ex.percentage}% (${ex.grade})`
                          : `— (${ex.grade})`
                      }
                      bg={colors.primaryLight}
                      fg={colors.primaryDark}
                    />
                  ) : (
                    <Badge label="UPCOMING" status="SCHEDULED" />
                  )}
                </View>

                {ex.schedules.length > 0 ? (
                  <View style={styles.schedWrap}>
                    {ex.schedules.map((sc, idx) => (
                      <View key={idx} style={styles.schedRow}>
                        <Text style={styles.schedSub}>{sc.subject}</Text>
                        <Text style={styles.meta}>
                          {formatDate(sc.examDate)} · {sc.startTime}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                {ex.hasMarks ? (
                  <Button
                    title="View Report Card"
                    size="sm"
                    variant="secondary"
                    loading={loadingReport}
                    onPress={() => void openReport(ex.examId)}
                    style={{ marginTop: spacing.sm, alignSelf: 'flex-start' }}
                  />
                ) : null}
              </Card>
            ))
          )
        ) : books.length === 0 ? (
          <EmptyState icon="library-outline" title={t('noData')} />
        ) : (
          books.map((iss) => (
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
        )}
      </ScrollView>

      <ModalSheet
        visible={Boolean(report)}
        title={report?.exam.name ?? 'Report Card'}
        onClose={() => setReport(null)}
      >
        {report ? (
          <View>
            <InfoRow label="Total" value={`${report.summary.totalObtained} / ${report.summary.totalMax}`} />
            <InfoRow
              label="Percentage"
              value={
                report.summary.percentage != null
                  ? `${report.summary.percentage}% (${report.summary.grade})`
                  : `— (${report.summary.grade})`
              }
            />
            {report.summary.rank != null ? (
              <InfoRow
                label="Rank"
                value={`#${report.summary.rank} / ${report.summary.classSize}`}
              />
            ) : (
              <InfoRow label="Rank" value="—" />
            )}
            <View style={{ marginTop: spacing.md }}>
              {report.subjects.map((sub) => (
                <View key={sub.subjectCode} style={styles.markRow}>
                  <Text style={styles.schedSub}>{sub.subjectName}</Text>
                  <Text style={styles.markVal}>
                    {sub.isAbsent ? 'AB' : sub.marksObtained}/{sub.maxMarks} ({sub.grade})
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
  title: { fontSize: 15.5, fontWeight: '700', color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  schedWrap: { marginTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.surfaceAlt, paddingTop: 4 },
  schedRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  schedSub: { fontSize: 13.5, fontWeight: '600', color: colors.text },
  markRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceAlt,
  },
  markVal: { fontSize: 13.5, fontWeight: '700', color: colors.primaryDark },
});
