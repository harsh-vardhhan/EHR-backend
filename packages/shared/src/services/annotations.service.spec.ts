import { afterEach, describe, expect, it, mock, spyOn } from 'bun:test';
import { AnnotationEntity } from '../database/annotations.entity';
import { DocumentEntity } from '../database/documents.entity';
import { AnnotationsService } from './annotations.service';
import { deriveDocumentStatus } from './annotations.helpers';
import type { AuditService } from './audit.service';
import type { RelationshipsService } from './relationships.service';

const UUID_V5_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe('AnnotationsService', () => {
  const mockAudit = {
    getAuditLogs: mock(async () => []),
    createAuditLog: mock(async () => undefined),
  } as unknown as AuditService;

  const mockRelationships = {
    getRelationshipsByDocument: mock(async () => []),
    createRelationship: mock(async () => ({} as any)),
    createRelationships: mock(async () => []),
    deleteRelationship: mock(async () => {}),
    deleteRelationshipsByAnnotation: mock(async () => 0),
  } as unknown as RelationshipsService;

  const service = new AnnotationsService(mockAudit, mockRelationships);

  describe('Deterministic UUID v5 Generation', () => {
    it('produces a RFC4122 compliant UUID v5 string', () => {
      const uuid = service.generateDeterministicUuid(
        'doc-123',
        10,
        25,
        'Medication',
      );
      expect(uuid).toMatch(UUID_V5_REGEX);
    });

    it('produces identical UUIDs for identical inputs (100% deterministic)', () => {
      const uuid1 = service.generateDeterministicUuid(
        'doc-abc',
        100,
        120,
        'Dosage',
      );
      const uuid2 = service.generateDeterministicUuid(
        'doc-abc',
        100,
        120,
        'Dosage',
      );
      expect(uuid1).toBe(uuid2);
    });

    it('produces distinct UUIDs when documentId, span offsets, or label differ', () => {
      const base = service.generateDeterministicUuid(
        'doc-1',
        0,
        10,
        'Medication',
      );
      const diffDoc = service.generateDeterministicUuid(
        'doc-2',
        0,
        10,
        'Medication',
      );
      const diffStart = service.generateDeterministicUuid(
        'doc-1',
        1,
        10,
        'Medication',
      );
      const diffEnd = service.generateDeterministicUuid(
        'doc-1',
        0,
        11,
        'Medication',
      );
      const diffLabel = service.generateDeterministicUuid(
        'doc-1',
        0,
        10,
        'Condition',
      );

      expect(base).not.toBe(diffDoc);
      expect(base).not.toBe(diffStart);
      expect(base).not.toBe(diffEnd);
      expect(base).not.toBe(diffLabel);
    });
  });

  describe('deriveDocumentStatus', () => {
    it('returns ready_for_review when there are no annotations', () => {
      expect(deriveDocumentStatus([])).toBe('ready_for_review');
    });

    it('returns ready_for_review when all annotations are suggested', () => {
      expect(
        deriveDocumentStatus([
          { status: 'suggested' },
          { status: 'suggested' },
        ]),
      ).toBe('ready_for_review');
    });

    it('returns in_progress when some annotations are reviewed and some remain suggested', () => {
      expect(
        deriveDocumentStatus([
          { status: 'accepted' },
          { status: 'suggested' },
        ]),
      ).toBe('in_progress');
    });

    it('returns reviewed when every annotation is accepted, rejected, or corrected', () => {
      expect(
        deriveDocumentStatus([
          { status: 'accepted' },
          { status: 'rejected' },
          { status: 'corrected' },
        ]),
      ).toBe('reviewed');
    });
  });

  describe('Document status sync across annotation mutations', () => {
    const baseAnnotation = {
      documentId: 'doc-sync-1',
      annotationId: 'ann-1',
      text: 'Aspirin',
      label: 'Medication Statement' as const,
      startOffset: 0,
      endOffset: 7,
      source: 'llm' as const,
      status: 'suggested' as const,
      assertion: 'positive' as const,
      createdAt: '2026-12-30T00:00:00.000Z',
    };

    const makeFreshService = () => {
      const audit = {
        getAuditLogs: mock(async () => []),
        createAuditLog: mock(async () => undefined),
      };
      const relationships = {
        getRelationshipsByDocument: mock(async () => []),
        createRelationship: mock(async () => ({} as any)),
        createRelationships: mock(async () => []),
        deleteRelationship: mock(async () => {}),
        deleteRelationshipsByAnnotation: mock(async () => 0),
      };
      return {
        svc: new AnnotationsService(
          audit as unknown as AuditService,
          relationships as unknown as RelationshipsService,
        ),
        audit,
        relationships,
      };
    };

    afterEach(() => {
      mock.restore();
    });

    it('createAnnotation syncs document status using consistent reads and logs DOCUMENT_STATUS_UPDATED', async () => {
      const { svc, audit } = makeFreshService();
      const docGetGo = mock(async () => ({
        data: { id: 'doc-sync-1', status: 'ready_for_review', statusVersion: 0 },
      }));
      const docPatchGo = mock(async () => ({ data: {} }));
      const docPatchWhere = mock(() => patchChain);
      const docPatchSet = mock(() => patchChain);
      const patchChain = { set: docPatchSet, where: docPatchWhere, go: docPatchGo };
      const annQueryGo = mock()
        .mockResolvedValueOnce({ data: [] })
        .mockResolvedValueOnce({
          data: [{ ...baseAnnotation, status: 'accepted' }],
        });

      spyOn(DocumentEntity, 'get').mockReturnValue({ go: docGetGo } as any);
      spyOn(DocumentEntity, 'patch').mockReturnValue(patchChain as any);
      spyOn(AnnotationEntity, 'create').mockReturnValue({
        go: mock(async () => ({ data: baseAnnotation })),
      } as any);
      spyOn(AnnotationEntity.query, 'primary').mockReturnValue({
        go: annQueryGo,
      } as any);

      await svc.createAnnotation({
        documentId: 'doc-sync-1',
        text: 'Aspirin',
        label: 'Medication Statement',
        startOffset: 0,
        endOffset: 7,
        source: 'human',
        status: 'accepted',
        assertion: 'positive',
      });

      expect(docGetGo).toHaveBeenLastCalledWith({ consistent: true });
      expect(annQueryGo).toHaveBeenLastCalledWith({ consistent: true });
      expect(docPatchSet).toHaveBeenCalledWith({
        status: 'reviewed',
        statusVersion: 1,
      });
      expect(docPatchWhere).toHaveBeenCalledTimes(1);
      expect(docPatchGo).toHaveBeenCalledTimes(1);
      expect(audit.createAuditLog).toHaveBeenCalledWith(
        'doc-sync-1',
        'DOCUMENT_STATUS_UPDATED',
        'Document review status transitioned from "ready_for_review" to "reviewed".',
      );
    });

    it('createAnnotations transitions a reviewed document back to in_progress', async () => {
      const { svc } = makeFreshService();
      const docPatchSet = mock(() => patchChain);
      const docPatchGo = mock(async () => ({ data: {} }));
      const patchChain = {
        set: docPatchSet,
        where: mock(() => patchChain),
        go: docPatchGo,
      };

      spyOn(DocumentEntity, 'get').mockReturnValue({
        go: mock(async () => ({
          data: { id: 'doc-sync-1', status: 'reviewed', statusVersion: 2 },
        })),
      } as any);
      spyOn(DocumentEntity, 'patch').mockReturnValue(patchChain as any);
      spyOn(AnnotationEntity, 'create').mockReturnValue({
        go: mock(async () => ({ data: baseAnnotation })),
      } as any);
      spyOn(AnnotationEntity.query, 'primary').mockReturnValue({
        go: mock()
          .mockResolvedValueOnce({
            data: [{ ...baseAnnotation, annotationId: 'ann-0', status: 'accepted' }],
          })
          .mockResolvedValueOnce({
            data: [
              { ...baseAnnotation, annotationId: 'ann-0', status: 'accepted' },
              { ...baseAnnotation, annotationId: 'ann-1', status: 'suggested' },
            ],
          }),
      } as any);

      await svc.createAnnotations('doc-sync-1', [
        {
          text: 'Ibuprofen',
          label: 'Medication Statement',
          startOffset: 10,
          endOffset: 19,
          source: 'llm',
          status: 'suggested',
          assertion: 'positive',
        },
      ]);

      expect(docPatchSet).toHaveBeenCalledWith({
        status: 'in_progress',
        statusVersion: 3,
      });
      expect(docPatchGo).toHaveBeenCalledTimes(1);
    });

    it('updateAnnotation syncs status when status changes and skips sync on assertion-only edits', async () => {
      const { svc } = makeFreshService();
      const docPatch = spyOn(DocumentEntity, 'patch');
      const docPatchSet = mock(() => patchChain);
      const docPatchGo = mock(async () => ({ data: {} }));
      const patchChain = {
        set: docPatchSet,
        where: mock(() => patchChain),
        go: docPatchGo,
      };
      docPatch.mockReturnValue(patchChain as any);

      spyOn(AnnotationEntity.query, 'bySk').mockReturnValue({
        go: mock(async () => ({ data: [baseAnnotation] })),
      } as any);
      spyOn(AnnotationEntity, 'patch').mockReturnValue({
        set: mock(() => ({
          go: mock(async () => ({
            data: { ...baseAnnotation, status: 'accepted' },
          })),
        })),
      } as any);
      spyOn(DocumentEntity, 'get').mockReturnValue({
        go: mock(async () => ({
          data: { id: 'doc-sync-1', status: 'ready_for_review', statusVersion: 0 },
        })),
      } as any);
      spyOn(AnnotationEntity.query, 'primary').mockReturnValue({
        go: mock(async () => ({
          data: [{ ...baseAnnotation, status: 'accepted' }],
        })),
      } as any);

      await svc.updateAnnotation('ann-1', { assertion: 'negated' });
      expect(docPatch).not.toHaveBeenCalled();

      await svc.updateAnnotation('ann-1', { status: 'accepted' });
      expect(docPatchSet).toHaveBeenCalledWith({
        status: 'reviewed',
        statusVersion: 1,
      });
      expect(docPatchGo).toHaveBeenCalledTimes(1);
    });

    it('deleteAnnotation syncs document status after removal', async () => {
      const { svc } = makeFreshService();
      const docPatchSet = mock(() => patchChain);
      const docPatchGo = mock(async () => ({ data: {} }));
      const patchChain = {
        set: docPatchSet,
        where: mock(() => patchChain),
        go: docPatchGo,
      };

      spyOn(AnnotationEntity.query, 'bySk').mockReturnValue({
        go: mock(async () => ({ data: [baseAnnotation] })),
      } as any);
      spyOn(AnnotationEntity, 'delete').mockReturnValue({
        go: mock(async () => ({})),
      } as any);
      spyOn(DocumentEntity, 'get').mockReturnValue({
        go: mock(async () => ({
          data: { id: 'doc-sync-1', status: 'in_progress', statusVersion: 1 },
        })),
      } as any);
      spyOn(DocumentEntity, 'patch').mockReturnValue(patchChain as any);
      spyOn(AnnotationEntity.query, 'primary').mockReturnValue({
        go: mock(async () => ({
          data: [{ ...baseAnnotation, annotationId: 'ann-2', status: 'accepted' }],
        })),
      } as any);

      await svc.deleteAnnotation('ann-1');

      expect(docPatchSet).toHaveBeenCalledWith({
        status: 'reviewed',
        statusVersion: 2,
      });
      expect(docPatchGo).toHaveBeenCalledTimes(1);
    });

    it('skips patching when derived status is unchanged', async () => {
      const { svc, audit } = makeFreshService();
      const docPatch = spyOn(DocumentEntity, 'patch');

      spyOn(AnnotationEntity.query, 'bySk').mockReturnValue({
        go: mock(async () => ({ data: [baseAnnotation] })),
      } as any);
      spyOn(AnnotationEntity, 'patch').mockReturnValue({
        set: mock(() => ({
          go: mock(async () => ({
            data: { ...baseAnnotation, status: 'accepted' },
          })),
        })),
      } as any);
      spyOn(DocumentEntity, 'get').mockReturnValue({
        go: mock(async () => ({
          data: { id: 'doc-sync-1', status: 'reviewed', statusVersion: 1 },
        })),
      } as any);
      spyOn(AnnotationEntity.query, 'primary').mockReturnValue({
        go: mock(async () => ({
          data: [{ ...baseAnnotation, status: 'accepted' }],
        })),
      } as any);

      await svc.updateAnnotation('ann-1', { status: 'accepted' });

      expect(docPatch).not.toHaveBeenCalled();
      expect(audit.createAuditLog).not.toHaveBeenCalledWith(
        'doc-sync-1',
        'DOCUMENT_STATUS_UPDATED',
        expect.anything(),
      );
    });

    it('retries conditional check failures with fresh consistent reads so newer status wins', async () => {
      const { svc } = makeFreshService();
      const conditionalErr = Object.assign(new Error('Condition failed'), {
        name: 'ConditionalCheckFailedException',
      });
      const docGetGo = mock()
        .mockResolvedValueOnce({
          data: { id: 'doc-sync-1', status: 'ready_for_review', statusVersion: 0 },
        })
        .mockResolvedValueOnce({
          data: { id: 'doc-sync-1', status: 'reviewed', statusVersion: 1 },
        });
      const docPatchGo = mock().mockRejectedValueOnce(conditionalErr);
      const patchChain = {
        set: mock(() => patchChain),
        where: mock(() => patchChain),
        go: docPatchGo,
      };
      const annQueryGo = mock()
        .mockResolvedValueOnce({
          data: [
            { ...baseAnnotation, annotationId: 'ann-1', status: 'accepted' },
            { ...baseAnnotation, annotationId: 'ann-2', status: 'suggested' },
          ],
        })
        .mockResolvedValueOnce({
          data: [
            { ...baseAnnotation, annotationId: 'ann-1', status: 'accepted' },
            { ...baseAnnotation, annotationId: 'ann-2', status: 'accepted' },
          ],
        });

      spyOn(AnnotationEntity.query, 'bySk').mockReturnValue({
        go: mock(async () => ({ data: [baseAnnotation] })),
      } as any);
      spyOn(AnnotationEntity, 'patch').mockReturnValue({
        set: mock(() => ({
          go: mock(async () => ({
            data: { ...baseAnnotation, status: 'accepted' },
          })),
        })),
      } as any);
      spyOn(DocumentEntity, 'get').mockReturnValue({ go: docGetGo } as any);
      spyOn(DocumentEntity, 'patch').mockReturnValue(patchChain as any);
      spyOn(AnnotationEntity.query, 'primary').mockReturnValue({
        go: annQueryGo,
      } as any);

      await svc.updateAnnotation('ann-1', { status: 'accepted' });

      expect(docGetGo).toHaveBeenCalledTimes(2);
      expect(annQueryGo).toHaveBeenCalledTimes(2);
      expect(docPatchGo).toHaveBeenCalledTimes(1);
    });

    it('catches sync failures without rejecting the annotation mutation', async () => {
      const { svc } = makeFreshService();
      const consoleError = spyOn(console, 'error').mockImplementation(() => {});

      spyOn(AnnotationEntity.query, 'bySk').mockReturnValue({
        go: mock(async () => ({ data: [baseAnnotation] })),
      } as any);
      spyOn(AnnotationEntity, 'patch').mockReturnValue({
        set: mock(() => ({
          go: mock(async () => ({
            data: { ...baseAnnotation, status: 'accepted' },
          })),
        })),
      } as any);
      spyOn(DocumentEntity, 'get').mockReturnValue({
        go: mock(async () => {
          throw new Error('DynamoDB transient error');
        }),
      } as any);
      spyOn(AnnotationEntity.query, 'primary').mockReturnValue({
        go: mock(async () => ({ data: [] })),
      } as any);

      const updated = await svc.updateAnnotation('ann-1', {
        status: 'accepted',
      });

      expect(updated.status).toBe('accepted');
      expect(consoleError).toHaveBeenCalled();
    });
  });

  describe('Delegation to Subordinate Services', () => {
    it('delegates getAuditLogs to AuditService', async () => {
      await service.getAuditLogs('doc-test');
      expect(mockAudit.getAuditLogs).toHaveBeenCalledWith('doc-test');
    });

    it('delegates createAuditLog to AuditService', async () => {
      await service.createAuditLog('doc-test', 'TEST_ACTION', 'Test description');
      expect(mockAudit.createAuditLog).toHaveBeenCalledWith(
        'doc-test',
        'TEST_ACTION',
        'Test description',
      );
    });

    it('delegates getRelationshipsByDocument to RelationshipsService', async () => {
      await service.getRelationshipsByDocument('doc-test');
      expect(mockRelationships.getRelationshipsByDocument).toHaveBeenCalledWith(
        'doc-test',
      );
    });

    it('delegates deleteRelationshipsByAnnotation to RelationshipsService', async () => {
      await service.deleteRelationshipsByAnnotation('doc-test', 'ann-123');
      expect(
        mockRelationships.deleteRelationshipsByAnnotation,
      ).toHaveBeenCalledWith('doc-test', 'ann-123');
    });
  });
});
