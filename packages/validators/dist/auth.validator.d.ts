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
export declare const IndianPinCodeSchema: z.ZodString;
export declare const InstitutionRegistrationSchema: z.ZodObject<{
    institutionType: z.ZodEnum<["SCHOOL", "COLLEGE"]>;
    institutionName: z.ZodString;
    officialEmail: z.ZodString;
    contactPhone: z.ZodString;
    adminName: z.ZodString;
    adminDesignation: z.ZodOptional<z.ZodString>;
    address: z.ZodString;
    city: z.ZodString;
    state: z.ZodString;
    pincode: z.ZodString;
    approxStudents: z.ZodNumber;
    approxVehicles: z.ZodNumber;
    password: z.ZodString;
}, "strip", z.ZodTypeAny, {
    institutionType: "SCHOOL" | "COLLEGE";
    institutionName: string;
    officialEmail: string;
    contactPhone: string;
    adminName: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
    approxStudents: number;
    approxVehicles: number;
    password: string;
    adminDesignation?: string | undefined;
}, {
    institutionType: "SCHOOL" | "COLLEGE";
    institutionName: string;
    officialEmail: string;
    contactPhone: string;
    adminName: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
    approxStudents: number;
    approxVehicles: number;
    password: string;
    adminDesignation?: string | undefined;
}>;
export type RequestOtpInput = z.infer<typeof RequestOtpSchema>;
export type VerifyOtpInput = z.infer<typeof VerifyOtpSchema>;
export type DriverShiftLoginInput = z.infer<typeof DriverShiftLoginSchema>;
export type InstitutionRegistrationInput = z.infer<typeof InstitutionRegistrationSchema>;
//# sourceMappingURL=auth.validator.d.ts.map