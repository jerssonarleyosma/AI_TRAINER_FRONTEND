import { ApiError } from '../../../shared/api/errors';
import { createApiClient } from '../../../shared/api/client';
import type { JsonBody } from '../../../shared/api/http';
import {
  checkpointResultResponseSchema,
  asesorDashboardSummaryResponseSchema,
  curriculumResponseSchema,
  documentListResponseSchema,
  formadorDashboardSummaryResponseSchema,
  quizResultResponseSchema,
  trainingAssignmentChangeResponseSchema,
  trainingAssignmentDirectoryResponseSchema,
  trainingAssignmentRevokeResponseSchema,
  trainingDocumentResponseSchema,
  updatedResponseSchema,
  uploadUrlResponseSchema,
  type DocumentAudience,
  type TrainingLesson,
  type TrainingQuiz,
} from './contracts';

export type UploadInput = {
  title: string;
  description?: string;
  campaign: string;
  audience?: DocumentAudience;
  fileName: string;
  mimeType:
    | 'application/pdf'
    | 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    | 'text/plain'
    | 'text/markdown';
  fileSize: number;
};

export type LessonRevision = Pick<
  TrainingLesson,
  | 'title'
  | 'summary'
  | 'mentorScript'
  | 'keyPoints'
  | 'criticalErrors'
  | 'checkpointQuestion'
  | 'estimatedMinutes'
>;

export type QuizRevision = Pick<
  TrainingQuiz,
  'question' | 'options' | 'difficulty'
> & {
  correctIndex: number;
  explanation: string;
};

export function uploadToSignedUrl(
  signedUrl: string,
  file: File,
  mimeType: UploadInput['mimeType'],
  onProgress: (progress: number) => void,
  signal?: AbortSignal,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('PUT', signedUrl);
    request.timeout = 240_000;
    request.setRequestHeader('Content-Type', mimeType);
    request.setRequestHeader('cache-control', 'max-age=3600');
    request.setRequestHeader('x-upsert', 'false');
    request.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    });
    request.addEventListener('load', () => {
      if (request.status >= 200 && request.status < 300) {
        onProgress(100);
        resolve();
      } else {
        reject(new ApiError('http', { status: request.status }));
      }
    });
    request.addEventListener('error', () => reject(new ApiError('network')));
    request.addEventListener('timeout', () => reject(new ApiError('timeout')));
    request.addEventListener('abort', () => reject(new ApiError('aborted')));

    if (signal?.aborted) {
      request.abort();
      return;
    }
    signal?.addEventListener('abort', () => request.abort(), { once: true });
    request.send(file);
  });
}

