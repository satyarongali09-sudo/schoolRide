"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DriverShiftLoginSchema = exports.VerifyOtpSchema = exports.RequestOtpSchema = exports.IndianPhoneNumberSchema = void 0;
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
