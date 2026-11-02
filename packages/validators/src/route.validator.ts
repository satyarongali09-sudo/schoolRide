import { z } from 'zod';

export const RouteStopInputSchema = z.object({
  sequenceIndex: z.number().int().positive(),
  stopName: z.string().trim().min(2, { message: 'Stop landmark name is required' }),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  geofenceRadiusMeters: z.number().int().min(20).max(300).default(50),
  plannedArrivalTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):([0-5]\d)(:([0-5]\d))?$/, { message: 'Time must be HH:MM:SS' }),
});

export const CreateRouteSchema = z.object({
  schoolId: z.string().uuid(),
  name: z.string().trim().min(3, { message: 'Route name is required' }),
  routeType: z.enum(['MORNING_PICKUP', 'AFTERNOON_DROP', 'SPECIAL']),
  estimatedDurationMinutes: z.number().int().positive().max(300),
  stops: z
    .array(RouteStopInputSchema)
    .min(1, { message: 'A route must contain at least 1 stop' }),
});

export type RouteStopInput = z.infer<typeof RouteStopInputSchema>;
export type CreateRouteInput = z.infer<typeof CreateRouteSchema>;
