import {
  annotationsService,
  type Annotation,
  type MedicalEntityLabel,
  type Relationship,
} from 'shared';

export interface PostprocessEntity {
  text: string;
  label: MedicalEntityLabel | string;
  start: number;
  end: number;
  confidence: number;
  assertion: 'positive' | 'negated' | 'possible';
  concept_code?: string;
}

export interface PostprocessRelation {
  source_start: number;
  source_end: number;
  target_start: number;
  target_end: number;
  relation: string;
  confidence: number;
}

export interface SaveAnnotationsInput {
  documentId: string;
  entities?: PostprocessEntity[];
  relations?: PostprocessRelation[];
}

export interface SaveAnnotationsResult {
  success: boolean;
  count: number;
  relationshipCount: number;
}

export async function runSaveAnnotations(
  input: SaveAnnotationsInput,
  deps = { annotationsService },
): Promise<SaveAnnotationsResult> {
  const { documentId } = input;
  const entities = input.entities ?? [];
  const relations = input.relations ?? [];

  if (!documentId) {
    throw new Error('documentId is required to save annotations.');
  }

  if (entities.length === 0) {
    return { success: true, count: 0, relationshipCount: 0 };
  }

  const annotationsToCreate: Omit<
    Annotation,
    'annotationId' | 'createdAt' | 'documentId' | 'id'
  >[] = entities.map((ent) => ({
    text: ent.text,
    label: ent.label as MedicalEntityLabel,
    startOffset: ent.start,
    endOffset: ent.end,
    source: 'llm' as const,
    status: 'suggested' as const,
    confidence: ent.confidence,
    assertion: ent.assertion,
    conceptCode: ent.concept_code ?? '',
  }));

  const savedAnnotations = await deps.annotationsService.createAnnotations(
    documentId,
    annotationsToCreate,
  );

  // Merge newly created and already-existing annotations so retries after a
  // partial failure (annotations written, relationships failed) still resolve
  // every offset back to its annotation UUID.
  const existingAnnotations =
    (await deps.annotationsService.getAnnotationsByDocument?.(documentId)) ??
    [];
  const byId = new Map<string, Annotation>();
  for (const ann of [...existingAnnotations, ...savedAnnotations]) {
    const annId = ann.id || ann.annotationId;
    if (annId) byId.set(annId, ann);
  }
  const allAnnotations = Array.from(byId.values());

  const relationshipsToCreate: Omit<
    Relationship,
    'relationshipId' | 'createdAt' | 'documentId' | 'id'
  >[] = [];

  for (const rel of relations) {
    const sourceAnn = allAnnotations.find(
      (ann) =>
        ann.startOffset === rel.source_start &&
        ann.endOffset === rel.source_end,
    );
    const targetAnn = allAnnotations.find(
      (ann) =>
        ann.startOffset === rel.target_start &&
        ann.endOffset === rel.target_end,
    );

    if (sourceAnn && targetAnn) {
      const sourceId = sourceAnn.id || sourceAnn.annotationId;
      const targetId = targetAnn.id || targetAnn.annotationId;
      if (sourceId && targetId) {
        relationshipsToCreate.push({
          sourceAnnotationId: sourceId,
          targetAnnotationId: targetId,
          relationType: rel.relation,
          confidence: rel.confidence,
        });
      }
    }
  }

  if (relationshipsToCreate.length > 0) {
    await deps.annotationsService.createRelationships(
      documentId,
      relationshipsToCreate,
    );
  }

  return {
    success: true,
    count: savedAnnotations.length,
    relationshipCount: relationshipsToCreate.length,
  };
}

export const handler = async (
  input: SaveAnnotationsInput,
): Promise<SaveAnnotationsResult> => runSaveAnnotations(input);
