import { z } from 'zod';

export const PreTripSafetyCheckSchema = z.object({
  firstAidVerified: z.literal(true, {
    errorMap: () => ({ message: 'First-aid kit verification is legally mandatory' }),
  }),
  fireExtinguisherVerified: z.literal(true, {
    errorMap: () => ({ message: 'Fire extinguisher verification is legally mandatory' }),
  }),
  emergencyExitUnlocked: z.literal(true, {
    errorMap: () => ({ message: 'Emergency exit verification is legally mandatory' }),
  }),
  driverFitnessConfirmed: z.literal(true, {
    errorMap: () => ({ message: 'Driver fitness self-declaration is mandatory' }),
  }),
});

export const StartTripSchema = z.object({
  deviceFingerprint: z.string().min(8),
  odometerReadingKm: z.number().positive().optional(),
  preTripSafetyCheck: PreTripSafetyCheckSchema,
});

export const UpdateBoardingStatusSchema = z.object({
  status: z.enum(['BOARDED', 'DROPPED', 'ABSENT', 'EXCUSED_ABSENCE', 'NO_SHOW']),
  routeStopId: z.string().uuid(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  handoverPin: z.string().length(4).optional(),
  deviceRecordedAt: z.string().datetime(),
});

export type PreTripSafetyCheckInput = z.infer<typeof PreTripSafetyCheckSchema>;
export type StartTripInput = z.infer<typeof StartTripSchema>;
export type UpdateBoardingStatusInput = z.infer<typeof UpdateBoardingStatusSchema>;
