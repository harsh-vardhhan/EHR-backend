import { annotationsService, documentsService } from 'shared';

export interface EventBridgeS3Event {
  source?: string;
  detail?: {
    bucket?: { name?: string };
    object?: { key?: string };
  };
  bucket?: string;
  key?: string;
  Records?: Array<{
    s3?: {
      bucket?: { name?: string };
      object?: { key?: string };
    };
  }>;
}

export interface IngestResult {
  documentId: string;
  bucket: string;
  key: string;
  isDuplicate: boolean;
}

export async function runIngest(
  event: EventBridgeS3Event,
  deps = { documentsService, annotationsService },
): Promise<IngestResult> {
  let s3Bucket: string | undefined = event.bucket;
  let s3Key: string | undefined = event.key;

  if (!s3Bucket && event.source === 'aws.s3' && event.detail) {
    s3Bucket = event.detail.bucket?.name;
    s3Key = event.detail.object?.key;
  } else if (!s3Bucket && event.Records?.[0]?.s3) {
    s3Bucket = event.Records[0].s3.bucket?.name;
    s3Key = event.Records[0].s3.object?.key;
  }

  if (!s3Bucket || !s3Key) {
    throw new Error('Event does not contain valid S3 bucket/key data.');
  }

  const key = decodeURIComponent(s3Key.replace(/\+/g, ' '));
  const documentId = key.split('/').pop()?.replace(/\.txt$/i, '');
  if (!documentId) {
    throw new Error(`Could not extract documentId from S3 key: ${key}`);
  }

  const doc = await deps.documentsService.fetchAndIngestDocument(
    documentId,
    s3Bucket,
    key,
  );
  if (!doc || !doc.text) {
    throw new Error(`Document ${documentId} could not be ingested or is empty.`);
  }

  const existing =
    await deps.annotationsService.getAnnotationsByDocument(documentId);
  const isDuplicate = Boolean(existing && existing.length > 0);

  // Return only S3 references (never raw note text) to stay well within
  // Step Functions' 256 KiB state payload limit.
  return {
    documentId,
    bucket: s3Bucket,
    key,
    isDuplicate,
  };
}

export const handler = async (event: EventBridgeS3Event): Promise<IngestResult> =>
  runIngest(event);
