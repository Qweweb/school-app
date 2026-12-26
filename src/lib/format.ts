import { Linking, Alert } from 'react-native';
import { colors } from '../theme';

export function formatINR(amount: number | null | undefined): string {
  const value = Number(amount ?? 0);
  if (!Number.isFinite(value)) return '₹0';
  return '₹' + Math.round(value).toLocaleString('en-IN');
}

export function formatDate(iso: string | Date | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${String(d.getUTCDate()).padStart(2, '0')} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function isValidISODate(val: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(val.trim());
}

export function shiftISODate(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export function normalizePhoneForWA(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export async function openPhoneCall(phone: string | null | undefined): Promise<void> {
  if (!phone) {
    Alert.alert('Unavailable', 'No phone number on record.');
    return;
  }
  const url = `tel:${phone.replace(/[^\d+]/g, '')}`;
  const supported = await Linking.canOpenURL(url).catch(() => false);
  if (supported) {
    await Linking.openURL(url);
  } else {
    Alert.alert('Dialer Unavailable', `Number: ${phone}`);
  }
}

export async function openWhatsApp(phone: string | null | undefined, message?: string): Promise<void> {
  if (!phone) {
    Alert.alert('Unavailable', 'No WhatsApp number on record.');
    return;
  }
  const cleaned = normalizePhoneForWA(phone);
  const encoded = message ? `?text=${encodeURIComponent(message)}` : '';
  const url = `https://wa.me/${cleaned}${encoded}`;
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert('WhatsApp Unavailable', `Number: ${phone}`);
  }
}

export function statusColors(status: string): { bg: string; fg: string } {
  const s = (status || '').toUpperCase();
  if (['PAID', 'PRESENT', 'APPROVED', 'ACTIVE', 'PUBLISHED', 'GRADED', 'COMPLETED', 'RETURNED', 'LIVE'].includes(s)) {
    return { bg: colors.successBg, fg: colors.success };
  }
  if (['PENDING', 'PARTIAL', 'LATE', 'HALF_DAY', 'TRIAL', 'SUBMITTED', 'IN_PROGRESS', 'ISSUED', 'SCHEDULED'].includes(s)) {
    return { bg: colors.warningBg, fg: colors.warning };
  }
  if (['OVERDUE', 'ABSENT', 'REJECTED', 'SUSPENDED', 'DROPOUT', 'MAINTENANCE'].includes(s)) {
    return { bg: colors.dangerBg, fg: colors.danger };
  }
  if (['LEAVE', 'INFO', 'DRAFT', 'PLANNED', 'CANCELLED', 'TRANSFERRED'].includes(s)) {
    return { bg: colors.infoBg, fg: colors.info };
  }
  return { bg: colors.surfaceAlt, fg: colors.textSecondary };
}

export function roleLabel(role: string): string {
  const map: Record<string, string> = {
    SUPER_ADMIN: 'Super Admin',
    SCHOOL_ADMIN: 'School Admin',
    ACCOUNTANT: 'Accountant',
    TEACHER: 'Teacher',
    LIBRARIAN: 'Librarian',
    RECEPTIONIST: 'Receptionist',
    PARENT: 'Parent',
    STUDENT: 'Student',
  };
  return map[role] ?? role;
}
