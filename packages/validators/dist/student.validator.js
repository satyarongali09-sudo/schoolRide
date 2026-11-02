"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.VerifyHandoverPinSchema = exports.GenerateHandoverPinSchema = exports.RegisterEmergencyContactSchema = exports.RegisterAuthorizedPickupSchema = exports.ClaimStudentSchema = void 0;
const zod_1 = require("zod");
const auth_validator_js_1 = require("./auth.validator.js");
exports.ClaimStudentSchema = zod_1.z.object({
    admissionNumber: zod_1.z.string().trim().min(1, { message: 'Admission number is required' }),
    registrationToken: zod_1.z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^SRT-[A-Z0-9]{3}-[A-Z0-9]{3}$/, {
        message: 'Token must match format SRT-XXX-XXX',
    }),
    relationshipType: zod_1.z.enum(['FATHER', 'MOTHER', 'COURT_GUARDIAN', 'OTHER']),
});
exports.RegisterAuthorizedPickupSchema = zod_1.z.object({
    fullName: zod_1.z.string().trim().min(2, { message: 'Full name is required' }),
    phoneNumber: auth_validator_js_1.IndianPhoneNumberSchema,
    relationshipDescription: zod_1.z.string().trim().min(2),
    photographStoragePath: zod_1.z.string().min(5, { message: 'Photograph storage path required' }),
    idProofType: zod_1.z.enum(['AADHAAR_LAST4', 'VOTER_ID', 'DRIVING_LICENSE', 'PASSPORT']),
    idProofNumber: zod_1.z.string().trim().min(4).max(20),
});
exports.RegisterEmergencyContactSchema = zod_1.z.object({
    contactName: zod_1.z.string().trim().min(2, { message: 'Contact name is required' }),
    phoneNumber: auth_validator_js_1.IndianPhoneNumberSchema,
    relationshipDescription: zod_1.z.string().trim().min(2),
    priorityOrder: zod_1.z.number().int().min(1).max(5).default(1),
});
exports.GenerateHandoverPinSchema = zod_1.z.object({
    authorizedDate: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'Date must be YYYY-MM-DD' }),
    recipientName: zod_1.z.string().trim().min(2),
    recipientPhone: auth_validator_js_1.IndianPhoneNumberSchema,
});
exports.VerifyHandoverPinSchema = zod_1.z.object({
    studentId: zod_1.z.string().uuid(),
    handoverPin: zod_1.z.string().trim().length(4, { message: 'Handover PIN must be exactly 4 digits' }),
});
