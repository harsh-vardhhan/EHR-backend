import { describe, expect, it, mock } from 'bun:test';
import type { S3Client } from '@aws-sdk/client-s3';
import {
  MEDICAL_ENTITIES,
  type AnnotationsService,
  type ExtractionResult,
} from 'shared';
import { MastraService } from './mastra.service';
import type { PiiScrubberService } from './pii-scrubber.service';

describe('MastraService workflow', () => {
  it('runs check-duplicate, scrub-pii, s3 save, extraction, and resolve-and-save for a new document', async () => {
    const getAnnotationsByDocument = mock(async () => []);
    const createAnnotations = mock(async (docId: string, anns: any[]) =>
      anns.map((a, idx) => ({
        ...a,
        id: `ann-${idx + 1}`,
        annotationId: `ann-${idx + 1}`,
        documentId: docId,
      })),
    );
    const createRelationships = mock(async () => []);

    const mockAnnotations = {
      getAnnotationsByDocument,
      createAnnotations,
      createRelationships,
    } as unknown as AnnotationsService;

    const s3Send = mock(async () => ({}));
    const mockS3 = { send: s3Send } as unknown as S3Client;

    const scrubTextMl = mock(async (text: string) => ({
      scrubbedText: text.replace('John Doe', '[NAMEXXX]'),
      detections: [{ text: 'John Doe', type: 'NAME' as const, start: 0, end: 8 }],
    }));
    const mockScrubber = { scrubTextMl } as unknown as PiiScrubberService;

    const extractionResult: ExtractionResult = {
      entities: [
        {
          text: 'migraine',
          label: MEDICAL_ENTITIES.CONDITION,
          confidence: 0.95,
          assertion: 'positive',
          conceptCode: 'OMOP-123',
          startOffset: 14,
          endOffset: 22,
        },
        {
          text: 'sumatriptan',
          label: MEDICAL_ENTITIES.MEDICATION,
          confidence: 0.92,
          assertion: 'positive',
          conceptCode: 'OMOP-456',
          startOffset: 35,
          endOffset: 46,
        },
      ],
      relations: [
        {
          sourceStart: 35,
          sourceEnd: 46,
          targetStart: 14,
          targetEnd: 22,
          relation: 'treats',
          confidence: 0.88,
        },
      ],
    };
    const mockExtract = mock(async () => extractionResult);

    const service = new MastraService(
      mockAnnotations,
      mockS3,
      mockScrubber,
      mockExtract,
    );

    await service.runAnalysis(
      'doc-new',
      'John Doe has migraine treated with sumatriptan.',
    );

    expect(getAnnotationsByDocument).toHaveBeenCalledWith('doc-new');
    expect(scrubTextMl).toHaveBeenCalledTimes(1);
    expect(s3Send).toHaveBeenCalledTimes(1);
    expect(mockExtract).toHaveBeenCalledWith(
      '[NAMEXXX] has migraine treated with sumatriptan.',
    );
    expect(createAnnotations).toHaveBeenCalledTimes(1);
    expect(createRelationships).toHaveBeenCalledWith('doc-new', [
      {
        sourceAnnotationId: 'ann-2',
        targetAnnotationId: 'ann-1',
        relationType: 'treats',
        confidence: 0.88,
      },
    ]);
  });

  it('skips scrubbing, S3 save, extraction, and saving when document already has annotations', async () => {
    const getAnnotationsByDocument = mock(async () => [
      { annotationId: 'existing-1' },
    ]);
    const createAnnotations = mock(async () => []);
    const createRelationships = mock(async () => []);

    const mockAnnotations = {
      getAnnotationsByDocument,
      createAnnotations,
      createRelationships,
    } as unknown as AnnotationsService;

    const s3Send = mock(async () => ({}));
    const mockS3 = { send: s3Send } as unknown as S3Client;

    const scrubTextMl = mock(async (text: string) => ({
      scrubbedText: text,
      detections: [],
    }));
    const mockScrubber = { scrubTextMl } as unknown as PiiScrubberService;

    const mockExtract = mock(async (): Promise<ExtractionResult> => ({
      entities: [],
      relations: [],
    }));

    const service = new MastraService(
      mockAnnotations,
      mockS3,
      mockScrubber,
      mockExtract,
    );

    await service.runAnalysis('doc-dup', 'Existing clinical note.');

    expect(getAnnotationsByDocument).toHaveBeenCalledWith('doc-dup');
    expect(scrubTextMl).not.toHaveBeenCalled();
    expect(s3Send).not.toHaveBeenCalled();
    expect(mockExtract).not.toHaveBeenCalled();
    expect(createAnnotations).not.toHaveBeenCalled();
    expect(createRelationships).not.toHaveBeenCalled();
  });
});
