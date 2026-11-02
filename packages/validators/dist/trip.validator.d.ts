import { z } from 'zod';
export declare const PreTripSafetyCheckSchema: z.ZodObject<{
    firstAidVerified: z.ZodLiteral<true>;
    fireExtinguisherVerified: z.ZodLiteral<true>;
    emergencyExitUnlocked: z.ZodLiteral<true>;
    driverFitnessConfirmed: z.ZodLiteral<true>;
}, "strip", z.ZodTypeAny, {
    firstAidVerified: true;
    fireExtinguisherVerified: true;
    emergencyExitUnlocked: true;
    driverFitnessConfirmed: true;
}, {
    firstAidVerified: true;
    fireExtinguisherVerified: true;
    emergencyExitUnlocked: true;
    driverFitnessConfirmed: true;
}>;
export declare const StartTripSchema: z.ZodObject<{
    deviceFingerprint: z.ZodString;
    odometerReadingKm: z.ZodOptional<z.ZodNumber>;
    preTripSafetyCheck: z.ZodObject<{
        firstAidVerified: z.ZodLiteral<true>;
        fireExtinguisherVerified: z.ZodLiteral<true>;
        emergencyExitUnlocked: z.ZodLiteral<true>;
        driverFitnessConfirmed: z.ZodLiteral<true>;
    }, "strip", z.ZodTypeAny, {
        firstAidVerified: true;
        fireExtinguisherVerified: true;
        emergencyExitUnlocked: true;
        driverFitnessConfirmed: true;
    }, {
        firstAidVerified: true;
        fireExtinguisherVerified: true;
        emergencyExitUnlocked: true;
        driverFitnessConfirmed: true;
    }>;
}, "strip", z.ZodTypeAny, {
    deviceFingerprint: string;
    preTripSafetyCheck: {
        firstAidVerified: true;
        fireExtinguisherVerified: true;
        emergencyExitUnlocked: true;
        driverFitnessConfirmed: true;
    };
    odometerReadingKm?: number | undefined;
}, {
    deviceFingerprint: string;
    preTripSafetyCheck: {
        firstAidVerified: true;
        fireExtinguisherVerified: true;
        emergencyExitUnlocked: true;
        driverFitnessConfirmed: true;
    };
    odometerReadingKm?: number | undefined;
}>;
export declare const UpdateBoardingStatusSchema: z.ZodObject<{
    status: z.ZodEnum<["BOARDED", "DROPPED", "ABSENT", "EXCUSED_ABSENCE", "NO_SHOW"]>;
    routeStopId: z.ZodString;
    latitude: z.ZodOptional<z.ZodNumber>;
    longitude: z.ZodOptional<z.ZodNumber>;
    handoverPin: z.ZodOptional<z.ZodString>;
    deviceRecordedAt: z.ZodString;
}, "strip", z.ZodTypeAny, {
    status: "BOARDED" | "DROPPED" | "ABSENT" | "EXCUSED_ABSENCE" | "NO_SHOW";
    deviceRecordedAt: string;
    routeStopId: string;
    latitude?: number | undefined;
    longitude?: number | undefined;
    handoverPin?: string | undefined;
}, {
    status: "BOARDED" | "DROPPED" | "ABSENT" | "EXCUSED_ABSENCE" | "NO_SHOW";
    deviceRecordedAt: string;
    routeStopId: string;
    latitude?: number | undefined;
    longitude?: number | undefined;
    handoverPin?: string | undefined;
}>;
export type PreTripSafetyCheckInput = z.infer<typeof PreTripSafetyCheckSchema>;
export type StartTripInput = z.infer<typeof StartTripSchema>;
export type UpdateBoardingStatusInput = z.infer<typeof UpdateBoardingStatusSchema>;
//# sourceMappingURL=trip.validator.d.ts.map