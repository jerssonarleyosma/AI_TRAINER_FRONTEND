import { z } from 'zod';

function cohortSuccessSchema<T extends z.ZodType>(data: T) {
  return z.union([
    z.object({
      success: z.literal(true),
      data,
      message: z.string(),
    }),
    z.object({
      ok: z.literal(true),
      data,
    }),
  ]);
}

export const directoryUserSchema = z.object({
  id: z.uuid(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  roleName: z.string().nullable().optional(),
});

export const campaignSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string().nullable(),
  isActive: z.boolean(),
  createdBy: z.uuid().nullable(),
  createdAt: z.string(),
  formadores: z.array(directoryUserSchema),
});

export const cohortSchema = z.object({
  id: z.uuid(),
  campaignId: z.uuid(),
  campaignName: z.string(),
  formadorId: z.uuid().nullable(),
  name: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  defaultStartTime: z.string(),
  defaultEndTime: z.string(),
  status: z.enum(['draft', 'active', 'completed']),
  createdAt: z.string(),
});

export const calendarItemSchema = z.object({
  id: z.uuid(),
  scheduleDayId: z.uuid(),
  documentId: z.uuid(),
  documentTitle: z.string(),
  itemOrder: z.number().int(),
  isRequired: z.boolean(),
  passed: z.boolean(),
  latestExamStatus: z.string().nullable(),
  bestGrade: z.number().nullable(),
  passingGrade: z.number(),
  canAccess: z.boolean(),
});

export const computedDaySchema = z.object({
  id: z.uuid(),
  cohortId: z.uuid(),
  dayNumber: z.number().int(),
  scheduledDate: z.string(),
  startTime: z.string(),
  endTime: z.string(),
  title: z.string(),
  notes: z.string().nullable(),
  isAiEnabled: z.boolean(),
  isFutureUnlocked: z.boolean(),
  visualStatus: z.enum([
    'completed',
    'live_formador',
    'ai_autonomous',
    'catch_up',
    'locked_previous_day',
    'locked_future',
  ]),
  isCompleted: z.boolean(),
  isUnlocked: z.boolean(),
  blockingDayNumber: z.number().int().nullable(),
  items: z.array(calendarItemSchema),
});

export const advisorProgressSchema = z.object({
  asesorId: z.uuid(),
  asesorName: z.string(),
  entryDate: z.string(),
  currentDayNumber: z.number().int(),
  completedDays: z.number().int(),
  totalDays: z.number().int(),
  pendingCatchupDays: z.number().int(),
  progressPercent: z.number().int(),
  status: z.enum(['up_to_date', 'catching_up', 'behind', 'completed']),
  nextRequiredDayNumber: z.number().int().nullable(),
  nextRequiredDocumentId: z.uuid().nullable(),
});

export const campaignsResponseSchema = cohortSuccessSchema(
  z.object({ campaigns: z.array(campaignSchema) }),
);
export const campaignMutationResponseSchema = cohortSuccessSchema(
  z.object({ campaign: campaignSchema }),
);
export const directoryUsersResponseSchema = cohortSuccessSchema(
  z.object({ users: z.array(directoryUserSchema) }),
);
export const cohortsResponseSchema = cohortSuccessSchema(
  z.object({ cohorts: z.array(cohortSchema) }),
);
export const cohortMutationResponseSchema = cohortSuccessSchema(
  z.object({ cohort: cohortSchema }),
);
export const cohortCalendarResponseSchema = cohortSuccessSchema(
  z.object({
    cohort: cohortSchema,
    days: z.array(computedDaySchema),
    summary: advisorProgressSchema.nullable(),
    advisorSummaries: z.array(advisorProgressSchema).optional(),
  }),
);
export const cohortProgressResponseSchema = cohortSuccessSchema(
  z.object({
    cohort: cohortSchema,
    advisors: z.array(advisorProgressSchema),
  }),
);
export const okFlagResponseSchema = cohortSuccessSchema(z.record(z.string(), z.boolean()));
export const bulkEnrollResponseSchema = cohortSuccessSchema(
  z.object({ enrolledCount: z.number().int() }),
);
export const createdAdvisorResponseSchema = cohortSuccessSchema(
  z.object({ user: directoryUserSchema }),
);

export type DirectoryUser = z.infer<typeof directoryUserSchema>;
export type Campaign = z.infer<typeof campaignSchema>;
export type Cohort = z.infer<typeof cohortSchema>;
export type CalendarItem = z.infer<typeof calendarItemSchema>;
export type ComputedCalendarDay = z.infer<typeof computedDaySchema>;
export type AdvisorProgressSummary = z.infer<typeof advisorProgressSchema>;
