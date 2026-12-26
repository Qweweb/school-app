import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, shadow, spacing } from '../theme';

export type DialogTone = 'primary' | 'danger' | 'success' | 'warning';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: DialogTone;
  icon?: keyof typeof Ionicons.glyphMap;
  onConfirm: () => void | Promise<void>;
}

export interface AlertOptions {
  title: string;
  message: string;
  okLabel?: string;
  tone?: DialogTone;
  icon?: keyof typeof Ionicons.glyphMap;
}

interface ActiveDialog {
  kind: 'confirm' | 'alert';
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  tone: DialogTone;
  icon: keyof typeof Ionicons.glyphMap;
  onConfirm?: () => void | Promise<void>;
}

interface DialogContextValue {
  confirm: (opts: ConfirmOptions) => void;
  alert: (opts: AlertOptions) => void;
}

const DialogContext = createContext<DialogContextValue | null>(null);

const TONE_MAP: Record<
  DialogTone,
  {
    bg: string;
    fg: string;
    btnBg: string;
    defaultIcon: keyof typeof Ionicons.glyphMap;
  }
> = {
  primary: {
    bg: colors.primaryLight,
    fg: colors.primaryDark,
    btnBg: colors.primary,
    defaultIcon: 'help-circle-outline',
  },
  danger: {
    bg: colors.dangerBg,
    fg: colors.danger,
    btnBg: colors.danger,
    defaultIcon: 'alert-circle-outline',
  },
  success: {
    bg: colors.successBg,
    fg: colors.success,
    btnBg: colors.primary,
    defaultIcon: 'checkmark-circle',
  },
  warning: {
    bg: colors.warningBg,
    fg: colors.warning,
    btnBg: colors.warning,
    defaultIcon: 'warning-outline',
  },
};

export const DialogProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [dialog, setDialog] = useState<ActiveDialog | null>(null);
  const [busy, setBusy] = useState(false);
  const mountedRef = useRef(true);

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const confirm = useCallback((opts: ConfirmOptions) => {
    const tone = opts.tone ?? 'primary';
    setBusy(false);
    setDialog({
      kind: 'confirm',
      title: opts.title,
      message: opts.message,
      confirmLabel: opts.confirmLabel ?? 'Confirm',
      cancelLabel: opts.cancelLabel ?? 'Cancel',
      tone,
      icon: opts.icon ?? TONE_MAP[tone].defaultIcon,
      onConfirm: opts.onConfirm,
    });
  }, []);

  const alert = useCallback((opts: AlertOptions) => {
    const tone = opts.tone ?? 'primary';
    setBusy(false);
    setDialog({
      kind: 'alert',
      title: opts.title,
      message: opts.message,
      confirmLabel: opts.okLabel ?? 'OK',
      cancelLabel: '',
      tone,
      icon: opts.icon ?? TONE_MAP[tone].defaultIcon,
    });
  }, []);

  const close = useCallback(() => {
    if (busy) return;
    setDialog(null);
  }, [busy]);

  const handleConfirm = useCallback(async () => {
    const current = dialog;
    if (!current) return;
    if (current.kind === 'alert' || !current.onConfirm) {
      setDialog(null);
      return;
    }
    setBusy(true);
    setDialog(null);
    try {
      await current.onConfirm();
    } finally {
      if (mountedRef.current) setBusy(false);
    }
  }, [dialog]);

  const palette = dialog ? TONE_MAP[dialog.tone] : TONE_MAP.primary;

  return (
    <DialogContext.Provider value={{ confirm, alert }}>
      {children}
      <Modal
        visible={Boolean(dialog)}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={close}
      >
        <View style={styles.overlay}>
          <Pressable style={styles.backdrop} onPress={close} />
          {dialog ? (
            <View style={styles.card}>
              <View style={[styles.iconBadge, { backgroundColor: palette.bg }]}>
                <Ionicons name={dialog.icon} size={28} color={palette.fg} />
              </View>
              <Text style={styles.title}>{dialog.title}</Text>
              <Text style={styles.message}>{dialog.message}</Text>

              {dialog.kind === 'confirm' ? (
                <View style={styles.actionsRow}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={close}
                    style={[styles.btn, styles.cancelBtn]}
                  >
                    <Text style={styles.cancelText}>{dialog.cancelLabel}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => void handleConfirm()}
                    style={[styles.btn, { backgroundColor: palette.btnBg }]}
                  >
                    <Text style={styles.confirmText}>{dialog.confirmLabel}</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => void handleConfirm()}
                  style={[styles.btn, styles.singleBtn, { backgroundColor: palette.btnBg }]}
                >
                  <Text style={styles.confirmText}>{dialog.confirmLabel}</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : null}
        </View>
      </Modal>
    </DialogContext.Provider>
  );
};

export function useDialog(): DialogContextValue {
  const ctx = useContext(DialogContext);
  if (!ctx) {
    throw new Error('useDialog must be used inside DialogProvider');
  }
  return ctx;
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.52)',
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: colors.surface,
    borderRadius: 24,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.floating,
  },
  iconBadge: {
    width: 60,
    height: 60,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.text,
    textAlign: 'center',
    letterSpacing: -0.2,
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.sm,
    marginBottom: spacing.xl,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  btn: {
    flex: 1,
    paddingVertical: 13,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  singleBtn: {
    flex: 0,
    width: '100%',
  },
  cancelBtn: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  cancelText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  confirmText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
