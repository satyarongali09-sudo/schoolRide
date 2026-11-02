import { z } from 'zod';
export declare const TelemetryPointSchema: z.ZodObject<{
    idempotencyKey: z.ZodString;
    latitude: z.ZodNumber;
    longitude: z.ZodNumber;
    speedKmh: z.ZodNumber;
    heading: z.ZodNumber;
    accuracyMeters: z.ZodNumber;
    deviceRecordedAt: z.ZodString;
}, "strip", z.ZodTypeAny, {
    latitude: number;
    longitude: number;
    idempotencyKey: string;
    speedKmh: number;
    heading: number;
    accuracyMeters: number;
    deviceRecordedAt: string;
}, {
    latitude: number;
    longitude: number;
    idempotencyKey: string;
    speedKmh: number;
    heading: number;
    accuracyMeters: number;
    deviceRecordedAt: string;
}>;
export declare const TelemetryBatchPayloadSchema: z.ZodObject<{
    tripId: z.ZodString;
    deviceId: z.ZodString;
    batteryPct: z.ZodNumber;
    isCharging: z.ZodBoolean;
    batteryTempC: z.ZodOptional<z.ZodNumber>;
    points: z.ZodArray<z.ZodObject<{
        idempotencyKey: z.ZodString;
        latitude: z.ZodNumber;
        longitude: z.ZodNumber;
        speedKmh: z.ZodNumber;
        heading: z.ZodNumber;
        accuracyMeters: z.ZodNumber;
        deviceRecordedAt: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        latitude: number;
        longitude: number;
        idempotencyKey: string;
        speedKmh: number;
        heading: number;
        accuracyMeters: number;
        deviceRecordedAt: string;
    }, {
        latitude: number;
        longitude: number;
        idempotencyKey: string;
        speedKmh: number;
        heading: number;
        accuracyMeters: number;
        deviceRecordedAt: string;
    }>, "many">;
}, "strip", z.ZodTypeAny, {
    tripId: string;
    deviceId: string;
    batteryPct: number;
    isCharging: boolean;
    points: {
        latitude: number;
        longitude: number;
        idempotencyKey: string;
        speedKmh: number;
        heading: number;
        accuracyMeters: number;
        deviceRecordedAt: string;
    }[];
    batteryTempC?: number | undefined;
}, {
    tripId: string;
    deviceId: string;
    batteryPct: number;
    isCharging: boolean;
    points: {
        latitude: number;
        longitude: number;
        idempotencyKey: string;
        speedKmh: number;
        heading: number;
        accuracyMeters: number;
        deviceRecordedAt: string;
    }[];
    batteryTempC?: number | undefined;
}>;
export type TelemetryPointInput = z.infer<typeof TelemetryPointSchema>;
export type TelemetryBatchPayloadInput = z.infer<typeof TelemetryBatchPayloadSchema>;
//# sourceMappingURL=telemetry.validator.d.ts.map