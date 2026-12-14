import { Elysia, t } from 'elysia';
import {
  DocumentSchema,
  AuditLogSchema,
  documentsService,
  auditService,
} from 'shared';

const idPattern = /^[a-zA-Z0-9_-]+$/;

// Native TypeBox id validation schema
const idParamSchema = t.Object({
  id: t.String({
    minLength: 1,
    maxLength: 100,
    pattern: idPattern.source,
    error:
      'id must only contain alphanumeric characters, dashes, or underscores',
  }),
});

export const documentsApp = new Elysia({ prefix: '/documents' })
  .onError(({ error, set }) => {
    const message =
      error instanceof Error
        ? error.message
        : typeof error === 'object' && error !== null && 'message' in error
          ? String(error.message)
          : 'An unexpected error occurred';
    const isNotFound = message.toLowerCase().includes('not found');
    set.status = isNotFound ? 404 : 500;
    return {
      error: isNotFound ? 'Not Found' : 'Internal Server Error',
      message,
    };
  })
  .get(
    '/',
    {
      response: t.Array(DocumentSchema),
    },
    async () => {
      const docs = await documentsService.getDocuments();
      return docs;
    },
  )
  .get(
    '/:id',
    {
      params: idParamSchema,
      response: DocumentSchema,
    },
    async ({ params: { id } }) => {
      const doc = await documentsService.getDocument(id);
      return doc;
    },
  )
  .get(
    '/:id/audit',
    {
      params: idParamSchema,
      response: t.Array(AuditLogSchema),
    },
    async ({ params: { id } }) => {
      const auditLogs = await auditService.getAuditLogs(id);
      return auditLogs;
    },
  );
