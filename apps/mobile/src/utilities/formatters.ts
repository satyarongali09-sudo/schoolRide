import { IndianPhoneNumberSchema } from '@schoolride/validators';

/**
 * Validates and normalizes Indian mobile numbers into standard E.164 (+91XXXXXXXXXX)
 */
export function formatIndianPhoneNumber(raw: string): { valid: boolean; formatted: string; error?: string } {
  const trimmed = raw.trim().replace(/[\s\-()]/g, '');
  const withPlus = trimmed.startsWith('+') ? trimmed : `+91${trimmed}`;

  const parseResult = IndianPhoneNumberSchema.safeParse(withPlus);
  if (!parseResult.success) {
    return {
      valid: false,
      formatted: withPlus,
      error: parseResult.error.issues[0]?.message || 'Please enter a valid 10-digit Indian phone number',
    };
  }

  return {
    valid: true,
    formatted: parseResult.data,
  };
}

/**
 * Formats a normalized E.164 number (+919876543210) for human display: "+91 98765 43210"
 */
export function displayPhoneNumber(phone: string): string {
  if (phone.length === 13 && phone.startsWith('+91')) {
    return `+91 ${phone.slice(3, 8)} ${phone.slice(8)}`;
  }
  return phone;
}

/**
 * Masks parent phone numbers on Driver/Attendant screens to protect privacy (DPDP Act 2023).
 * Example: "+919876543210" -> "+91 ••••• •3210"
 */
export function maskPhoneNumber(phone: string): string {
  if (!phone) return 'Protected';
  const trimmed = phone.trim();
  if (!trimmed || /[a-zA-Z]/.test(trimmed)) return 'Protected';
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 4) return 'Protected';
  if (digits.length < 7) return '••••••';
  const tail = digits.slice(-4);
  const isIndia =
    trimmed.startsWith('+91') || (digits.length === 12 && digits.startsWith('91'));
  return `${isIndia ? '+91 ' : ''}••••• •${tail}`;
}

/**
 * Formats timestamps to 12-hour Indian Standard Time (IST) display: "08:15 AM"
 */
export function formatTimeDisplay(isoString: string): string {
  try {
    const d = new Date(isoString);
    return d.toLocaleTimeString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return '--:--';
  }
}

/**
 * Formats GPS fix freshness into concise human-readable text ("just now", "4 min ago", "2h ago").
 */
export function formatRelativeLastSeen(
  isoString?: string | null,
  nowMs: number = Date.now()
): string {
  if (!isoString) return 'No GPS fix yet';
  const fixMs = new Date(isoString).getTime();
  if (Number.isNaN(fixMs)) return 'Unknown';
  const diffSec = Math.max(0, Math.floor((nowMs - fixMs) / 1000));
  if (diffSec < 15) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

/**
 * Formats SQL TIME string ("07:15:00") to "07:15 AM"
 */
export function formatSqlTime(timeStr?: string | null): string {
  if (!timeStr) return '--:--';
  const parts = timeStr.split(':');
  const h = Number(parts[0]);
  const m = Number(parts[1] ?? 0);
  if (Number.isNaN(h) || Number.isNaN(m)) return timeStr;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
}
