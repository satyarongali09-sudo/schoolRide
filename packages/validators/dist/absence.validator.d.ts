import { z } from 'zod';
export declare const ReportAbsenceSchema: z.ZodObject<{
    absenceDate: z.ZodString;
    session: z.ZodEnum<["MORNING", "AFTERNOON", "BOTH"]>;
    reason: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    absenceDate: string;
    session: "MORNING" | "AFTERNOON" | "BOTH";
    reason?: string | undefined;
}, {
    absenceDate: string;
    session: "MORNING" | "AFTERNOON" | "BOTH";
    reason?: string | undefined;
}>;
export declare const RequestTemporaryStopChangeSchema: z.ZodObject<{
    effectiveDate: z.ZodString;
    session: z.ZodEnum<["MORNING", "AFTERNOON"]>;
    originalStopId: z.ZodString;
    targetStopId: z.ZodString;
}, "strip", z.ZodTypeAny, {
    session: "MORNING" | "AFTERNOON";
    effectiveDate: string;
    originalStopId: string;
    targetStopId: string;
}, {
    session: "MORNING" | "AFTERNOON";
    effectiveDate: string;
    originalStopId: string;
    targetStopId: string;
}>;
export type ReportAbsenceInput = z.infer<typeof ReportAbsenceSchema>;
export type RequestTemporaryStopChangeInput = z.infer<typeof RequestTemporaryStopChangeSchema>;
//# sourceMappingURL=absence.validator.d.ts.map