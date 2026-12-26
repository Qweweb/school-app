import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { Button, Card, ErrorBanner, TextField } from '../../components/ui';
import { colors, radius, spacing } from '../../theme';

type AuthStackParamList = {
  Login: undefined;
  ForgotPassword: { initialEmail?: string } | undefined;
};

type Props = NativeStackScreenProps<AuthStackParamList, 'ForgotPassword'>;

export const ForgotPasswordScreen: React.FC<Props> = ({ navigation, route }) => {
  const { t } = useAuth();
  const [email, setEmail] = useState(route.params?.initialEmail ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async () => {
    setError(null);
    setSuccessMsg(null);
    if (!email.trim()) {
      setError('Please enter your registered email address.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<{ ok: boolean; message: string }>('/api/v1/auth/forgot-password', {
        method: 'POST',
        body: { email: email.trim().toLowerCase() },
        skipAuth: true,
      });
      setSuccessMsg(
        res.message ||
          'If an active account exists with that email, a password reset link has been sent.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : t('errorGeneric'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.iconCircle}>
            <Ionicons name="key-outline" size={32} color={colors.primary} />
          </View>
          <Text style={styles.title}>{t('forgotPassword')}</Text>
          <Text style={styles.subtitle}>{t('resetSubtitle')}</Text>

          <Card style={styles.card}>
            {error ? <ErrorBanner message={error} /> : null}
            {successMsg ? (
              <View style={styles.successBox}>
                <Ionicons name="checkmark-circle" size={20} color={colors.success} />
                <Text style={styles.successText}>{successMsg}</Text>
              </View>
            ) : null}

            <TextField
              label={t('email')}
              value={email}
              onChangeText={setEmail}
              placeholder="name@school.edu.in"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />

            <Button
              title={t('sendResetLink')}
              onPress={() => void handleSubmit()}
              loading={loading}
              icon="mail-outline"
              style={{ marginTop: spacing.lg }}
            />

            <Button
              title={t('backToLogin')}
              variant="ghost"
              onPress={() => navigation.goBack()}
              style={{ marginTop: spacing.sm }}
            />
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, justifyContent: 'center', flexGrow: 1 },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: spacing.md,
  },
  title: { fontSize: 22, fontWeight: '800', color: colors.text, textAlign: 'center' },
  subtitle: {
    fontSize: 14,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: spacing.xl,
  },
  card: { padding: spacing.xl },
  successBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: colors.successBg,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    alignItems: 'flex-start',
  },
  successText: { flex: 1, fontSize: 13, color: colors.success, fontWeight: '500', lineHeight: 19 },
});
