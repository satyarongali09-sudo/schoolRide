import { z } from 'zod';

/**
 * Validates standard Indian E.164 phone numbers (+91 followed by 10 digits starting with 6-9)
 */
export const IndianPhoneNumberSchema = z
  .string()
  .trim()
  .regex(/^\+91[6-9]\d{9}$/, {
    message: 'Must be a valid Indian mobile number in E.164 format (+91XXXXXXXXXX)',
  });

export const RequestOtpSchema = z.object({
  phoneNumber: IndianPhoneNumberSchema,
});

export const VerifyOtpSchema = z.object({
  phoneNumber: IndianPhoneNumberSchema,
  otpCode: z.string().trim().length(6, { message: 'OTP must be exactly 6 digits' }),
  deviceFingerprint: z.string().min(8, { message: 'Valid device fingerprint required' }),
});

export const DriverShiftLoginSchema = z.object({
  phoneNumber: IndianPhoneNumberSchema,
  pin: z.string().regex(/^\d{4,6}$/, { message: 'PIN must be between 4 and 6 numeric digits' }),
  vehiclePlateNumber: z
    .string()
    .trim()
    .toUpperCase()
    .min(5)
    .max(15, { message: 'Invalid vehicle registration plate format' }),
  deviceFingerprint: z.string().min(8),
});

export type RequestOtpInput = z.infer<typeof RequestOtpSchema>;
export type VerifyOtpInput = z.infer<typeof VerifyOtpSchema>;
export type DriverShiftLoginInput = z.infer<typeof DriverShiftLoginSchema>;
