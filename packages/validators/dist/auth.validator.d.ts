import { z } from 'zod';
/**
 * Validates standard Indian E.164 phone numbers (+91 followed by 10 digits starting with 6-9)
 */
export declare const IndianPhoneNumberSchema: z.ZodString;
export declare const RequestOtpSchema: z.ZodObject<{
    phoneNumber: z.ZodString;
}, "strip", z.ZodTypeAny, {
    phoneNumber: string;
}, {
    phoneNumber: string;
}>;
export declare const VerifyOtpSchema: z.ZodObject<{
    phoneNumber: z.ZodString;
    otpCode: z.ZodString;
    deviceFingerprint: z.ZodString;
}, "strip", z.ZodTypeAny, {
    phoneNumber: string;
    otpCode: string;
    deviceFingerprint: string;
}, {
    phoneNumber: string;
    otpCode: string;
    deviceFingerprint: string;
}>;
export declare const DriverShiftLoginSchema: z.ZodObject<{
    phoneNumber: z.ZodString;
    pin: z.ZodString;
    vehiclePlateNumber: z.ZodString;
    deviceFingerprint: z.ZodString;
}, "strip", z.ZodTypeAny, {
    phoneNumber: string;
    deviceFingerprint: string;
    pin: string;
    vehiclePlateNumber: string;
}, {
    phoneNumber: string;
    deviceFingerprint: string;
    pin: string;
    vehiclePlateNumber: string;
}>;
export type RequestOtpInput = z.infer<typeof RequestOtpSchema>;
export type VerifyOtpInput = z.infer<typeof VerifyOtpSchema>;
export type DriverShiftLoginInput = z.infer<typeof DriverShiftLoginSchema>;
//# sourceMappingURL=auth.validator.d.ts.map