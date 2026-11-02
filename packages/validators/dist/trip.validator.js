"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UpdateBoardingStatusSchema = exports.StartTripSchema = exports.PreTripSafetyCheckSchema = void 0;
const zod_1 = require("zod");
exports.PreTripSafetyCheckSchema = zod_1.z.object({
    firstAidVerified: zod_1.z.literal(true, {
        errorMap: () => ({ message: 'First-aid kit verification is legally mandatory' }),
    }),
    fireExtinguisherVerified: zod_1.z.literal(true, {
        errorMap: () => ({ message: 'Fire extinguisher verification is legally mandatory' }),
    }),
    emergencyExitUnlocked: zod_1.z.literal(true, {
        errorMap: () => ({ message: 'Emergency exit verification is legally mandatory' }),
    }),
    driverFitnessConfirmed: zod_1.z.literal(true, {
        errorMap: () => ({ message: 'Driver fitness self-declaration is mandatory' }),
    }),
});
exports.StartTripSchema = zod_1.z.object({
    deviceFingerprint: zod_1.z.string().min(8),
    odometerReadingKm: zod_1.z.number().positive().optional(),
    preTripSafetyCheck: exports.PreTripSafetyCheckSchema,
});
exports.UpdateBoardingStatusSchema = zod_1.z.object({
    status: zod_1.z.enum(['BOARDED', 'DROPPED', 'ABSENT', 'EXCUSED_ABSENCE', 'NO_SHOW']),
    routeStopId: zod_1.z.string().uuid(),
    latitude: zod_1.z.number().min(-90).max(90).optional(),
    longitude: zod_1.z.number().min(-180).max(180).optional(),
    handoverPin: zod_1.z.string().length(4).optional(),
    deviceRecordedAt: zod_1.z.string().datetime(),
});
