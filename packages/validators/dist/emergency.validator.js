"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EmergencyCampusClosureSchema = exports.ReportIncidentSchema = void 0;
const zod_1 = require("zod");
exports.ReportIncidentSchema = zod_1.z.object({
    tripId: zod_1.z.string().uuid(),
    category: zod_1.z.enum([
        'BREAKDOWN',
        'TRAFFIC_DELAY',
        'ACCIDENT',
        'MEDICAL_EMERGENCY',
        'DETOUR',
        'SOS',
    ]),
    severity: zod_1.z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']),
    description: zod_1.z.string().trim().min(5).max(500),
    latitude: zod_1.z.number().min(-90).max(90).optional(),
    longitude: zod_1.z.number().min(-180).max(180).optional(),
    reliefVehicleId: zod_1.z.string().uuid().optional(),
});
exports.EmergencyCampusClosureSchema = zod_1.z.object({
    schoolId: zod_1.z.string().uuid(),
    closureDate: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'Date must be YYYY-MM-DD' }),
    reasonCategory: zod_1.z.string().trim().min(3),
    officialAnnouncementText: zod_1.z.string().trim().min(10).max(1000),
    cancelActiveTrips: zod_1.z.boolean().default(true),
});
