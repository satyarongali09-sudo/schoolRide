import { z } from 'zod';
export declare const ClaimStudentSchema: z.ZodObject<{
    admissionNumber: z.ZodString;
    registrationToken: z.ZodString;
    relationshipType: z.ZodEnum<["FATHER", "MOTHER", "COURT_GUARDIAN", "OTHER"]>;
}, "strip", z.ZodTypeAny, {
    admissionNumber: string;
    registrationToken: string;
    relationshipType: "FATHER" | "MOTHER" | "COURT_GUARDIAN" | "OTHER";
}, {
    admissionNumber: string;
    registrationToken: string;
    relationshipType: "FATHER" | "MOTHER" | "COURT_GUARDIAN" | "OTHER";
}>;
export declare const RegisterAuthorizedPickupSchema: z.ZodObject<{
    fullName: z.ZodString;
    phoneNumber: z.ZodString;
    relationshipDescription: z.ZodString;
    photographStoragePath: z.ZodString;
    idProofType: z.ZodEnum<["AADHAAR_LAST4", "VOTER_ID", "DRIVING_LICENSE", "PASSPORT"]>;
    idProofNumber: z.ZodString;
}, "strip", z.ZodTypeAny, {
    phoneNumber: string;
    fullName: string;
    relationshipDescription: string;
    photographStoragePath: string;
    idProofType: "AADHAAR_LAST4" | "VOTER_ID" | "DRIVING_LICENSE" | "PASSPORT";
    idProofNumber: string;
}, {
    phoneNumber: string;
    fullName: string;
    relationshipDescription: string;
    photographStoragePath: string;
    idProofType: "AADHAAR_LAST4" | "VOTER_ID" | "DRIVING_LICENSE" | "PASSPORT";
    idProofNumber: string;
}>;
export declare const RegisterEmergencyContactSchema: z.ZodObject<{
    contactName: z.ZodString;
    phoneNumber: z.ZodString;
    relationshipDescription: z.ZodString;
    priorityOrder: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    phoneNumber: string;
    relationshipDescription: string;
    contactName: string;
    priorityOrder: number;
}, {
    phoneNumber: string;
    relationshipDescription: string;
    contactName: string;
    priorityOrder?: number | undefined;
}>;
export declare const GenerateHandoverPinSchema: z.ZodObject<{
    authorizedDate: z.ZodString;
    recipientName: z.ZodString;
    recipientPhone: z.ZodString;
}, "strip", z.ZodTypeAny, {
    authorizedDate: string;
    recipientName: string;
    recipientPhone: string;
}, {
    authorizedDate: string;
    recipientName: string;
    recipientPhone: string;
}>;
export declare const VerifyHandoverPinSchema: z.ZodObject<{
    studentId: z.ZodString;
    handoverPin: z.ZodString;
}, "strip", z.ZodTypeAny, {
    studentId: string;
    handoverPin: string;
}, {
    studentId: string;
    handoverPin: string;
}>;
export type ClaimStudentInput = z.infer<typeof ClaimStudentSchema>;
export type RegisterAuthorizedPickupInput = z.infer<typeof RegisterAuthorizedPickupSchema>;
export type GenerateHandoverPinInput = z.infer<typeof GenerateHandoverPinSchema>;
export type VerifyHandoverPinInput = z.infer<typeof VerifyHandoverPinSchema>;
//# sourceMappingURL=student.validator.d.ts.map