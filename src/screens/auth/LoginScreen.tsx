import React, { useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../../context/AuthContext';
import {
  DEFAULT_API_BASE_URL,
  getApiConfigError,
  isTemporaryStagingUrl,
} from '../../lib/api';
import { Button, Card, ErrorBanner, InfoBanner, TextField } from '../../components/ui';
import appConfig from '../../../app.json';
import { colors, radius, spacing } from '../../theme';

const APP_VERSION = appConfig.expo.version;

type AuthStackParamList = {
  Login: undefined;
  ForgotPassword: { initialEmail?: string } | undefined;
};

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

const IS_DEV_DEMO_ENABLED =
  typeof __DEV__ !== 'undefined' && __DEV__ && process.env.EXPO_PUBLIC_DEMO_MODE === 'true';

const DEV_DEMO_ACCOUNTS: ReadonlyArray<{ label: string; email: string }> = IS_DEV_DEMO_ENABLED
  ? [
      { label: 'Super Admin', email: 'superadmin@smartschools.cloud' },
      { label: 'School Admin', email: 'admin@svm-demo.in' },
      { label: 'Teacher', email: 'teacher@svm-demo.in' },
      { label: 'Accountant', email: 'accountant@svm-demo.in' },
      { label: 'Librarian', email: 'librarian@svm-demo.in' },
      { label: 'Parent', email: 'parent@svm-demo.in' },
      { label: 'Student', email: 'student@svm-demo.in' },
    ]
  : [];

export const LoginScreen: React.FC<Props> = ({ navigation }) => {
  const {
    signIn,
    serverUrl,
    sessionError,
    hasStoredToken,
    refreshSession,
    t,
    locale,
    changeLocale,
  } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showServer, setShowServer] = useState(false);
  const [showDemo, setShowDemo] = useState(false);
  const [customUrl, setCustomUrl] = useState(serverUrl || DEFAULT_API_BASE_URL);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const configError = getApiConfigError();
  const activeBaseUrl = (serverUrl || DEFAULT_API_BASE_URL).replace(/\/+$/, '');
  const onStagingServer = isTemporaryStagingUrl(activeBaseUrl);

  const openPolicyUrl = async (path: '/privacy' | '/terms', label: string) => {
    setError(null);
    const target = `${activeBaseUrl}${path}`;
    let parsed: URL;
    try {
      parsed = new URL(target);
    } catch {
      setError(`${label} link is invalid.`);
      return;
    }
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
      setError(`${label} requires a secure https:// server URL.`);
      return;
    }
    try {
      await Linking.openURL(parsed.toString());
    } catch {
      setError(`Unable to open ${label}. Visit ${parsed.toString()}`);
    }
  };

  const handleLogin = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    setLoading(true);
    try {
      await signIn(email, password, showServer ? customUrl : undefined);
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
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.langRow}>
            <TouchableOpacity
              onPress={() => void changeLocale(locale === 'en' ? 'gu' : 'en')}
              style={styles.langBtn}
              activeOpacity={0.8}
            >
              <Ionicons name="language" size={16} color={colors.primary} />
              <Text style={styles.langText}>{locale === 'en' ? 'ગુજરાતી' : 'English'}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.hero}>
            <View style={styles.logoWrap}>
              <Image
                source={require('../../../assets/icon.png')}
                style={styles.logo}
                resizeMode="cover"
              />
            </View>
            <Text style={styles.brand}>{t('appName')}</Text>
            <Text style={styles.subtitle}>{t('authSubtitle')}</Text>
          </View>

          <Card style={styles.formCard}>
            {configError ? <ErrorBanner message={configError} /> : null}
            {!error && sessionError ? (
              <ErrorBanner
                message={sessionError}
                onRetry={hasStoredToken ? () => void refreshSession() : undefined}
              />
            ) : null}
            {error ? <ErrorBanner message={error} /> : null}
            {onStagingServer ? (
              <InfoBanner message="Connected to a temporary staging server." />
            ) : null}

            <TextField
              label={t('email')}
              value={email}
              onChangeText={setEmail}
              placeholder="name@school.edu.in"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="emailAddress"
            />

            <TextField
              label={t('password')}
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              rightIcon={showPassword ? 'eye-off-outline' : 'eye-outline'}
              onRightPress={() => setShowPassword((v) => !v)}
              containerStyle={{ marginTop: spacing.md }}
            />
            <Text style={styles.passwordHint}>Password format: 8+ chars, letter + number</Text>

            <TouchableOpacity
              onPress={() => navigation.navigate('ForgotPassword', { initialEmail: email })}
              style={styles.forgotBtn}
              hitSlop={8}
            >
              <Text style={styles.forgotText}>{t('forgotPassword')}</Text>
            </TouchableOpacity>

            <Button
              title={loading ? t('signingIn') : t('signIn')}
              onPress={() => void handleLogin()}
              loading={loading}
              icon="log-in-outline"
              style={{ marginTop: spacing.sm }}
            />
          </Card>

          <TouchableOpacity
            onPress={() => setShowServer((v) => !v)}
            style={styles.toggleRow}
            activeOpacity={0.7}
          >
            <Ionicons name="server-outline" size={16} color={colors.textMuted} />
            <Text style={styles.toggleText}>{t('serverUrl')}</Text>
            <Ionicons
              name={showServer ? 'chevron-up' : 'chevron-down'}
              size={16}
              color={colors.textMuted}
            />
          </TouchableOpacity>

          {showServer ? (
            <Card style={styles.extraCard}>
              <TextField
                label={t('serverUrl')}
                value={customUrl}
                onChangeText={setCustomUrl}
                placeholder={DEFAULT_API_BASE_URL}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
              />
              <Text style={styles.hint}>{t('serverUrlHint')}</Text>
            </Card>
          ) : null}

          {IS_DEV_DEMO_ENABLED ? (
            <>
              <TouchableOpacity
                onPress={() => setShowDemo((v) => !v)}
                style={styles.toggleRow}
                activeOpacity={0.7}
              >
                <Ionicons name="flask-outline" size={16} color={colors.textMuted} />
                <Text style={styles.toggleText}>{t('demoQuickFill')}</Text>
                <Ionicons
                  name={showDemo ? 'chevron-up' : 'chevron-down'}
                  size={16}
                  color={colors.textMuted}
                />
              </TouchableOpacity>

              {showDemo ? (
                <Card style={styles.extraCard}>
                  <View style={styles.demoGrid}>
                    {DEV_DEMO_ACCOUNTS.map((acc) => (
                      <TouchableOpacity
                        key={acc.email}
                        style={styles.demoChip}
                        activeOpacity={0.8}
                        onPress={() => {
                          setEmail(acc.email);
                          setPassword('');
                          setError(null);
                        }}
                      >
                        <Text style={styles.demoChipLabel}>{acc.label}</Text>
                        <Text style={styles.demoChipEmail} numberOfLines={1}>
                          {acc.email}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </Card>
              ) : null}
            </>
          ) : null}

          <View style={styles.legalFooter}>
            <View style={styles.legalLinksRow}>
              <TouchableOpacity
                onPress={() => void openPolicyUrl('/privacy', 'Privacy Policy')}
                hitSlop={6}
              >
                <Text style={styles.legalLink}>Privacy Policy</Text>
              </TouchableOpacity>
              <Text style={styles.legalSep}>·</Text>
              <TouchableOpacity
                onPress={() => void openPolicyUrl('/terms', 'Terms')}
                hitSlop={6}
              >
                <Text style={styles.legalLink}>Terms</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              onPress={() => void openPolicyUrl('/privacy', 'Account & Data Deletion')}
              hitSlop={6}
            >
              <Text style={styles.legalLink}>Account & Data Deletion Request</Text>
            </TouchableOpacity>
            <Text style={styles.versionText}>SmartSchool v{APP_VERSION}</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: 40 },
  langRow: { alignItems: 'flex-end', marginBottom: spacing.sm },
  langBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.primaryLight,
  },
  langText: { fontSize: 13, fontWeight: '700', color: colors.primary },
  hero: { alignItems: 'center', marginTop: spacing.md, marginBottom: spacing.xl },
  logoWrap: {
    width: 78,
    height: 78,
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  logo: { width: 78, height: 78 },
  brand: { fontSize: 26, fontWeight: '800', color: colors.text, letterSpacing: -0.5 },
  subtitle: {
    fontSize: 14,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 6,
    maxWidth: 300,
    lineHeight: 20,
  },
  formCard: { padding: spacing.xl },
  forgotBtn: { alignSelf: 'flex-end', marginTop: spacing.sm, marginBottom: spacing.xs },
  forgotText: { fontSize: 13, fontWeight: '600', color: colors.primary },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: spacing.lg,
    paddingVertical: 6,
  },
  toggleText: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
  extraCard: { marginTop: spacing.sm, padding: spacing.md },
  hint: { fontSize: 12, color: colors.textLight, marginTop: 6 },
  passwordHint: { fontSize: 11.5, color: colors.textLight, marginTop: 4 },
  legalFooter: {
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.xl,
    paddingTop: spacing.sm,
  },
  legalLinksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  legalLink: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
    textDecorationLine: 'underline',
  },
  legalSep: { fontSize: 12, color: colors.textLight },
  versionText: { fontSize: 11.5, color: colors.textLight, marginTop: 2 },
  demoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  demoChip: {
    width: '48%',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  demoChipLabel: { fontSize: 13, fontWeight: '700', color: colors.text },
  demoChipEmail: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
});
