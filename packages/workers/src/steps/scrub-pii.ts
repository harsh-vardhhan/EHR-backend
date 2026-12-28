import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { config } from 'shared';
import { PiiScrubberService, type PiiDetection } from '../workflows/pii-scrubber.service';

// Keep 4x copies of scrubbedText well below Step Functions' 256 KiB state
// payload limit (scrub + nerInput + relexInput + postprocessInput).
const MAX_STATE_TEXT_BYTES = 32 * 1024;

export interface ScrubPiiInput {
  documentId: string;
  bucket?: string;
  key?: string;
  text?: string;
  isDuplicate?: boolean;
}

export interface ScrubPiiResult {
  documentId: string;
  scrubbedText: string;
  detections: PiiDetection[];
}

export async function runScrubPii(
  input: ScrubPiiInput,
  deps: {
    s3Client?: S3Client;
    piiScrubber?: PiiScrubberService;
    bucketName?: string;
  } = {},
): Promise<ScrubPiiResult> {
  if (!input.documentId) {
    throw new Error('documentId is required for PII scrubbing.');
  }

  const s3Client = deps.s3Client ?? new S3Client({});
  const piiScrubber = deps.piiScrubber ?? new PiiScrubberService();
  const bucketName = input.bucket ?? deps.bucketName ?? config.documentsBucketName;

  if (!bucketName) {
    throw new Error('DOCUMENTS_BUCKET_NAME is not configured.');
  }

  let rawText = input.text;
  if (!rawText) {
    if (!input.key) {
      throw new Error('Either text or S3 key is required for PII scrubbing.');
    }
    const getRes = await s3Client.send(
      new GetObjectCommand({
        Bucket: bucketName,
        Key: input.key,
      }),
    );
    rawText = (await getRes.Body?.transformToString()) ?? '';
  }

  if (!rawText) {
    throw new Error(`Document ${input.documentId} text is empty.`);
  }

  // Use contextual ML-based PII detection (with graceful regex fallback).
  const { scrubbedText, detections } = await piiScrubber.scrubTextMl(rawText);

  await s3Client.send(
    new PutObjectCommand({
      Bucket: config.documentsBucketName || bucketName,
      Key: `scrubbed/${input.documentId}.txt`,
      Body: scrubbedText,
      ContentType: 'text/plain',
    }),
  );

  const byteLength = Buffer.byteLength(scrubbedText, 'utf-8');
  if (byteLength > MAX_STATE_TEXT_BYTES) {
    throw new Error(
      `Document ${input.documentId} scrubbed text (${byteLength} bytes) exceeds max Step Functions inline limit (${MAX_STATE_TEXT_BYTES} bytes).`,
    );
  }

  return {
    documentId: input.documentId,
    scrubbedText,
    detections,
  };
}

export const handler = async (input: ScrubPiiInput): Promise<ScrubPiiResult> =>
  runScrubPii(input);
