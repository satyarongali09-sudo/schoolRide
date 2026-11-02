import { z } from 'zod';

export const TelemetryPointSchema = z.object({
  idempotencyKey: z.string().uuid({ message: 'Idempotency key must be a valid UUIDv4' }),
  sequenceNumber: z.number().int().nonnegative().optional(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  speedKmh: z
    .number()
    .min(0)
    .max(110, { message: 'Speed exceeds maximum permissible commercial bus speed (110 km/h)' }),
  heading: z.number().min(0).max(360),
  accuracyMeters: z.number().min(0).max(200, { message: 'GPS accuracy too low (>200m)' }),
  deviceRecordedAt: z.string().datetime({ message: 'Must be a valid ISO 8601 UTC timestamp' }),
});

export const TelemetryBatchPayloadSchema = z.object({
  tripId: z.string().uuid(),
  deviceId: z.string().min(8),
  batteryPct: z.number().int().min(0).max(100),
  isCharging: z.boolean(),
  batteryTempC: z.number().optional(),
  points: z
    .array(TelemetryPointSchema)
    .min(1, { message: 'Telemetry batch must contain at least 1 point' })
    .max(30, { message: 'Batch size exceeds maximum limit of 30 points' }),
});

export type TelemetryPointInput = z.infer<typeof TelemetryPointSchema>;
export type TelemetryBatchPayloadInput = z.infer<typeof TelemetryBatchPayloadSchema>;
