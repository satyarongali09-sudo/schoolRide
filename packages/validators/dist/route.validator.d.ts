import { z } from 'zod';
export declare const RouteStopInputSchema: z.ZodObject<{
    sequenceIndex: z.ZodNumber;
    stopName: z.ZodString;
    latitude: z.ZodNumber;
    longitude: z.ZodNumber;
    geofenceRadiusMeters: z.ZodDefault<z.ZodNumber>;
    plannedArrivalTime: z.ZodString;
}, "strip", z.ZodTypeAny, {
    latitude: number;
    longitude: number;
    sequenceIndex: number;
    stopName: string;
    geofenceRadiusMeters: number;
    plannedArrivalTime: string;
}, {
    latitude: number;
    longitude: number;
    sequenceIndex: number;
    stopName: string;
    plannedArrivalTime: string;
    geofenceRadiusMeters?: number | undefined;
}>;
export declare const CreateRouteSchema: z.ZodObject<{
    schoolId: z.ZodString;
    name: z.ZodString;
    routeType: z.ZodEnum<["MORNING_PICKUP", "AFTERNOON_DROP", "SPECIAL"]>;
    estimatedDurationMinutes: z.ZodNumber;
    stops: z.ZodArray<z.ZodObject<{
        sequenceIndex: z.ZodNumber;
        stopName: z.ZodString;
        latitude: z.ZodNumber;
        longitude: z.ZodNumber;
        geofenceRadiusMeters: z.ZodDefault<z.ZodNumber>;
        plannedArrivalTime: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        latitude: number;
        longitude: number;
        sequenceIndex: number;
        stopName: string;
        geofenceRadiusMeters: number;
        plannedArrivalTime: string;
    }, {
        latitude: number;
        longitude: number;
        sequenceIndex: number;
        stopName: string;
        plannedArrivalTime: string;
        geofenceRadiusMeters?: number | undefined;
    }>, "many">;
}, "strip", z.ZodTypeAny, {
    schoolId: string;
    name: string;
    routeType: "MORNING_PICKUP" | "AFTERNOON_DROP" | "SPECIAL";
    estimatedDurationMinutes: number;
    stops: {
        latitude: number;
        longitude: number;
        sequenceIndex: number;
        stopName: string;
        geofenceRadiusMeters: number;
        plannedArrivalTime: string;
    }[];
}, {
    schoolId: string;
    name: string;
    routeType: "MORNING_PICKUP" | "AFTERNOON_DROP" | "SPECIAL";
    estimatedDurationMinutes: number;
    stops: {
        latitude: number;
        longitude: number;
        sequenceIndex: number;
        stopName: string;
        plannedArrivalTime: string;
        geofenceRadiusMeters?: number | undefined;
    }[];
}>;
export type RouteStopInput = z.infer<typeof RouteStopInputSchema>;
export type CreateRouteInput = z.infer<typeof CreateRouteSchema>;
//# sourceMappingURL=route.validator.d.ts.map