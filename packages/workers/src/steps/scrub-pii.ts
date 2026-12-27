import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { config } from 'shared';
import { PiiScrubberService, type PiiDetection } from '../workflows/pii-scrubber.service';

export interface ScrubPiiInput {
  documentId: string;
  text: string;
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
  if (!input.documentId || !input.text) {
    throw new Error('documentId and text are required for PII scrubbing.');
  }

  const s3Client = deps.s3Client ?? new S3Client({});
  const piiScrubber = deps.piiScrubber ?? new PiiScrubberService();
  const bucketName = deps.bucketName ?? config.documentsBucketName;

  if (!bucketName) {
    throw new Error('DOCUMENTS_BUCKET_NAME is not configured.');
  }

  const { scrubbedText, detections } = await piiScrubber.scrubText(input.text);

  await s3Client.send(
    new PutObjectCommand({
      Bucket: bucketName,
      Key: `scrubbed/${input.documentId}.txt`,
      Body: scrubbedText,
      ContentType: 'text/plain',
    }),
  );

  return {
    documentId: input.documentId,
    scrubbedText,
    detections,
  };
}

export const handler = async (input: ScrubPiiInput): Promise<ScrubPiiResult> =>
  runScrubPii(input);
