import { createHash } from 'crypto';
import type { Annotation, Document } from '../database/schemas';

/**
 * Generates a 100% deterministic UUID v5-compatible string derived from the entity span.
 * Ensures native DynamoDB uniqueness on (documentId, startOffset, endOffset, label)
 * with zero race conditions and zero extra read query overhead.
 */
export function generateDeterministicUuid(
  documentId: string,
  startOffset: number,
  endOffset: number,
  label: string,
): string {
  const input = `${documentId}:${startOffset}:${endOffset}:${label}`;
  const hash = createHash('sha256').update(input).digest('hex');
  const timeLow = hash.substring(0, 8);
  const timeMid = hash.substring(8, 12);
  const timeHiAndVersion = '5' + hash.substring(13, 16);
  const clockSeq = '8' + hash.substring(17, 20);
  const node = hash.substring(20, 32);
  return `${timeLow}-${timeMid}-${timeHiAndVersion}-${clockSeq}-${node}`;
}

export function buildAnnotationTupleKey(
  startOffset: number,
  endOffset: number,
  label: string,
): string {
  return `${startOffset}:${endOffset}:${label}`;
}

export function isConditionalCheckFailedError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return String(error).includes('ConditionalCheckFailedException');
  }
  const err = error as { name?: string; message?: string; cause?: unknown };
  if (
    err.name === 'ConditionalCheckFailedException' ||
    err.message?.includes('ConditionalCheckFailedException')
  ) {
    return true;
  }
  return err.cause ? isConditionalCheckFailedError(err.cause) : false;
}

export function isConditionalDuplicateError(error: unknown): boolean {
  const errorMsg = error instanceof Error ? error.message : String(error);
  return (
    errorMsg.includes('already exists') ||
    errorMsg.includes('ConditionalCheckFailedException')
  );
}

export function mapAnnotationItem(item: Record<string, unknown>): Annotation {
  return {
    ...item,
    id: (item.annotationId || item.id) as string,
  } as Annotation;
}

export function cleanAnnotationUpdates(
  updates: Partial<Annotation>,
): Record<string, string | number | undefined> {
  const cleaned: Record<string, string | number | undefined> = {};
  for (const [key, value] of Object.entries(updates)) {
    if (
      key !== 'annotationId' &&
      key !== 'documentId' &&
      key !== 'id' &&
      value !== undefined
    ) {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

export function deriveDocumentStatus(
  annotations: ReadonlyArray<Pick<Annotation, 'status'>>,
): Document['status'] {
  if (annotations.length === 0) {
    return 'ready_for_review';
  }
  const reviewedCount = annotations.filter(
    (ann) => ann.status !== 'suggested',
  ).length;
  if (reviewedCount === 0) {
    return 'ready_for_review';
  }
  if (reviewedCount === annotations.length) {
    return 'reviewed';
  }
  return 'in_progress';
}

export function resolveAnnotationAuditAction(
  status: Annotation['status'] | undefined,
  label: string,
  text: string,
  clinician?: { sub?: string; email?: string; username?: string },
): { actionType: string; description: string } {
  const clinicianLabel =
    clinician?.email || clinician?.username || clinician?.sub;
  const clinicianInfo = clinicianLabel ? ` (${clinicianLabel})` : '';

  if (status === 'accepted') {
    return {
      actionType: 'ANNOTATION_ACCEPTED',
      description: `Clinician${clinicianInfo} approved suggested ${label}: "${text}"`,
    };
  }
  if (status === 'rejected') {
    return {
      actionType: 'ANNOTATION_REJECTED',
      description: `Clinician${clinicianInfo} declined suggested ${label}: "${text}"`,
    };
  }
  if (status === 'corrected') {
    return {
      actionType: 'ANNOTATION_CORRECTED',
      description: `Clinician${clinicianInfo} corrected suggested ${label}: "${text}"`,
    };
  }
  return {
    actionType: 'ANNOTATION_UPDATED',
    description: `Clinician${clinicianInfo} updated annotation "${text}"`,
  };
}

export function filterUniqueAnnotations<
  T extends Omit<Annotation, 'annotationId' | 'createdAt' | 'documentId' | 'id'>,
>(
  documentId: string,
  existingAnnotations: Annotation[],
  candidates: T[],
  timestamp: string,
): Array<T & { documentId: string; annotationId: string; createdAt: string }> {
  const existingIds = new Set(existingAnnotations.map((ann) => ann.annotationId));
  const existingTupleKeys = new Set(
    existingAnnotations.map((ann) =>
      buildAnnotationTupleKey(ann.startOffset, ann.endOffset, ann.label),
    ),
  );
  const seenUuids = new Set<string>();
  const seenTupleKeys = new Set<string>();

  return candidates
    .map((data) => ({
      ...data,
      documentId,
      annotationId: generateDeterministicUuid(
        documentId,
        data.startOffset,
        data.endOffset,
        data.label,
      ),
      createdAt: timestamp,
    }))
    .filter((ann) => {
      const tupleKey = buildAnnotationTupleKey(
        ann.startOffset,
        ann.endOffset,
        ann.label,
      );
      if (
        seenUuids.has(ann.annotationId) ||
        existingIds.has(ann.annotationId) ||
        seenTupleKeys.has(tupleKey) ||
        existingTupleKeys.has(tupleKey)
      ) {
        return false;
      }
      seenUuids.add(ann.annotationId);
      seenTupleKeys.add(tupleKey);
      return true;
    });
}
