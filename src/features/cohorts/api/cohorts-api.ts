import { createApiClient } from '../../../shared/api/client';
import {
  bulkEnrollResponseSchema,
  campaignMutationResponseSchema,
  campaignsResponseSchema,
  cohortCalendarResponseSchema,
  cohortMutationResponseSchema,
  cohortProgressResponseSchema,
  cohortsResponseSchema,
  createdAdvisorResponseSchema,
  directoryUsersResponseSchema,
  okFlagResponseSchema,
} from './contracts';

export function createCohortsApi(client = createApiClient()) {
  return {
    listCampaigns(signal?: AbortSignal) {
      return client.get('/api/campaigns', campaignsResponseSchema, {
        ...(signal ? { signal } : {}),
      });
    },
    createCampaign(input: { name: string; description?: string | null; isActive?: boolean }) {
      return client.post('/api/campaigns', campaignMutationResponseSchema, input, {
        expectedStatus: 201,
        retryCsrfOnce: true,
      });
    },
    updateCampaign(
      id: string,
      input: { name?: string; description?: string | null; isActive?: boolean },
    ) {
      return client.patch(`/api/campaigns/${id}`, campaignMutationResponseSchema, input, {
        retryCsrfOnce: true,
      });
    },
    deleteCampaign(id: string) {
      return client.del(`/api/campaigns/${id}`, okFlagResponseSchema, {
        retryCsrfOnce: true,
      });
    },
    assignFormador(campaignId: string, formadorId: string) {
      return client.post(
        `/api/campaigns/${campaignId}/formadores`,
        okFlagResponseSchema,
        { formadorId },
        { retryCsrfOnce: true },
      );
    },
    removeFormador(campaignId: string, formadorId: string) {
      return client.del(
        `/api/campaigns/${campaignId}/formadores/${formadorId}`,
        okFlagResponseSchema,
        { retryCsrfOnce: true },
      );
    },
    listFormadores(signal?: AbortSignal) {
      return client.get('/api/campaigns/directory/formadores', directoryUsersResponseSchema, {
        ...(signal ? { signal } : {}),
      });
    },
    listAsesores(signal?: AbortSignal, campaignId?: string) {
      const qs = campaignId ? `?campaignId=${encodeURIComponent(campaignId)}` : '';
      return client.get(`/api/campaigns/directory/asesores${qs}`, directoryUsersResponseSchema, {
        ...(signal ? { signal } : {}),
      });
    },
    listCohorts(signal?: AbortSignal) {
      return client.get('/api/cohorts', cohortsResponseSchema, {
        ...(signal ? { signal } : {}),
      });
    },
    createCohort(input: {
      campaignId: string;
      name: string;
      startDate: string;
      endDate: string;
      defaultStartTime: string;
      defaultEndTime: string;
      includeWeekends: boolean;
      status?: 'draft' | 'active' | 'completed';
    }) {
      return client.post('/api/cohorts', cohortMutationResponseSchema, input, {
        expectedStatus: 201,
      });
    },
    updateDay(
      cohortId: string,
      dayId: string,
      input: {
        title?: string;
        startTime?: string;
        endTime?: string;
        notes?: string | null;
        isAiEnabled?: boolean;
        isFutureUnlocked?: boolean;
      },
    ) {
      return client.patch(
        `/api/cohorts/${cohortId}/days/${dayId}`,
        okFlagResponseSchema,
        input,
      );
    },
    addDayItem(
      cohortId: string,
      dayId: string,
      input: { documentId: string; itemOrder?: number; isRequired?: boolean },
    ) {
      return client.post(
        `/api/cohorts/${cohortId}/days/${dayId}/items`,
        okFlagResponseSchema,
        input,
        { expectedStatus: 201 },
      );
    },
    removeDayItem(cohortId: string, dayId: string, itemId: string) {
      return client.del(
        `/api/cohorts/${cohortId}/days/${dayId}/items/${itemId}`,
        okFlagResponseSchema,
      );
    },
    enrollAdvisor(cohortId: string, input: { asesorId: string; entryDate?: string }) {
      return client.post(
        `/api/cohorts/${cohortId}/enrollments`,
        okFlagResponseSchema,
        input,
        { expectedStatus: 201, retryCsrfOnce: true },
      );
    },
    bulkEnrollAdvisors(
      cohortId: string,
      input: { asesorIds: string[]; entryDate?: string },
    ) {
      return client.post(
        `/api/cohorts/${cohortId}/enrollments/bulk`,
        bulkEnrollResponseSchema,
        input,
        { expectedStatus: 201, retryCsrfOnce: true },
      );
    },
    createAdvisor(input: {
      firstName: string;
      lastName: string;
      email: string;
      password: string;
      campaignId?: string;
    }) {
      return client.post('/api/cohorts/advisors', createdAdvisorResponseSchema, input, {
        expectedStatus: 201,
        retryCsrfOnce: true,
      });
    },
    getCalendar(cohortId: string, signal?: AbortSignal) {
      return client.get(`/api/cohorts/${cohortId}/calendar`, cohortCalendarResponseSchema, {
        ...(signal ? { signal } : {}),
      });
    },
    getProgress(cohortId: string, signal?: AbortSignal) {
      return client.get(`/api/cohorts/${cohortId}/progress`, cohortProgressResponseSchema, {
        ...(signal ? { signal } : {}),
      });
    },
  };
}
