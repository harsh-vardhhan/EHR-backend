import * as path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });
dotenv.config();

import { SQSEvent, SQSBatchResponse } from 'aws-lambda';
import { extractClinicalEntities } from 'shared';
import { runIngest } from './steps/ingest';
import { runScrubPii } from './steps/scrub-pii';
import { runSaveAnnotations } from './steps/save-annotations';

/**
 * Local/offline sequential runner executing the same step functions
 * orchestrated in AWS by Step Functions (EhrClinicalPipelineStateMachine).
 */
export const handler = async (event: SQSEvent): Promise<SQSBatchResponse> => {
  const batchItemFailures: { itemIdentifier: string }[] = [];

  for (const record of event.Records) {
    try {
      const body = JSON.parse(record.body);
      const ingested = await runIngest(body);

      if (ingested.isDuplicate) {
        console.log(
          `[local-worker] Document ${ingested.documentId} already has annotations. Skipping.`,
        );
        continue;
      }

      const scrubbed = await runScrubPii({
        documentId: ingested.documentId,
        text: ingested.text,
      });

      const extracted = await extractClinicalEntities(scrubbed.scrubbedText);

      await runSaveAnnotations({
        documentId: ingested.documentId,
        entities: extracted.entities.map((ent) => ({
          text: ent.text,
          label: ent.label,
          start: ent.startOffset,
          end: ent.endOffset,
          confidence: ent.confidence,
          assertion: ent.assertion,
          concept_code: ent.conceptCode,
        })),
        relations: extracted.relations.map((rel) => ({
          source_start: rel.sourceStart,
          source_end: rel.sourceEnd,
          target_start: rel.targetStart,
          target_end: rel.targetEnd,
          relation: rel.relation,
          confidence: rel.confidence,
        })),
      });

      console.log(`[local-worker] Processed Document: ${ingested.documentId}`);
    } catch (err) {
      console.error(`Failed to process record: ${record.messageId}`, err);
      batchItemFailures.push({ itemIdentifier: record.messageId });
    }
  }

  return { batchItemFailures };
};