export function createTrainingApi(client = createApiClient()) {
  return {
    listDocuments(signal?: AbortSignal) {
      return client.get('/api/training/documents', documentListResponseSchema, {
        ...(signal ? { signal } : {}),
      });
    },
    getFormadorDashboardSummary(signal?: AbortSignal) {
      return client.get(
        '/api/training/formador/dashboard',
        formadorDashboardSummaryResponseSchema,
        { ...(signal ? { signal } : {}) },
      );
    },
    getAsesorDashboardSummary(signal?: AbortSignal) {
      return client.get(
        '/api/training/asesor/dashboard',
        asesorDashboardSummaryResponseSchema,
        { ...(signal ? { signal } : {}) },
      );
    },
    getFormadorAssignments(signal?: AbortSignal) {
      return client.get(
        '/api/training/formador/assignments',
        trainingAssignmentDirectoryResponseSchema,
        { ...(signal ? { signal } : {}) },
      );
    },
    assignDocument(
      advisorId: string,
      documentId: string,
      signal?: AbortSignal,
    ) {
      return client.post(
        '/api/training/formador/assignments',
        trainingAssignmentChangeResponseSchema,
        { advisorId, documentId },
        { expectedStatus: 201, ...(signal ? { signal } : {}) },
      );
    },
    revokeDocument(
      advisorId: string,
      documentId: string,
      signal?: AbortSignal,
    ) {
      return client.post(
        '/api/training/formador/assignments/revoke',
        trainingAssignmentRevokeResponseSchema,
        { advisorId, documentId },
        { ...(signal ? { signal } : {}) },
      );
    },
    getCurriculum(documentId: string, signal?: AbortSignal) {
      return client.get(
        `/api/training/documents/${documentId}/curriculum`,
        curriculumResponseSchema,
        { ...(signal ? { signal } : {}) },
      );
    },
    createUploadUrl(input: UploadInput, signal?: AbortSignal) {
      const body: JsonBody = {
        title: input.title,
        campaign: input.campaign,
        audience: input.audience ?? 'training',
        fileName: input.fileName,
        mimeType: input.mimeType,
        fileSize: input.fileSize,
        ...(input.description ? { description: input.description } : {}),
      };
      return client.post(
        '/api/training/documents/upload-url',
        uploadUrlResponseSchema,
        body,
        { expectedStatus: 201, ...(signal ? { signal } : {}) },
      );
    },
    processDocument(documentId: string, signal?: AbortSignal) {
      return client.post(
        `/api/training/documents/${documentId}/process`,
        curriculumResponseSchema,
        {},
        {
          timeoutMs: 240_000,
          ...(signal ? { signal } : {}),
        },
      );
    },
    publishDocument(documentId: string, signal?: AbortSignal) {
      return client.patch(
        `/api/training/documents/${documentId}/publish`,
        trainingDocumentResponseSchema,
        {},
        { ...(signal ? { signal } : {}) },
      );
    },
    updateAudience(
      documentId: string,
      audience: DocumentAudience,
      signal?: AbortSignal,
    ) {
      return client.patch(
        `/api/training/documents/${documentId}/audience`,
        trainingDocumentResponseSchema,
        { audience },
        { ...(signal ? { signal } : {}) },
      );
    },
    updateLesson(
      documentId: string,
      lessonId: string,
      revision: LessonRevision,
      signal?: AbortSignal,
    ) {
      const checkpointQuestion = revision.checkpointQuestion;
      if (
        checkpointQuestion.correctIndex === undefined ||
        checkpointQuestion.expectedAnswer === undefined ||
        checkpointQuestion.feedback === undefined
      ) {
        throw new ApiError('contract');
      }
      const body: JsonBody = {
        title: revision.title,
        summary: revision.summary,
        mentorScript: revision.mentorScript,
        keyPoints: revision.keyPoints,
        criticalErrors: revision.criticalErrors,
        estimatedMinutes: revision.estimatedMinutes,
        checkpointQuestion: {
          question: checkpointQuestion.question,
          options: checkpointQuestion.options,
          correctIndex: checkpointQuestion.correctIndex,
          expectedAnswer: checkpointQuestion.expectedAnswer,
          feedback: checkpointQuestion.feedback,
        },
      };
      return client.patch(
        `/api/training/documents/${documentId}/lessons/${lessonId}`,
        updatedResponseSchema,
        body,
        { ...(signal ? { signal } : {}) },
      );
    },
    updateQuiz(
      documentId: string,
      quizId: string,
      revision: QuizRevision,
      signal?: AbortSignal,
    ) {
      const body: JsonBody = {
        question: revision.question,
        options: revision.options,
        correctIndex: revision.correctIndex,
        explanation: revision.explanation,
        difficulty: revision.difficulty,
      };
      return client.patch(
        `/api/training/documents/${documentId}/quizzes/${quizId}`,
        updatedResponseSchema,
        body,
        { ...(signal ? { signal } : {}) },
      );
    },
    submitCheckpoint(
      lessonId: string,
      selectedIndex: number,
      signal?: AbortSignal,
    ) {
      return client.post(
        `/api/training/lessons/${lessonId}/checkpoint`,
        checkpointResultResponseSchema,
        { selectedIndex },
        { ...(signal ? { signal } : {}) },
      );
    },
    submitQuiz(quizId: string, selectedIndex: number, signal?: AbortSignal) {
      return client.post(
        `/api/training/quizzes/${quizId}/submit`,
        quizResultResponseSchema,
        { selectedIndex },
        { ...(signal ? { signal } : {}) },
      );
    },
  };
}
