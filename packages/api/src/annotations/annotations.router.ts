import { Elysia, t } from 'elysia';
import { verifyClinicianAuth } from '../middleware/auth';
import {
  annotationsService,
  relationshipsService,
  AnnotationSchema,
  LabelSchema,
  RelationshipSchema,
  config,
} from 'shared';

const documentIdQuerySchema = t.Object({
  documentId: t.String({
    minLength: 1,
    maxLength: 100,
    pattern: '^[a-zA-Z0-9_-]+$',
    error:
      'documentId must only contain alphanumeric characters, dashes, or underscores',
  }),
});

const uuidParamSchema = t.Object({
  id: t.String({
    format: 'uuid',
    error: 'id must be a valid UUID',
  }),
});

const createAnnotationSchema = t.Object({
  documentId: t.String({ minLength: 1, error: 'documentId is required' }),
  text: t.String({
    minLength: 1,
    maxLength: 500,
    error: 'text must be 500 characters or less',
  }),
  label: LabelSchema,
  startOffset: t.Numeric({
    minimum: 0,
    error: 'startOffset must be a non-negative integer',
  }),
  endOffset: t.Numeric({
    minimum: 0,
    error: 'endOffset must be a non-negative integer',
  }),
  source: t.Union([t.Literal('human'), t.Literal('llm')], {
    error: 'source must be either "human" or "llm"',
  }),
  status: t.Optional(
    t.Union([
      t.Literal('suggested'),
      t.Literal('accepted'),
      t.Literal('rejected'),
      t.Literal('corrected'),
    ]),
  ),
  confidence: t.Optional(t.Numeric({ minimum: 0, maximum: 1 })),
  assertion: t.Optional(
    t.Union([
      t.Literal('positive'),
      t.Literal('negated'),
      t.Literal('possible'),
    ]),
  ),
  conceptCode: t.Optional(t.String()),
});

const updateAnnotationSchema = t.Partial(createAnnotationSchema);

const searchQuerySchema = t.Object({
  assertion: t.Optional(
    t.Union([
      t.Literal('positive'),
      t.Literal('negated'),
      t.Literal('possible'),
    ]),
  ),
  label: t.Optional(LabelSchema),
  conceptCode: t.Optional(t.String()),
});

const createRelationshipSchema = t.Object({
  documentId: t.String({ minLength: 1, error: 'documentId is required' }),
  sourceAnnotationId: t.String({
    format: 'uuid',
    error: 'sourceAnnotationId must be a valid UUID',
  }),
  targetAnnotationId: t.String({
    format: 'uuid',
    error: 'targetAnnotationId must be a valid UUID',
  }),
  relationType: t.String({ minLength: 1, error: 'relationType is required' }),
  confidence: t.Optional(t.Numeric({ minimum: 0, maximum: 1 })),
});

export const annotationsApp = new Elysia({ prefix: '/annotations' })
  .onError(({ error, set }) => {
    const rawMessage =
      error instanceof Error
        ? error.message
        : typeof error === 'object' && error !== null && 'message' in error
          ? String(error.message)
          : 'An unexpected error occurred';
    const isNotFound = rawMessage.toLowerCase().includes('not found');
    if (!isNotFound) {
      console.error('[annotations] Error:', error);
    }
    const isValidationError =
      rawMessage.includes('startOffset') ||
      rawMessage.includes('required') ||
      rawMessage.includes('must be');
    set.status = isNotFound ? 404 : 400;
    return {
      error: isNotFound ? 'Not Found' : 'Bad Request',
      message:
        config.isProduction && !isNotFound && !isValidationError
          ? 'An unexpected error occurred'
          : rawMessage,
    };
  })
  .get(
    '/search',
    {
      query: searchQuerySchema,
      response: t.Array(AnnotationSchema),
    },
    async ({ query }) => {
      const annotations = await annotationsService.searchAnnotations(query);
      return annotations;
    },
  )
  .get(
    '/',
    {
      query: documentIdQuerySchema,
      response: t.Array(AnnotationSchema),
    },
    async ({ query: { documentId } }) => {
      const annotations =
        await annotationsService.getAnnotationsByDocument(documentId);
      return annotations;
    },
  )
  .post(
    '/',
    {
      body: createAnnotationSchema,
      response: AnnotationSchema,
    },
    async ({ body, set }) => {
      if (body.startOffset > body.endOffset) {
        throw new Error('startOffset must be less than or equal to endOffset');
      }
      const newAnnotation = await annotationsService.createAnnotation(body);
      set.status = 201;
      return newAnnotation;
    },
  )
  .patch(
    '/:id',
    {
      params: uuidParamSchema,
      body: updateAnnotationSchema,
      response: {
        200: AnnotationSchema,
        401: t.Object({
          error: t.String(),
          message: t.String(),
        }),
      },
    },
    async ({ params: { id }, body, request, set }) => {
      if (
        body.startOffset !== undefined &&
        body.endOffset !== undefined &&
        body.startOffset > body.endOffset
      ) {
        throw new Error('startOffset must be less than or equal to endOffset');
      }

      // Global guard already enforces clinician auth on all mutations;
      // resolve clinician identity here so it is recorded in the audit log.
      const authHeader =
        request.headers.get('authorization') ||
        request.headers.get('Authorization');
      const clinician = await verifyClinicianAuth(authHeader);
      if (!clinician) {
        set.status = 401;
        return {
          error: 'Unauthorized',
          message: 'Invalid or expired clinician authentication token',
        };
      }

      const updatedAnnotation = await annotationsService.updateAnnotation(
        id,
        body,
        clinician,
      );
      return updatedAnnotation;
    },
  )
  .delete(
    '/:id',
    {
      params: uuidParamSchema,
      response: t.Object({ success: t.Boolean() }),
    },
    async ({ params: { id } }) => {
      await annotationsService.deleteAnnotation(id);
      return { success: true };
    },
  )
  .get(
    '/relationships',
    {
      query: documentIdQuerySchema,
      response: t.Array(RelationshipSchema),
    },
    async ({ query: { documentId } }) => {
      const relationships =
        await relationshipsService.getRelationshipsByDocument(documentId);
      return relationships;
    },
  )
  .post(
    '/relationships',
    {
      body: createRelationshipSchema,
      response: RelationshipSchema,
    },
    async ({ body }) => {
      const newRel = await relationshipsService.createRelationship(body);
      return newRel;
    },
  )
  .delete(
    '/relationships/:relationshipId',
    {
      params: t.Object({
        relationshipId: t.String({
          format: 'uuid',
          error: 'relationshipId must be a valid UUID',
        }),
      }),
      query: t.Object({
        documentId: t.String({ minLength: 1 }),
      }),
      response: {
        200: t.Object({ success: t.Boolean() }),
        400: t.Object({ error: t.String(), message: t.String() }),
      },
    },
    async ({ params: { relationshipId }, query: { documentId }, set }) => {
      if (!documentId) {
        set.status = 400;
        return {
          error: 'Bad Request',
          message: 'documentId query parameter is required',
        };
      }
      await relationshipsService.deleteRelationship(documentId, relationshipId);
      return { success: true };
    },
  );
