"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CreateRouteSchema = exports.RouteStopInputSchema = void 0;
const zod_1 = require("zod");
exports.RouteStopInputSchema = zod_1.z.object({
    sequenceIndex: zod_1.z.number().int().positive(),
    stopName: zod_1.z.string().trim().min(2, { message: 'Stop landmark name is required' }),
    latitude: zod_1.z.number().min(-90).max(90),
    longitude: zod_1.z.number().min(-180).max(180),
    geofenceRadiusMeters: zod_1.z.number().int().min(20).max(300).default(50),
    plannedArrivalTime: zod_1.z
        .string()
        .regex(/^([01]\d|2[0-3]):([0-5]\d)(:([0-5]\d))?$/, { message: 'Time must be HH:MM:SS' }),
});
exports.CreateRouteSchema = zod_1.z.object({
    schoolId: zod_1.z.string().uuid(),
    name: zod_1.z.string().trim().min(3, { message: 'Route name is required' }),
    routeType: zod_1.z.enum(['MORNING_PICKUP', 'AFTERNOON_DROP', 'SPECIAL']),
    estimatedDurationMinutes: zod_1.z.number().int().positive().max(300),
    stops: zod_1.z
        .array(exports.RouteStopInputSchema)
        .min(1, { message: 'A route must contain at least 1 stop' }),
});
