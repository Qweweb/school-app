import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { useDialog } from '../../context/DialogContext';
import { useStudentData } from './StudentHomeScreen';
import { apiRequest, uploadHomeworkFile } from '../../lib/api';
import { formatDate } from '../../lib/format';
import type { HomeworkItem } from '../../types';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingView,
  ModalSheet,
  TextField,
} from '../../components/ui';
import { colors, radius, spacing } from '../../theme';

const MAX_HOMEWORK_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_HOMEWORK_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
]);

interface PickedFile {
  uri: string;
  name: string;
  mimeType: string;
  sizeBytes?: number | null;
}

function normalizeMimeType(rawMime: string | null | undefined, fileName: string): string {
  const cleaned = (rawMime ?? '').split(';')[0].trim().toLowerCase();
  if (cleaned === 'image/jpg') return 'image/jpeg';
  if (cleaned) return cleaned;
  const lowerName = fileName.toLowerCase();
  if (lowerName.endsWith('.pdf')) return 'application/pdf';
  if (lowerName.endsWith('.png')) return 'image/png';
  if (lowerName.endsWith('.webp')) return 'image/webp';
  if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) return 'image/jpeg';
  return '';
}

export const StudentHomeworkScreen: React.FC = () => {
  const { t } = useAuth();
  const dialog = useDialog();
  const { loading, refreshing, error, data, refresh } = useStudentData();
  const [activeHw, setActiveHw] = useState<HomeworkItem | null>(null);
  const [note, setNote] = useState('');
  const [pickedFile, setPickedFile] = useState<PickedFile | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (loading && !data) return <LoadingView label={t('loading')} />;

  const validatePickedFile = (file: PickedFile): boolean => {
    if (!ALLOWED_HOMEWORK_MIMES.has(file.mimeType)) {
      dialog.alert({
        title: 'Unsupported File Type',
        message: 'Only PNG, JPEG, WEBP images and PDF files are allowed.',
        tone: 'warning',
      });
      return false;
    }
    if (file.sizeBytes != null && file.sizeBytes > MAX_HOMEWORK_FILE_BYTES) {
      dialog.alert({
        title: 'File Too Large',
        message: 'Please choose a file that is 5 MB or smaller.',
        tone: 'warning',
      });
      return false;
    }
    return true;
  };

  const pickDoc = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'],
        copyToCacheDirectory: true,
      });
      if (!res.canceled && res.assets[0]) {
        const a = res.assets[0];
        const name = a.name || `homework-${Date.now()}.pdf`;
        const candidate: PickedFile = {
          uri: a.uri,
          name,
          mimeType: normalizeMimeType(a.mimeType, name),
          sizeBytes: a.size ?? null,
        };
        if (validatePickedFile(candidate)) {
          setPickedFile(candidate);
        }
      }
    } catch (err) {
      dialog.alert({
        title: 'Picker Error',
        message: err instanceof Error ? err.message : 'Unable to pick document.',
        tone: 'danger',
      });
    }
  };

  const pickPhoto = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        dialog.alert({
          title: 'Permission Needed',
          message: 'Allow photo library access to upload homework photos.',
          tone: 'warning',
        });
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.75,
      });
      if (!res.canceled && res.assets[0]) {
        const a = res.assets[0];
        const filename = a.fileName || `homework-${Date.now()}.jpg`;
        const candidate: PickedFile = {
          uri: a.uri,
          name: filename,
          mimeType: normalizeMimeType(a.mimeType, filename),
          sizeBytes: a.fileSize ?? null,
        };
        if (validatePickedFile(candidate)) {
          setPickedFile(candidate);
        }
      }
    } catch (err) {
      dialog.alert({
        title: 'Photo Error',
        message: err instanceof Error ? err.message : 'Unable to pick photo.',
        tone: 'danger',
      });
    }
  };

  const handleSubmit = async () => {
    if (!activeHw || !data?.student) return;
    if (!pickedFile && !note.trim()) {
      dialog.alert({
        title: 'Attach Work',
        message: 'Pick a photo/document or write a submission note.',
        tone: 'warning',
      });
      return;
    }
    if (pickedFile && !validatePickedFile(pickedFile)) {
      return;
    }
    setSubmitting(true);
    let uploadedFileId: string | undefined;
    try {
      if (pickedFile) {
        const up = await uploadHomeworkFile({
          studentId: data.student.id,
          lessonId: activeHw.id,
          uri: pickedFile.uri,
          name: pickedFile.name,
          mimeType: pickedFile.mimeType,
        });
        uploadedFileId = up.data.id;
      }
      if (note.trim() || !uploadedFileId) {
        await apiRequest(`/api/v1/elearning/lessons/${activeHw.id}/progress`, {
          method: 'POST',
          body: {
            studentId: data.student.id,
            completed: true,
            submissionText: note.trim() || undefined,
            submissionFileId: uploadedFileId,
          },
        });
      }
      dialog.alert({
        title: 'Homework Submitted',
        message: 'Your homework has been submitted.',
        tone: 'success',
      });
      setActiveHw(null);
      setNote('');
      setPickedFile(null);
      await refresh(true);
    } catch (err) {
      if (uploadedFileId) {
        setPickedFile(null);
        await refresh(true);
        dialog.alert({
          title: 'Partially Submitted',
          message: `File uploaded, but note failed to save: ${
            err instanceof Error ? err.message : t('errorGeneric')
          }`,
          tone: 'warning',
        });
      } else {
        dialog.alert({
          title: 'Upload Failed',
          message: err instanceof Error ? err.message : t('errorGeneric'),
          tone: 'danger',
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const assignments = data?.assignments ?? [];

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void refresh(true)} colors={[colors.primary]} />
        }
      >
        {error ? <ErrorBanner message={error} onRetry={() => void refresh()} /> : null}
        {assignments.length === 0 ? (
          <EmptyState icon="document-text-outline" title={t('noData')} />
        ) : (
          assignments.map((hw) => {
            const st = hw.progress?.status ?? 'PENDING';
            return (
              <Card key={hw.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <Badge label={hw.subject.name} bg={colors.primarySoft} fg={colors.primaryDark} />
                  <Badge label={st} status={st} />
                </View>
                <Text style={styles.title}>{hw.title}</Text>
                {hw.description ? <Text style={styles.desc}>{hw.description}</Text> : null}
                <Text style={styles.meta}>
                  {hw.lessonType} {hw.dueDate ? `· Due ${formatDate(hw.dueDate)}` : ''}
                </Text>
                {hw.progress?.submissionFile?.originalName ? (
                  <View style={styles.fileChip}>
                    <Ionicons name="attach" size={14} color={colors.primaryDark} />
                    <Text style={styles.fileChipText} numberOfLines={1}>
                      {hw.progress.submissionFile.originalName}
                    </Text>
                  </View>
                ) : null}
                {hw.progress?.grade ? (
                  <Text style={styles.gradeText}>
                    {t('grade')}: {hw.progress.grade}
                    {hw.progress.feedback ? ` — ${hw.progress.feedback}` : ''}
                  </Text>
                ) : null}
                <Button
                  title={hw.progress?.completed ? 'Resubmit Work' : t('uploadHomework')}
                  size="sm"
                  variant={hw.progress?.completed ? 'secondary' : 'primary'}
                  icon="cloud-upload-outline"
                  onPress={() => {
                    setNote(hw.progress?.submissionText ?? '');
                    setPickedFile(null);
                    setActiveHw(hw);
                  }}
                  style={{ marginTop: spacing.md, alignSelf: 'flex-start' }}
                />
              </Card>
            );
          })
        )}
      </ScrollView>

      <ModalSheet
        visible={Boolean(activeHw)}
        title={activeHw?.title ?? t('uploadHomework')}
        onClose={() => setActiveHw(null)}
      >
        <View style={styles.pickerRow}>
          <Button
            title={t('pickPhoto')}
            variant="secondary"
            icon="image-outline"
            size="sm"
            onPress={() => void pickPhoto()}
            style={{ flex: 1 }}
          />
          <Button
            title={t('pickDocument')}
            variant="secondary"
            icon="document-attach-outline"
            size="sm"
            onPress={() => void pickDoc()}
            style={{ flex: 1 }}
          />
        </View>

        {pickedFile ? (
          <View style={styles.pickedBox}>
            <Ionicons name="checkmark-circle" size={18} color={colors.success} />
            <Text style={styles.pickedName} numberOfLines={1}>{pickedFile.name}</Text>
          </View>
        ) : null}

        <TextField
          label={t('submissionNote')}
          value={note}
          onChangeText={setNote}
          placeholder="Write summary or notes for your teacher…"
          multiline
          containerStyle={{ marginTop: spacing.md }}
        />

        <Button
          title={t('submitWork')}
          onPress={() => void handleSubmit()}
          loading={submitting}
          icon="send-outline"
          style={{ marginTop: spacing.lg }}
        />
      </ModalSheet>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: 32, flexGrow: 1 },
  card: { marginBottom: spacing.md },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 16, fontWeight: '700', color: colors.text, marginTop: 6 },
  desc: { fontSize: 13, color: colors.textSecondary, marginTop: 4, lineHeight: 19 },
  meta: { fontSize: 12, color: colors.textMuted, marginTop: 4 },
  fileChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.sm,
    marginTop: spacing.sm,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  fileChipText: { fontSize: 12, color: colors.primaryDark, fontWeight: '600' },
  gradeText: { fontSize: 13, color: colors.success, fontWeight: '700', marginTop: 6 },
  pickerRow: { flexDirection: 'row', gap: spacing.sm },
  pickedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: spacing.md,
    padding: spacing.sm,
    backgroundColor: colors.successBg,
    borderRadius: radius.md,
  },
  pickedName: { flex: 1, fontSize: 13, fontWeight: '600', color: colors.success },
});
