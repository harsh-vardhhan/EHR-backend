import { describe, expect, it, mock } from 'bun:test';
import { runIngest } from './ingest';
import { runScrubPii } from './scrub-pii';
import { runSaveAnnotations } from './save-annotations';

describe('Step Functions Lambda step handlers', () => {
  it('ingests an EventBridge S3 event, omits raw text, and flags duplicates', async () => {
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
      isDuplicate: true,
    });
    expect(fetchAndIngestDocument).toHaveBeenCalledTimes(1);
  });

  it('scrubs PII using scrubTextMl and writes de-identified text to scrubbed/', async () => {
    const send = mock(async () => ({}));
    const scrubTextMl = mock(async () => ({
      scrubbedText: 'Patient Name: [NAMEXXXX]\nSSN: [SSNXXXXXXX]\nDenies fever.',
      detections: [
        { text: 'John Doe', type: 'NAME' as const, start: 14, end: 22 },
        { text: '123-45-6789', type: 'SSN' as const, start: 28, end: 39 },
      ],
    }));

    const res = await runScrubPii(
      {
        documentId: 'note-2',
        text: 'Patient Name: John Doe\nSSN: 123-45-6789\nDenies fever.',
      },
      {
        s3Client: { send } as any,
        piiScrubber: { scrubTextMl } as any,
        bucketName: 'test-bucket',
      },
    );

    expect(res.documentId).toBe('note-2');
    expect(res.scrubbedText).not.toContain('John Doe');
    expect(scrubTextMl).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('saves annotations and resolves relationships on retry when annotations already exist', async () => {
    // Simulate retry: createAnnotations returns [] because rows were already written.
    const createAnnotations = mock(async () => []);
    const getAnnotationsByDocument = mock(async () => [
      {
        id: 'uuid-1',
        annotationId: 'uuid-1',
        startOffset: 0,
        endOffset: 10,
      },
      {
        id: 'uuid-2',
        annotationId: 'uuid-2',
        startOffset: 15,
        endOffset: 27,
      },
    ]);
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
        annotationsService: {
          createAnnotations,
          getAnnotationsByDocument,
          createRelationships,
        } as any,
      },
    );

    expect(res).toEqual({ success: true, count: 0, relationshipCount: 1 });
    expect(createRelationships).toHaveBeenCalledTimes(1);
  });
});
