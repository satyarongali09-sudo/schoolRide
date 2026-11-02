import { z } from 'zod';

export const ReportIncidentSchema = z.object({
  tripId: z.string().uuid(),
  category: z.enum([
    'BREAKDOWN',
    'TRAFFIC_DELAY',
    'ACCIDENT',
    'MEDICAL_EMERGENCY',
    'DETOUR',
    'SOS',
  ]),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']),
  description: z.string().trim().min(5).max(500),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  reliefVehicleId: z.string().uuid().optional(),
});

export const EmergencyCampusClosureSchema = z.object({
  schoolId: z.string().uuid(),
  closureDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'Date must be YYYY-MM-DD' }),
  reasonCategory: z.string().trim().min(3),
  officialAnnouncementText: z.string().trim().min(10).max(1000),
  cancelActiveTrips: z.boolean().default(true),
});

export type ReportIncidentInput = z.infer<typeof ReportIncidentSchema>;
export type EmergencyCampusClosureInput = z.infer<typeof EmergencyCampusClosureSchema>;
