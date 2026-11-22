/**
 * SchoolRide Mobile Text & Data Formatters
 */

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
 * Formats timestamps to 12-hour Indian Standard Time (IST) display: "08:15 AM"
 */
export function formatTimeDisplay(isoString: string): string {
  try {
    const d = new Date(isoString);
    return d.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return '--:--';
  }
}
