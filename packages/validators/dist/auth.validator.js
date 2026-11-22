"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.InstitutionRegistrationSchema = exports.IndianPinCodeSchema = exports.DriverShiftLoginSchema = exports.VerifyOtpSchema = exports.RequestOtpSchema = exports.IndianPhoneNumberSchema = void 0;
const zod_1 = require("zod");
/**
 * Validates standard Indian E.164 phone numbers (+91 followed by 10 digits starting with 6-9)
 */
exports.IndianPhoneNumberSchema = zod_1.z
    .string()
    .trim()
    .regex(/^\+91[6-9]\d{9}$/, {
    message: 'Must be a valid Indian mobile number in E.164 format (+91XXXXXXXXXX)',
});
exports.RequestOtpSchema = zod_1.z.object({
    phoneNumber: exports.IndianPhoneNumberSchema,
});
exports.VerifyOtpSchema = zod_1.z.object({
    phoneNumber: exports.IndianPhoneNumberSchema,
    otpCode: zod_1.z.string().trim().length(6, { message: 'OTP must be exactly 6 digits' }),
    deviceFingerprint: zod_1.z.string().min(8, { message: 'Valid device fingerprint required' }),
});
exports.DriverShiftLoginSchema = zod_1.z.object({
    phoneNumber: exports.IndianPhoneNumberSchema,
    pin: zod_1.z.string().regex(/^\d{4,6}$/, { message: 'PIN must be between 4 and 6 numeric digits' }),
    vehiclePlateNumber: zod_1.z
        .string()
        .trim()
        .toUpperCase()
        .min(5)
        .max(15, { message: 'Invalid vehicle registration plate format' }),
    deviceFingerprint: zod_1.z.string().min(8),
});
exports.IndianPinCodeSchema = zod_1.z
    .string()
    .trim()
    .regex(/^[1-9][0-9]{5}$/, { message: 'PIN Code must be a valid 6-digit Indian postal code' });
exports.InstitutionRegistrationSchema = zod_1.z.object({
    institutionType: zod_1.z.enum(['SCHOOL', 'COLLEGE'], {
        errorMap: () => ({ message: 'Institution type must be either SCHOOL or COLLEGE' }),
    }),
    institutionName: zod_1.z
        .string()
        .trim()
        .min(3, { message: 'Institution name must be at least 3 characters' })
        .max(255, { message: 'Institution name must not exceed 255 characters' }),
    officialEmail: zod_1.z
        .string()
        .trim()
        .toLowerCase()
        .email({ message: 'Must be a valid official institution email address' }),
    contactPhone: exports.IndianPhoneNumberSchema,
    adminName: zod_1.z
        .string()
        .trim()
        .min(2, { message: 'Administrator/Principal name is required' })
        .max(150),
    adminDesignation: zod_1.z.string().trim().max(100).optional(),
    address: zod_1.z
        .string()
        .trim()
        .min(5, { message: 'Campus street address is required' }),
    city: zod_1.z
        .string()
        .trim()
        .min(2, { message: 'City is required' }),
    state: zod_1.z
        .string()
        .trim()
        .min(2, { message: 'State is required' }),
    pincode: exports.IndianPinCodeSchema,
    approxStudents: zod_1.z
        .coerce
        .number()
        .int()
        .positive({ message: 'Approximate student count must be greater than 0' }),
    approxVehicles: zod_1.z
        .coerce
        .number()
        .int()
        .positive({ message: 'Approximate vehicle count must be greater than 0' }),
    password: zod_1.z
        .string()
        .min(8, { message: 'Password must be at least 8 characters long' })
        .regex(/[A-Z]/, { message: 'Password must contain at least one uppercase letter' })
        .regex(/[0-9]/, { message: 'Password must contain at least one number' }),
});
