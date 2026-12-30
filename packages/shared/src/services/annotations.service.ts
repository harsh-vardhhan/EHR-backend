import { MEDICAL_ENTITIES, type MedicalEntityLabel } from '../constants/labels';
import { AnnotationEntity } from '../database/annotations.entity';
import { DocumentEntity } from '../database/documents.entity';
import type { Annotation, Relationship, AuditLog } from '../database/schemas';
import {
  cleanAnnotationUpdates,
  deriveDocumentStatus,
  filterUniqueAnnotations,
  generateDeterministicUuid,
  isConditionalCheckFailedError,
  isConditionalDuplicateError,
  mapAnnotationItem,
  resolveAnnotationAuditAction,
} from './annotations.helpers';
import { auditService, type AuditService } from './audit.service';
import {
  relationshipsService,
  type RelationshipsService,
} from './relationships.service';

export type { Annotation, Relationship, AuditLog };

const ASSERTIONS: ReadonlyArray<'positive' | 'negated' | 'possible'> = [
  'positive',
  'negated',
  'possible',
];

export class AnnotationsService {
  private audit: AuditService;
  private relationships: RelationshipsService;

  constructor(
    audit: AuditService = auditService,
    relationships: RelationshipsService = relationshipsService,
  ) {
    this.audit = audit;
    this.relationships = relationships;
  }

  /**
   * Generates a 100% deterministic UUID v5-compatible string derived from the entity span.
   */
  public generateDeterministicUuid(
    documentId: string,
    startOffset: number,
    endOffset: number,
    label: string,
  ): string {
    return generateDeterministicUuid(documentId, startOffset, endOffset, label);
  }

