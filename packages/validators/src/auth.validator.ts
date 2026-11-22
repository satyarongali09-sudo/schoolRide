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

export const IndianPinCodeSchema = z
  .string()
  .trim()
  .regex(/^[1-9][0-9]{5}$/, { message: 'PIN Code must be a valid 6-digit Indian postal code' });

export const InstitutionRegistrationSchema = z.object({
  institutionType: z.enum(['SCHOOL', 'COLLEGE'], {
    errorMap: () => ({ message: 'Institution type must be either SCHOOL or COLLEGE' }),
  }),
  institutionName: z
    .string()
    .trim()
    .min(3, { message: 'Institution name must be at least 3 characters' })
    .max(255, { message: 'Institution name must not exceed 255 characters' }),
  officialEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email({ message: 'Must be a valid official institution email address' }),
  contactPhone: IndianPhoneNumberSchema,
  adminName: z
    .string()
    .trim()
    .min(2, { message: 'Administrator/Principal name is required' })
    .max(150),
  adminDesignation: z.string().trim().max(100).optional(),
  address: z
    .string()
    .trim()
    .min(5, { message: 'Campus street address is required' }),
  city: z
    .string()
    .trim()
    .min(2, { message: 'City is required' }),
  state: z
    .string()
    .trim()
    .min(2, { message: 'State is required' }),
  pincode: IndianPinCodeSchema,
  approxStudents: z
    .coerce
    .number()
    .int()
    .positive({ message: 'Approximate student count must be greater than 0' }),
  approxVehicles: z
    .coerce
    .number()
    .int()
    .positive({ message: 'Approximate vehicle count must be greater than 0' }),
  password: z
    .string()
    .min(8, { message: 'Password must be at least 8 characters long' })
    .regex(/[A-Z]/, { message: 'Password must contain at least one uppercase letter' })
    .regex(/[0-9]/, { message: 'Password must contain at least one number' }),
});

export type RequestOtpInput = z.infer<typeof RequestOtpSchema>;
export type VerifyOtpInput = z.infer<typeof VerifyOtpSchema>;
export type DriverShiftLoginInput = z.infer<typeof DriverShiftLoginSchema>;
export type InstitutionRegistrationInput = z.infer<typeof InstitutionRegistrationSchema>;
