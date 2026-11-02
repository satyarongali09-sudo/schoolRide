"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RequestTemporaryStopChangeSchema = exports.ReportAbsenceSchema = void 0;
const zod_1 = require("zod");
exports.ReportAbsenceSchema = zod_1.z.object({
    absenceDate: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'Date must be YYYY-MM-DD' }),
    session: zod_1.z.enum(['MORNING', 'AFTERNOON', 'BOTH']),
    reason: zod_1.z.string().trim().max(300).optional(),
});
exports.RequestTemporaryStopChangeSchema = zod_1.z.object({
    effectiveDate: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'Date must be YYYY-MM-DD' }),
    session: zod_1.z.enum(['MORNING', 'AFTERNOON']),
    originalStopId: zod_1.z.string().uuid(),
    targetStopId: zod_1.z.string().uuid(),
});
