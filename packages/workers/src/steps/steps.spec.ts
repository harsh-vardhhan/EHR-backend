import { describe, expect, it, mock } from 'bun:test';
import { runIngest } from './ingest';
import { runScrubPii } from './scrub-pii';
import { runSaveAnnotations } from './save-annotations';

describe('Step Functions Lambda step handlers', () => {
  it('ingests an EventBridge S3 event and flags duplicates', async () => {
    const fetchAndIngestDocument = mock(async () => ({
      id: 'note-1',
      text: 'Patient denies chest pain.',
    }));
    const getAnnotationsByDocument = mock(async () => [{ annotationId: 'a1' }]);

    const res = await runIngest(
      {
        source: 'aws.s3',
        detail: {
          bucket: { name: 'ehr-demo-docs-bucket' },
          object: { key: 'documents/note-1.txt' },
        },
      },
      {
        documentsService: { fetchAndIngestDocument } as any,
        annotationsService: { getAnnotationsByDocument } as any,
      },
    );

    expect(res).toEqual({
      documentId: 'note-1',
      bucket: 'ehr-demo-docs-bucket',
      key: 'documents/note-1.txt',
      text: 'Patient denies chest pain.',
      isDuplicate: true,
    });
    expect(fetchAndIngestDocument).toHaveBeenCalledTimes(1);
  });

  it('scrubs PII and writes de-identified text to scrubbed/', async () => {
    const send = mock(async () => ({}));
    const res = await runScrubPii(
      {
        documentId: 'note-2',
        text: 'Patient Name: John Doe\nSSN: 123-45-6789\nDenies fever.',
      },
      {
        s3Client: { send } as any,
        bucketName: 'test-bucket',
      },
    );

    expect(res.documentId).toBe('note-2');
    expect(res.scrubbedText).not.toContain('John Doe');
    expect(res.scrubbedText).not.toContain('123-45-6789');
    expect(res.detections.length).toBeGreaterThanOrEqual(2);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('saves annotations and bridges relation offsets to UUIDs', async () => {
    const createAnnotations = mock(async (_docId: string, items: any[]) =>
      items.map((item, idx) => ({
        ...item,
        id: `uuid-${idx + 1}`,
        annotationId: `uuid-${idx + 1}`,
      })),
    );
    const createRelationships = mock(async () => []);

    const res = await runSaveAnnotations(
      {
        documentId: 'note-3',
        entities: [
          {
            text: 'lisinopril',
            label: 'Medication Statement',
            start: 0,
            end: 10,
            confidence: 0.95,
            assertion: 'positive',
            concept_code: '29046',
          },
          {
            text: 'hypertension',
            label: 'Clinical Condition',
            start: 15,
            end: 27,
            confidence: 0.92,
            assertion: 'positive',
            concept_code: '38341003',
          },
        ],
        relations: [
          {
            source_start: 0,
            source_end: 10,
            target_start: 15,
            target_end: 27,
            relation: 'treatment_for',
            confidence: 0.88,
          },
        ],
      },
      {
        annotationsService: { createAnnotations, createRelationships } as any,
      },
    );

    expect(res).toEqual({ success: true, count: 2, relationshipCount: 1 });
    expect(createRelationships).toHaveBeenCalledTimes(1);
  });
});
