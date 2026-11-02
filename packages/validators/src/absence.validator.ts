import { z } from 'zod';

export const ReportAbsenceSchema = z.object({
  absenceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'Date must be YYYY-MM-DD' }),
  session: z.enum(['MORNING', 'AFTERNOON', 'BOTH']),
  reason: z.string().trim().max(300).optional(),
});

export const RequestTemporaryStopChangeSchema = z.object({
  effectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'Date must be YYYY-MM-DD' }),
  session: z.enum(['MORNING', 'AFTERNOON']),
  originalStopId: z.string().uuid(),
  targetStopId: z.string().uuid(),
});

export type ReportAbsenceInput = z.infer<typeof ReportAbsenceSchema>;
export type RequestTemporaryStopChangeInput = z.infer<typeof RequestTemporaryStopChangeSchema>;
