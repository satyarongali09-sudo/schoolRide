import { z } from 'zod';
import { IndianPhoneNumberSchema } from './auth.validator.js';

export const ClaimStudentSchema = z.object({
  admissionNumber: z.string().trim().min(1, { message: 'Admission number is required' }),
  registrationToken: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^SRT-[A-Z0-9]{3}-[A-Z0-9]{3}$/, {
      message: 'Token must match format SRT-XXX-XXX',
    }),
  relationshipType: z.enum(['FATHER', 'MOTHER', 'COURT_GUARDIAN', 'OTHER']),
});

export const RegisterAuthorizedPickupSchema = z.object({
  fullName: z.string().trim().min(2, { message: 'Full name is required' }),
  phoneNumber: IndianPhoneNumberSchema,
  relationshipDescription: z.string().trim().min(2),
  photographStoragePath: z.string().min(5, { message: 'Photograph storage path required' }),
  idProofType: z.enum(['AADHAAR_LAST4', 'VOTER_ID', 'DRIVING_LICENSE', 'PASSPORT']),
  idProofNumber: z.string().trim().min(4).max(20),
});

export const RegisterEmergencyContactSchema = z.object({
  contactName: z.string().trim().min(2, { message: 'Contact name is required' }),
  phoneNumber: IndianPhoneNumberSchema,
  relationshipDescription: z.string().trim().min(2),
  priorityOrder: z.number().int().min(1).max(5).default(1),
});

export const GenerateHandoverPinSchema = z.object({
  authorizedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'Date must be YYYY-MM-DD' }),
  recipientName: z.string().trim().min(2),
  recipientPhone: IndianPhoneNumberSchema,
});

export const VerifyHandoverPinSchema = z.object({
  studentId: z.string().uuid(),
  handoverPin: z.string().trim().length(4, { message: 'Handover PIN must be exactly 4 digits' }),
});

export type ClaimStudentInput = z.infer<typeof ClaimStudentSchema>;
export type RegisterAuthorizedPickupInput = z.infer<typeof RegisterAuthorizedPickupSchema>;
export type GenerateHandoverPinInput = z.infer<typeof GenerateHandoverPinSchema>;
export type VerifyHandoverPinInput = z.infer<typeof VerifyHandoverPinSchema>;
