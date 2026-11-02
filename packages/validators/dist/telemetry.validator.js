"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TelemetryBatchPayloadSchema = exports.TelemetryPointSchema = void 0;
const zod_1 = require("zod");
exports.TelemetryPointSchema = zod_1.z.object({
    idempotencyKey: zod_1.z.string().uuid({ message: 'Idempotency key must be a valid UUIDv4' }),
    sequenceNumber: zod_1.z.number().int().nonnegative().optional(),
    latitude: zod_1.z.number().min(-90).max(90),
    longitude: zod_1.z.number().min(-180).max(180),
    speedKmh: zod_1.z
        .number()
        .min(0)
        .max(110, { message: 'Speed exceeds maximum permissible commercial bus speed (110 km/h)' }),
    heading: zod_1.z.number().min(0).max(360),
    accuracyMeters: zod_1.z.number().min(0).max(200, { message: 'GPS accuracy too low (>200m)' }),
    deviceRecordedAt: zod_1.z.string().datetime({ message: 'Must be a valid ISO 8601 UTC timestamp' }),
});
exports.TelemetryBatchPayloadSchema = zod_1.z.object({
    tripId: zod_1.z.string().uuid(),
    deviceId: zod_1.z.string().min(8),
    batteryPct: zod_1.z.number().int().min(0).max(100),
    isCharging: zod_1.z.boolean(),
    batteryTempC: zod_1.z.number().optional(),
    points: zod_1.z
        .array(exports.TelemetryPointSchema)
        .min(1, { message: 'Telemetry batch must contain at least 1 point' })
        .max(30, { message: 'Batch size exceeds maximum limit of 30 points' }),
});
