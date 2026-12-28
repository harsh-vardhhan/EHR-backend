import * as path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });
dotenv.config();

import {
  InvokeEndpointCommand,
  SageMakerRuntimeClient,
} from '@aws-sdk/client-sagemaker-runtime';
import { SQSEvent, SQSBatchResponse } from 'aws-lambda';
import { config, extractClinicalEntities } from 'shared';
import { runIngest } from './steps/ingest';
import { runScrubPii } from './steps/scrub-pii';
import {
  runSaveAnnotations,
  type PostprocessEntity,
  type PostprocessRelation,
} from './steps/save-annotations';

const sagemakerClient = new SageMakerRuntimeClient({
  region: config.awsRegion,
});

async function invokeJsonEndpoint<T>(
  endpointName: string,
  payload: Record<string, unknown>,
): Promise<T> {
  const res = await sagemakerClient.send(
    new InvokeEndpointCommand({
      EndpointName: endpointName,
      ContentType: 'application/json',
      Body: Buffer.from(JSON.stringify(payload)),
    }),
  );
  if (!res.Body) {
    throw new Error(`Empty response body from SageMaker endpoint ${endpointName}`);
  }
  return JSON.parse(Buffer.from(res.Body).toString('utf-8')) as T;
}

async function runSplitSageMakerPipeline(text: string): Promise<{
  entities: PostprocessEntity[];
  relations: PostprocessRelation[];
}> {
  const nerRes = await invokeJsonEndpoint<{
    entities: Array<Record<string, unknown>>;
  }>('gliner-biomed-ner-endpoint', { text });

  const relexRes = await invokeJsonEndpoint<{
    raw_relations: Array<Record<string, unknown>>;
  }>('gliner-relex-endpoint', { text });

  return invokeJsonEndpoint<{
    entities: PostprocessEntity[];
    relations: PostprocessRelation[];
  }>('clinical-postprocess-endpoint', {
    text,
    entities: nerRes.entities ?? [],
    raw_relations: relexRes.raw_relations ?? [],
  });
}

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
        bucket: ingested.bucket,
        key: ingested.key,
      });

      let entities: PostprocessEntity[];
      let relations: PostprocessRelation[];

      if (config.localMlUrl) {
        const extracted = await extractClinicalEntities(scrubbed.scrubbedText);
        entities = extracted.entities.map((ent) => ({
          text: ent.text,
          label: ent.label,
          start: ent.startOffset,
          end: ent.endOffset,
          confidence: ent.confidence,
          assertion: ent.assertion,
          concept_code: ent.conceptCode,
        }));
        relations = extracted.relations.map((rel) => ({
          source_start: rel.sourceStart,
          source_end: rel.sourceEnd,
          target_start: rel.targetStart,
          target_end: rel.targetEnd,
          relation: rel.relation,
          confidence: rel.confidence,
        }));
      } else {
        const splitResult = await runSplitSageMakerPipeline(scrubbed.scrubbedText);
        entities = splitResult.entities;
        relations = splitResult.relations;
      }

      await runSaveAnnotations({
        documentId: ingested.documentId,
        entities,
        relations,
      });

      console.log(`[local-worker] Processed Document: ${ingested.documentId}`);
    } catch (err) {
      console.error(`Failed to process record: ${record.messageId}`, err);
      batchItemFailures.push({ itemIdentifier: record.messageId });
    }
  }

  return { batchItemFailures };
};
