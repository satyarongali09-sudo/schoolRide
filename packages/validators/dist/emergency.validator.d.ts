import { z } from 'zod';
export declare const ReportIncidentSchema: z.ZodObject<{
    tripId: z.ZodString;
    category: z.ZodEnum<["BREAKDOWN", "TRAFFIC_DELAY", "ACCIDENT", "MEDICAL_EMERGENCY", "DETOUR", "SOS"]>;
    severity: z.ZodEnum<["LOW", "MEDIUM", "HIGH", "CRITICAL"]>;
    description: z.ZodString;
    latitude: z.ZodOptional<z.ZodNumber>;
    longitude: z.ZodOptional<z.ZodNumber>;
    reliefVehicleId: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    tripId: string;
    category: "BREAKDOWN" | "TRAFFIC_DELAY" | "ACCIDENT" | "MEDICAL_EMERGENCY" | "DETOUR" | "SOS";
    severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    description: string;
    latitude?: number | undefined;
    longitude?: number | undefined;
    reliefVehicleId?: string | undefined;
}, {
    tripId: string;
    category: "BREAKDOWN" | "TRAFFIC_DELAY" | "ACCIDENT" | "MEDICAL_EMERGENCY" | "DETOUR" | "SOS";
    severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    description: string;
    latitude?: number | undefined;
    longitude?: number | undefined;
    reliefVehicleId?: string | undefined;
}>;
export declare const EmergencyCampusClosureSchema: z.ZodObject<{
    schoolId: z.ZodString;
    closureDate: z.ZodString;
    reasonCategory: z.ZodString;
    officialAnnouncementText: z.ZodString;
    cancelActiveTrips: z.ZodDefault<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    schoolId: string;
    closureDate: string;
    reasonCategory: string;
    officialAnnouncementText: string;
    cancelActiveTrips: boolean;
}, {
    schoolId: string;
    closureDate: string;
    reasonCategory: string;
    officialAnnouncementText: string;
    cancelActiveTrips?: boolean | undefined;
}>;
export type ReportIncidentInput = z.infer<typeof ReportIncidentSchema>;
export type EmergencyCampusClosureInput = z.infer<typeof EmergencyCampusClosureSchema>;
//# sourceMappingURL=emergency.validator.d.ts.map