  private async syncDocumentStatus(documentId: string): Promise<void> {
    const MAX_RETRIES = 3;
    try {
      for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
        const [docRes, annotations] = await Promise.all([
          DocumentEntity.get({ id: documentId }).go({ consistent: true }),
          this.getAnnotationsByDocument(documentId, { consistent: true }),
        ]);
        const doc = docRes.data;
        if (!doc) return;

        const currentStatus = doc.status;
        const nextStatus = deriveDocumentStatus(annotations);
        if (currentStatus === nextStatus) return;

        const currentVersion = doc.statusVersion;
        const nextVersion = (currentVersion ?? 0) + 1;

        try {
          const patch = DocumentEntity.patch({ id: documentId }).set({
            status: nextStatus,
            statusVersion: nextVersion,
          });
          if (currentVersion !== undefined) {
            patch.where(({ statusVersion }, { eq }) =>
              eq(statusVersion, currentVersion),
            );
          } else {
            patch.where(({ statusVersion }, { notExists }) =>
              notExists(statusVersion),
            );
          }
          await patch.go();

          await this.audit.createAuditLog(
            documentId,
            'DOCUMENT_STATUS_UPDATED',
            `Document review status transitioned from "${currentStatus}" to "${nextStatus}".`,
          );
          return;
        } catch (error: unknown) {
          if (isConditionalCheckFailedError(error) && attempt < MAX_RETRIES) {
            continue;
          }
          throw error;
        }
      }
    } catch (error) {
      console.error(
        `Failed to sync document status for ${documentId}`,
        error,
      );
    }
  }

  async getAnnotationsByDocument(
    documentId: string,
    options?: { consistent?: boolean },
  ): Promise<Annotation[]> {
    const response = options?.consistent
      ? await AnnotationEntity.query
          .primary({ documentId })
          .go({ consistent: true })
      : await AnnotationEntity.query.primary({ documentId }).go();
    return (response.data || []).map((item) => ({
      ...item,
      id: item.annotationId,
    }));
  }

  async createAnnotation(
    data: Omit<Annotation, 'annotationId' | 'createdAt' | 'id'>,
  ): Promise<Annotation> {
    const docRes = await DocumentEntity.get({ id: data.documentId }).go();
    if (!docRes.data) {
      throw new Error(`Document with id ${data.documentId} not found`);
    }

    const existingAnnotations = await this.getAnnotationsByDocument(
      data.documentId,
    );
    const isDuplicate = existingAnnotations.some(
      (existing) =>
        existing.startOffset === data.startOffset &&
        existing.endOffset === data.endOffset &&
        existing.label === data.label,
    );

    if (isDuplicate) {
      throw new Error(
        `An annotation for label "${data.label}" at offsets [${data.startOffset}-${data.endOffset}] already exists for document ${data.documentId}`,
      );
    }

    const annotationId = this.generateDeterministicUuid(
      data.documentId,
      data.startOffset,
      data.endOffset,
      data.label,
    );

    const newAnnotation = {
      ...data,
      annotationId,
      createdAt: new Date().toISOString(),
    };

    try {
      await AnnotationEntity.create(newAnnotation).go();
    } catch (error: unknown) {
      if (isConditionalDuplicateError(error)) {
        throw new Error(
          `An annotation for label "${data.label}" at offsets [${data.startOffset}-${data.endOffset}] already exists for document ${data.documentId}`,
        );
      }
      throw error;
    }

    await this.audit.createAuditLog(
      data.documentId,
      'ANNOTATION_CREATED',
      `Clinician manually created ${data.label} annotation: "${data.text}"`,
    );
    await this.syncDocumentStatus(data.documentId);
    return {
      ...newAnnotation,
      source: newAnnotation.source,
      status: newAnnotation.status,
      label: newAnnotation.label,
      assertion: newAnnotation.assertion,
      id: annotationId,
    };
  }

  async createAnnotations(
    documentId: string,
    annotationsData: Omit<
      Annotation,
      'annotationId' | 'createdAt' | 'documentId' | 'id'
    >[],
  ): Promise<Annotation[]> {
    if (annotationsData.length === 0) return [];

    const docRes = await DocumentEntity.get({ id: documentId }).go();
    if (!docRes.data) {
      throw new Error(`Document with id ${documentId} not found`);
    }

    const existingAnnotations = await this.getAnnotationsByDocument(documentId);
    const uniqueAnnotations = filterUniqueAnnotations(
      documentId,
      existingAnnotations,
      annotationsData,
      new Date().toISOString(),
    );

    if (uniqueAnnotations.length === 0) return [];

    const createdAnnotations: Annotation[] = [];
    const results = await Promise.allSettled(
      uniqueAnnotations.map(async (item) => {
        try {
          await AnnotationEntity.create(item).go();
          createdAnnotations.push({
            ...item,
            source: item.source,
            status: item.status,
            label: item.label,
            assertion: item.assertion,
            id: item.annotationId,
          });
        } catch (error: unknown) {
          if (isConditionalDuplicateError(error)) {
            return;
          }
          throw error;
        }
      }),
    );

    const unexpectedErrors = results
      .filter((r): r is PromiseRejectedResult => r.status === 'rejected')
      .map((r) => r.reason);

    if (createdAnnotations.length > 0) {
      await this.audit.createAuditLog(
        documentId,
        'LLM_EXTRACTION_SUCCESS',
        `AI pipeline successfully completed clinical NER and extracted ${createdAnnotations.length} concepts.`,
      );
      await this.syncDocumentStatus(documentId);
    }

    if (unexpectedErrors.length > 0) {
      throw unexpectedErrors[0];
    }

    return createdAnnotations;
  }

  async updateAnnotation(
    annotationId: string,
    updates: Partial<Annotation>,
    clinician?: { sub?: string; email?: string; username?: string },
  ): Promise<Annotation> {
    const findResponse = await AnnotationEntity.query
      .bySk({ annotationId })
      .go();

    const item = findResponse.data?.[0];
    if (!item) {
      throw new Error(`Annotation with id ${annotationId} not found`);
    }
    const documentId = item.documentId;

    if (
      (updates.startOffset !== undefined &&
        updates.startOffset !== item.startOffset) ||
      (updates.endOffset !== undefined &&
        updates.endOffset !== item.endOffset) ||
      (updates.label !== undefined && updates.label !== item.label)
    ) {
      throw new Error(
        'Cannot modify startOffset, endOffset, or label on an existing annotation. Please delete the annotation and create a new one.',
      );
    }

    const cleanedUpdates = cleanAnnotationUpdates(updates);
    if (Object.keys(cleanedUpdates).length === 0) {
      return { ...item, id: item.annotationId };
    }

    try {
      const response = await AnnotationEntity.patch({
        documentId,
        annotationId,
      })
        .set(cleanedUpdates)
        .go({ response: 'all_new' });

      if (!response.data) {
        throw new Error(`Annotation with id ${annotationId} not found`);
      }

      if (updates.status === 'rejected') {
        await this.relationships.deleteRelationshipsByAnnotation(
          documentId,
          annotationId,
        );
      }

      const { actionType, description } = resolveAnnotationAuditAction(
        updates.status,
        response.data.label,
        response.data.text,
        clinician,
      );
      await this.audit.createAuditLog(documentId, actionType, description);

      if (updates.status !== undefined) {
        await this.syncDocumentStatus(documentId);
      }

      return { ...response.data, id: response.data.annotationId };
    } catch (error) {
      console.error('Error updating annotation', error);
      throw new Error(`Annotation with id ${annotationId} not found`);
    }
  }

  async searchAnnotations(filters: {
    assertion?: 'positive' | 'negated' | 'possible';
    label?: MedicalEntityLabel;
    conceptCode?: string;
  }): Promise<Annotation[]> {
    const runPartitionQuery = async (
      params: Parameters<typeof AnnotationEntity.query.byAssertionLabel>[0],
    ) => {
      const q = AnnotationEntity.query.byAssertionLabel(params);
      if (filters.conceptCode) {
        q.where(({ conceptCode }, { eq }) =>
          eq(conceptCode, filters.conceptCode!),
        );
      }
      const res = await q.go();
      return res.data || [];
    };

    try {
      if (filters.assertion && filters.label) {
        const data = await runPartitionQuery({
          assertion: filters.assertion,
          label: filters.label,
        });
        return data.map(mapAnnotationItem);
      }

      if (filters.assertion) {
        const results = await Promise.all(
          Object.values(MEDICAL_ENTITIES).map((label) =>
            runPartitionQuery({ assertion: filters.assertion!, label }),
          ),
        );
        return results.flat().map(mapAnnotationItem);
      }

      if (filters.label || filters.conceptCode) {
        const results = await Promise.all(
          ASSERTIONS.map((assertion) =>
            runPartitionQuery(
              filters.label ? { assertion, label: filters.label } : { assertion },
            ),
          ),
        );
        return results.flat().map(mapAnnotationItem);
      }

      return [];
    } catch (error) {
      console.error('Error searching annotations', error);
      return [];
    }
  }

  async deleteAnnotation(annotationId: string): Promise<void> {
    const findResponse = await AnnotationEntity.query
      .bySk({ annotationId })
      .go();

    const item = findResponse.data?.[0];
    if (!item) {
      throw new Error(`Annotation with id ${annotationId} not found`);
    }
    const documentId = item.documentId;

    await this.relationships.deleteRelationshipsByAnnotation(
      documentId,
      annotationId,
    );
    await AnnotationEntity.delete({ documentId, annotationId }).go();
    await this.audit.createAuditLog(
      documentId,
      'ANNOTATION_DELETED',
      `Clinician deleted annotation: "${item.text}"`,
    );
    await this.syncDocumentStatus(documentId);
  }

  // Backward-compatible delegates
  async getAuditLogs(documentId: string): Promise<AuditLog[]> {
    return this.audit.getAuditLogs(documentId);
  }

  async createAuditLog(
    documentId: string,
    actionType: string,
    description: string,
  ): Promise<AuditLog | undefined> {
    return this.audit.createAuditLog(documentId, actionType, description);
  }

  async getRelationshipsByDocument(documentId: string): Promise<Relationship[]> {
    return this.relationships.getRelationshipsByDocument(documentId);
  }

  async createRelationship(
    data: Omit<Relationship, 'relationshipId' | 'createdAt' | 'id'>,
  ): Promise<Relationship> {
    return this.relationships.createRelationship(data);
  }

  async createRelationships(
    documentId: string,
    relationshipsData: Omit<
      Relationship,
      'relationshipId' | 'createdAt' | 'documentId' | 'id'
    >[],
  ): Promise<Relationship[]> {
    return this.relationships.createRelationships(documentId, relationshipsData);
  }

  async deleteRelationship(
    documentId: string,
    relationshipId: string,
  ): Promise<void> {
    return this.relationships.deleteRelationship(documentId, relationshipId);
  }

  async deleteRelationshipsByAnnotation(
    documentId: string,
    annotationId: string,
  ): Promise<number> {
    return this.relationships.deleteRelationshipsByAnnotation(
      documentId,
      annotationId,
    );
  }
}

export const annotationsService = new AnnotationsService();
