/**
 * Generates docs/aws-architecture.svg from a declarative architecture spec
 * using official AWS Architecture Service Icon SVGs.
 *
 * Usage:
 *   bun run scripts/generate-architecture-diagram.ts
 *
 * Note:
 *   aws-icons.com is a client-side viewer for the official AWS Architecture
 *   Icon bundle; this script fetches those same official SVGs directly from
 *   the deterministic `weibeld/aws-icons-svg` GitHub mirror (raw URLs) and
 *   inlines them with namespaced gradient/clipPath IDs so the output stays a
 *   single, self-contained SVG that renders cleanly on GitHub READMEs.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const ROOT_DIR = path.resolve(import.meta.dir, '..');
const OUTPUT_LIGHT_PATH = path.join(ROOT_DIR, 'docs', 'aws-architecture-light.svg');
const OUTPUT_DARK_PATH = path.join(ROOT_DIR, 'docs', 'aws-architecture-dark.svg');
const OUTPUT_PATH = path.join(ROOT_DIR, 'docs', 'aws-architecture.svg');
const CACHE_DIR = path.join(os.tmpdir(), 'ehr-aws-icons-cache');

const AWS_ICONS_BASE =
  'https://raw.githubusercontent.com/weibeld/aws-icons-svg/main/q1-2022';

const OFFICIAL_AWS_ICONS: Record<string, string> = {
  'icon-user': `${AWS_ICONS_BASE}/Resource-Icons_01312022/Res_General-Icons/Res_48_Light/Res_User_48_Light.svg`,
  'icon-lambda': `${AWS_ICONS_BASE}/Architecture-Service-Icons_01312022/Arch_Compute/64/Arch_AWS-Lambda_64.svg`,
  'icon-cognito': `${AWS_ICONS_BASE}/Architecture-Service-Icons_01312022/Arch_Security-Identity-Compliance/64/Arch_Amazon-Cognito_64.svg`,
  'icon-s3': `${AWS_ICONS_BASE}/Architecture-Service-Icons_01312022/Arch_Storage/64/Arch_Amazon-Simple-Storage-Service_64.svg`,
  'icon-dynamodb': `${AWS_ICONS_BASE}/Architecture-Service-Icons_01312022/Arch_Database/64/Arch_Amazon-DynamoDB_64.svg`,
  'icon-eventbridge': `${AWS_ICONS_BASE}/Architecture-Service-Icons_01312022/Arch_App-Integration/Arch_64/Arch_Amazon-EventBridge_64.svg`,
  'icon-stepfunctions': `${AWS_ICONS_BASE}/Architecture-Service-Icons_01312022/Arch_App-Integration/Arch_64/Arch_AWS-Step-Functions_64.svg`,
  'icon-sqs': `${AWS_ICONS_BASE}/Architecture-Service-Icons_01312022/Arch_App-Integration/Arch_64/Arch_Amazon-Simple-Queue-Service_64.svg`,
  'icon-sns': `${AWS_ICONS_BASE}/Architecture-Service-Icons_01312022/Arch_App-Integration/Arch_64/Arch_Amazon-Simple-Notification-Service_64.svg`,
  'icon-firehose': `${AWS_ICONS_BASE}/Architecture-Service-Icons_01312022/Arch_Analytics/Arch_64/Arch_Amazon-Kinesis-Firehose_64.svg`,
  'icon-sagemaker': `${AWS_ICONS_BASE}/Architecture-Service-Icons_01312022/Arch_Machine-Learning/64/Arch_Amazon-SageMaker_64.svg`,
  'icon-ssm': `${AWS_ICONS_BASE}/Architecture-Service-Icons_01312022/Arch_Management-Governance/64/Arch_AWS-Systems-Manager_64.svg`,
  'icon-cloudwatch': `${AWS_ICONS_BASE}/Architecture-Service-Icons_01312022/Arch_Management-Governance/64/Arch_Amazon-CloudWatch_64.svg`,
};

const CUSTOM_ICONS = `
    <!-- Custom sub-resource / external icons styled to match official AWS badges -->
    <g id="icon-function-url" filter="url(#shadow)">
      <rect x="-30" y="-30" width="60" height="60" rx="10" fill="#ED7100"/>
      <circle cx="0" cy="0" r="16" fill="none" stroke="#FFFFFF" stroke-width="2.6"/>
      <ellipse cx="0" cy="0" rx="7.5" ry="16" fill="none" stroke="#FFFFFF" stroke-width="2.2"/>
      <line x1="-16" y1="0" x2="16" y2="0" stroke="#FFFFFF" stroke-width="2.2"/>
      <line x1="-13.5" y1="-8" x2="13.5" y2="-8" stroke="#FFFFFF" stroke-width="1.8"/>
      <line x1="-13.5" y1="8" x2="13.5" y2="8" stroke="#FFFFFF" stroke-width="1.8"/>
    </g>

    <g id="icon-s3-worm" filter="url(#shadow)">
      <rect x="-30" y="-30" width="60" height="60" rx="10" fill="#3F8624"/>
      <ellipse cx="-3" cy="-12" rx="12.5" ry="4.5" fill="none" stroke="#FFFFFF" stroke-width="2.5"/>
      <path d="M -15.5 -12 L -12 11 C -12 14 -8 16.5 -3 16.5 C 0 16.5 2.5 15.8 4.5 14.5" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M 9.5 -12 L 8 -2" fill="none" stroke="#FFFFFF" stroke-width="2.5"/>
      <rect x="4" y="4" width="14" height="12" rx="2.5" fill="#FFFFFF"/>
      <path d="M 7.5 4 L 7.5 0.5 C 7.5 -2 14.5 -2 14.5 0.5 L 14.5 4" fill="none" stroke="#FFFFFF" stroke-width="2.4"/>
      <circle cx="11" cy="10" r="1.8" fill="#3F8624"/>
    </g>

    <g id="icon-streams" filter="url(#shadow)">
      <rect x="-30" y="-30" width="60" height="60" rx="10" fill="#3B48CC"/>
      <ellipse cx="-6" cy="-10" rx="10" ry="3.8" fill="none" stroke="#FFFFFF" stroke-width="2.4"/>
      <path d="M -16 -10 L -16 10 C -16 12.2 -11.5 14 -6 14 C -0.5 14 4 12.2 4 10 L 4 -10" fill="none" stroke="#FFFFFF" stroke-width="2.4"/>
      <path d="M -16 -3 C -16 -0.8 -11.5 1 -6 1 C -0.5 1 4 -0.8 4 -3" fill="none" stroke="#FFFFFF" stroke-width="2"/>
      <path d="M 8 -7 L 16 -7 M 13 -10 L 16 -7 L 13 -4" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M 8 1 L 18 1 M 15 -2 L 18 1 L 15 4" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M 8 9 L 15 9 M 12 6 L 15 9 L 12 12" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    </g>

    <g id="icon-scrubber" filter="url(#shadow)">
      <rect x="-30" y="-30" width="60" height="60" rx="10" fill="#334155"/>
      <path d="M 0 -17 L 14 -11.5 L 14 -1 C 14 8.5 7.5 15 0 18.5 C -7.5 15 -14 8.5 -14 -1 L -14 -11.5 Z" fill="none" stroke="#38BDF8" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M -6.5 1 L -2 5.5 L 7 -4.5" fill="none" stroke="#FFFFFF" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
    </g>

    <g id="icon-omop" filter="url(#shadow)">
      <rect x="-30" y="-30" width="60" height="60" rx="10" fill="#475569"/>
      <path d="M -11 9 C -15 9 -18 5.8 -18 2 C -18 -1.4 -15.5 -4.2 -12.2 -4.8 C -11.2 -10.5 -6.2 -14.8 0 -14.8 C 6.6 -14.8 12 -9.6 12.4 -3.2 C 15.8 -2.6 18 0.3 18 3.6 C 18 7.1 15.1 9 11.5 9 Z" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-linejoin="round"/>
      <text x="0" y="3" text-anchor="middle" fill="#FFFFFF" font-size="9.5" font-weight="700" letter-spacing="0.3">API</text>
    </g>
`;

interface GroupDef {
  title: string;
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
  fillOpacity?: number;
  stroke: string;
  badgeFill: string;
  badgeWidth: number;
  textColor: string;
}

interface NodeDef {
  icon: string;
  x: number;
  y: number;
  title: string;
  lines: string[];
}

interface EdgeDef {
  d: string;
  stroke: string;
  marker: string;
  width?: number;
  dashed?: string;
  label?: {
    text: string;
    x: number;
    y: number;
    w: number;
    fill?: string;
    stroke: string;
    color: string;
    bold?: boolean;
  };
}

interface LegendItem {
  label: string;
  color: string;
  x: number;
}

const GROUPS: GroupDef[] = [
  {
    title: 'Clinical Ingestion & NLP Pipeline',
    x: 24,
    y: 82,
    w: 796,
    h: 856,
    fill: '#F8FAFC',
    stroke: '#CBD5E1',
    badgeFill: '#E2E8F0',
    badgeWidth: 248,
    textColor: '#1E293B',
  },
  {
    title: 'Compliance & OMOP Streaming',
    x: 844,
    y: 82,
    w: 320,
    h: 856,
    fill: '#F0FDF4',
    fillOpacity: 0.65,
    stroke: '#86EFAC',
    badgeFill: '#DCFCE7',
    badgeWidth: 286,
    textColor: '#14532D',
  },
  {
    title: 'DDoS & DoW Circuit Breaker',
    x: 1188,
    y: 82,
    w: 228,
    h: 856,
    fill: '#FEF2F2',
    fillOpacity: 0.7,
    stroke: '#FCA5A5',
    badgeFill: '#FEE2E2',
    badgeWidth: 200,
    textColor: '#7F1D1D',
  },
];

const NODES: NodeDef[] = [
  // Row 1: Entry (Function URL inside AWS boundary; Clinician is rendered outside above)
  { icon: 'icon-function-url', x: 525, y: 174, title: 'Function URL', lines: ['HTTPS Ingress'] },
  // Row 2: Auth + API
  { icon: 'icon-cognito', x: 315, y: 314, title: 'Amazon Cognito', lines: ['User Pool (JWT)'] },
  { icon: 'icon-lambda', x: 525, y: 314, title: 'AWS Lambda — API', lines: ['Elysia · Bun 1.5 AOT'] },
  // Row 3: Storage & Event Trigger
  { icon: 'icon-dynamodb', x: 200, y: 472, title: 'Amazon DynamoDB', lines: ['Single-Table (ElectroDB)'] },
  { icon: 'icon-s3', x: 390, y: 472, title: 'Amazon S3', lines: ['documents/ · scrubbed/', 'omop/ · models/'] },
  { icon: 'icon-eventbridge', x: 565, y: 472, title: 'EventBridge', lines: ['documents/*.txt'] },
  { icon: 'icon-stepfunctions', x: 725, y: 472, title: 'Step Functions', lines: ['Standard State Machine'] },
  // Row 4: 3 Step Functions Lambdas + DLQ
  { icon: 'icon-lambda', x: 225, y: 650, title: 'Ingest Lambda', lines: ['Node 20 · 30s'] },
  { icon: 'icon-lambda', x: 385, y: 650, title: 'ScrubPii Lambda', lines: ['Regex + ML · 60s'] },
  { icon: 'icon-lambda', x: 545, y: 650, title: 'Save Lambda', lines: ['Node 20 · 30s'] },
  { icon: 'icon-sqs', x: 725, y: 650, title: 'SQS — DLQ', lines: ['14d Retention + Alarm'] },
  // Row 5: ML Inference & Secrets (OMOPHub is rendered outside below the AWS boundary)
  { icon: 'icon-sagemaker', x: 315, y: 816, title: '3 SageMaker Endpoints', lines: ['Biomed 3G · ReLex 3G', 'Postprocess 2G (opt.)'] },
  { icon: 'icon-ssm', x: 565, y: 816, title: 'SSM Parameter Store', lines: ['OMOPHub API Key', 'SecureString ($0/mo)'] },

  // Middle column: Compliance & OMOP Streaming (top -> bottom)
  { icon: 'icon-streams', x: 1004, y: 210, title: 'DynamoDB Streams', lines: ['NEW_IMAGE CDC'] },
  { icon: 'icon-lambda', x: 925, y: 390, title: 'Audit Stream', lines: ['Lambda · Node 20'] },
  { icon: 'icon-lambda', x: 1083, y: 390, title: 'OMOP Pipeline', lines: ['Lambda · Node 20'] },
  { icon: 'icon-firehose', x: 925, y: 585, title: 'Data Firehose', lines: ['Audit Stream'] },
  { icon: 'icon-firehose', x: 1083, y: 585, title: 'Data Firehose', lines: ['OMOP Data Lake'] },
  { icon: 'icon-s3-worm', x: 925, y: 785, title: 'S3 Audit WORM', lines: ['Object Lock · COMPLIANCE'] },

  // Right column: DDoS & DoW Circuit Breaker (top -> bottom)
  { icon: 'icon-cloudwatch', x: 1302, y: 250, title: 'CloudWatch Alarm', lines: ['Traffic Threshold'] },
  { icon: 'icon-sns', x: 1302, y: 465, title: 'Amazon SNS', lines: ['Kill Switch Topic'] },
  { icon: 'icon-lambda', x: 1302, y: 680, title: 'Kill Switch', lines: ['Lambda · Node 20'] },
];

const EDGES: EdgeDef[] = [
  // Row 1 -> Row 2 (Entry -> API)
  {
    d: 'M 525 239 L 525 279',
    stroke: '#ED7100',
    marker: 'arrow-orange',
    width: 2.2,
    label: { text: 'Elysia Router', x: 477, y: 251, w: 96, stroke: '#FED7AA', color: '#9A3412' },
  },
  {
    d: 'M 347 314 L 490 314',
    stroke: '#DD344C',
    marker: 'arrow-red',
    dashed: '5 4',
    label: { text: 'Verify JWT/JWKS', x: 370, y: 292, w: 98, stroke: '#FECDD3', color: '#9F1239' },
  },

  // Row 2 -> Row 3 (API -> DynamoDB / S3)
  {
    d: 'M 505 379 L 505 402 L 200 402 L 200 437',
    stroke: '#475569',
    marker: 'arrow',
    label: { text: 'Read / Write', x: 258, y: 393, w: 82, stroke: '#CBD5E1', color: '#334155' },
  },
  {
    d: 'M 525 379 L 525 418 L 390 418 L 390 437',
    stroke: '#3F8624',
    marker: 'arrow-green',
    label: { text: 'Read scrubbed/', x: 396, y: 409, w: 90, stroke: '#D9F99D', color: '#3F6212' },
  },

  // Row 3 horizontal trigger chain: S3 -> EventBridge -> SQS
  {
    d: 'M 422 472 L 530 472',
    stroke: '#3F8624',
    marker: 'arrow-green',
    label: { text: 'ObjectCreated', x: 434, y: 450, w: 84, stroke: '#D9F99D', color: '#3F6212' },
  },
  {
    d: 'M 597 472 L 690 472',
    stroke: '#E7157B',
    marker: 'arrow-pink',
    label: { text: 'Route Rule', x: 609, y: 450, w: 70, stroke: '#FBCFE8', color: '#9D174D' },
  },

  // Row 3 -> Row 4 (Step Functions -> DLQ & Step Functions -> 3 Step Lambdas)
  {
    d: 'M 725 538 L 725 615',
    stroke: '#E7157B',
    marker: 'arrow-pink',
    dashed: '5 4',
    label: { text: 'Catch ALL → DLQ', x: 677, y: 568, w: 96, stroke: '#FBCFE8', color: '#9D174D' },
  },
  {
    d: 'M 702 538 L 702 590 L 225 590 L 225 615',
    stroke: '#E7157B',
    marker: 'arrow-pink',
    label: { text: 'Orchestrate (Ingest → Scrub → Save)', x: 422, y: 581, w: 196, stroke: '#FBCFE8', color: '#9D174D' },
  },
  {
    d: 'M 385 590 L 385 615',
    stroke: '#E7157B',
    marker: 'arrow-pink',
  },
  {
    d: 'M 545 590 L 545 615',
    stroke: '#E7157B',
    marker: 'arrow-pink',
  },

  // Row 4: Step Lambdas <-> S3, DynamoDB
  {
    d: 'M 385 618 L 385 562 L 390 562 L 390 548',
    stroke: '#3F8624',
    marker: 'arrow-green',
    label: { text: '2. Save scrubbed/', x: 280, y: 553, w: 98, stroke: '#D9F99D', color: '#3F6212' },
  },
  {
    d: 'M 545 715 L 545 730 L 122 730 L 122 472 L 166 472',
    stroke: '#475569',
    marker: 'arrow',
    label: { text: '5. Save Annotations', x: 69, y: 582, w: 106, stroke: '#CBD5E1', color: '#334155' },
  },

  // Row 4 -> Row 5 (ML Inference & Grounding)
  {
    d: 'M 355 715 L 355 748 L 315 748 L 315 781',
    stroke: '#01A88D',
    marker: 'arrow-teal',
    dashed: '5 4',
    label: { text: 'ML PII Detect', x: 185, y: 744, w: 86, stroke: '#99F6E4', color: '#115E59' },
  },
  {
    d: 'M 702 590 L 642 590 L 642 756 L 332 756 L 332 781',
    stroke: '#01A88D',
    marker: 'arrow-teal',
    label: { text: '3. Native Invoke', x: 372, y: 748, w: 102, stroke: '#99F6E4', color: '#115E59' },
  },
  {
    d: 'M 366 538 L 366 575 L 92 575 L 92 816 L 280 816',
    stroke: '#3F8624',
    marker: 'arrow-green',
    width: 1.6,
    dashed: '5 4',
    label: { text: 'Load models/*.tar.gz', x: 112, y: 807, w: 122, stroke: '#D9F99D', color: '#3F6212' },
  },
  {
    d: 'M 533 816 L 347 816',
    stroke: '#DD344C',
    marker: 'arrow-red',
    width: 1.6,
    dashed: '5 4',
    label: { text: 'GetParameter (SSM)', x: 382, y: 794, w: 116, stroke: '#FECDD3', color: '#9F1239' },
  },

  // Core DynamoDB -> Middle DynamoDB Streams (routed cleanly across top gutter)
  {
    d: 'M 176 440 L 176 380 L 66 380 L 66 130 L 1004 130 L 1004 176',
    stroke: '#3B48CC',
    marker: 'arrow',
    label: { text: 'Detect Writes (CDC)', x: 640, y: 121, w: 124, stroke: '#C7D2FE', color: '#3730A3' },
  },

  // Middle column: Streams -> Audit & OMOP
  {
    d: 'M 984 276 L 984 308 L 925 308 L 925 352',
    stroke: '#ED7100',
    marker: 'arrow-orange',
    dashed: '5 4',
    label: { text: 'If EnableStreamingPipelines', x: 915, y: 299, w: 178, stroke: '#86EFAC', color: '#166534' },
  },
  {
    d: 'M 1024 276 L 1024 308 L 1083 308 L 1083 352',
    stroke: '#ED7100',
    marker: 'arrow-orange',
    dashed: '5 4',
  },
  {
    d: 'M 925 456 L 925 549',
    stroke: '#8C4FFF',
    marker: 'arrow-purple',
    label: { text: 'Log Event', x: 886, y: 494, w: 78, stroke: '#DDD6FE', color: '#5B21B6' },
  },
  {
    d: 'M 925 651 L 925 749',
    stroke: '#3F8624',
    marker: 'arrow-green',
    label: { text: 'NDJSON Batch', x: 880, y: 694, w: 90, stroke: '#D9F99D', color: '#3F6212' },
  },
  {
    d: 'M 1083 456 L 1083 549',
    stroke: '#8C4FFF',
    marker: 'arrow-purple',
    label: { text: 'OMOP CDM', x: 1044, y: 494, w: 78, stroke: '#DDD6FE', color: '#5B21B6' },
  },
  // Firehose OMOP -> S3 Documents (omop/) along clean bottom gutter (clears EventBridge text)
  {
    d: 'M 1083 651 L 1083 896 L 630 896 L 630 552 L 390 552 L 390 548',
    stroke: '#3F8624',
    marker: 'arrow-green',
    width: 1.9,
    dashed: '6 4',
    label: { text: 'GZIP NDJSON → omop/', x: 742, y: 887, w: 146, stroke: '#D9F99D', color: '#3F6212' },
  },

  // Right column: DDoS Circuit Breaker (routed cleanly above group header badges)
  {
    d: 'M 557 314 L 832 314 L 832 74 L 1302 74 L 1302 214',
    stroke: '#E7157B',
    marker: 'arrow-pink',
    width: 1.9,
    dashed: '6 4',
    label: { text: 'Invocations & Throttles', x: 960, y: 65, w: 142, stroke: '#FBCFE8', color: '#9D174D' },
  },
  {
    d: 'M 1302 316 L 1302 429',
    stroke: '#E7157B',
    marker: 'arrow-pink',
    label: { text: '>2000 req / 1m', x: 1255, y: 365, w: 94, stroke: '#FBCFE8', color: '#9D174D' },
  },
  {
    d: 'M 1302 531 L 1302 644',
    stroke: '#ED7100',
    marker: 'arrow-orange',
    label: { text: 'Invoke', x: 1276, y: 580, w: 52, stroke: '#FED7AA', color: '#9A3412' },
  },
  // Kill Switch -> Lambda API (bottom gutter + clean left side channel, below Cognito/API subtitles)
  {
    d: 'M 1302 746 L 1302 918 L 44 918 L 44 388 L 598 388 L 598 330 L 559 330',
    stroke: '#DD344C',
    marker: 'arrow-red',
    width: 2.2,
    label: {
      text: 'Set Reserved Concurrency = 0',
      x: 196,
      y: 909,
      w: 212,
      fill: '#FEF2F2',
      stroke: '#FCA5A5',
      color: '#991B1B',
      bold: true,
    },
  },
];

const LEGEND: LegendItem[] = [
  { label: 'Compute (Lambda)', color: '#D86613', x: 0 },
  { label: 'Database (DynamoDB)', color: '#3B48CC', x: 164 },
  { label: 'Storage (S3 / WORM)', color: '#3F8624', x: 352 },
  { label: 'Integration & Monitoring', color: '#E7157B', x: 530 },
  { label: 'Analytics (Firehose)', color: '#8C4FFF', x: 736 },
  { label: 'ML (SageMaker)', color: '#01A88D', x: 910 },
  { label: 'Security (Cognito)', color: '#DD344C', x: 1062 },
  { label: 'External / Internal', color: '#475569', x: 1226 },
];

function escapeXml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

async function fetchAwsIcon(iconId: string, url: string): Promise<string> {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  const cacheFile = path.join(CACHE_DIR, `${iconId}.svg`);
  if (fs.existsSync(cacheFile)) {
    return fs.readFileSync(cacheFile, 'utf8');
  }
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch ${url}: ${res.status} ${res.statusText}`);
  }
  const text = await res.text();
  fs.writeFileSync(cacheFile, text, 'utf8');
  return text;
}

function namespaceOfficialIcon(
  iconId: string,
  rawSvg: string,
): { defs: string; group: string } {
  const vbMatch = rawSvg.match(/viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/);
  const vbW = vbMatch ? Number(vbMatch[1]) : 80;
  const scale = 60 / vbW;
  const prefix = `aws-${iconId}-`;

  const innerMatch = rawSvg.match(/<svg[^>]*>([\s\S]*)<\/svg>/);
  if (!innerMatch) {
    throw new Error(`Invalid SVG markup for ${iconId}`);
  }
  let inner = innerMatch[1]
    .replace(/<title>[\s\S]*?<\/title>/g, '')
    .replace(/<desc>[\s\S]*?<\/desc>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '');

  const ids = [...new Set([...inner.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]))].sort(
    (a, b) => b.length - a.length,
  );
  for (const oldId of ids) {
    const newId = prefix + oldId;
    inner = inner
      .replaceAll(`id="${oldId}"`, `id="${newId}"`)
      .replaceAll(`url(#${oldId})`, `url(#${newId})`)
      .replaceAll(`href="#${oldId}"`, `href="#${newId}"`);
  }

  const defsParts = [...inner.matchAll(/<defs>([\s\S]*?)<\/defs>/g)].map((m) => m[1].trim());
  const body = inner.replace(/<defs>[\s\S]*?<\/defs>/g, '').trim();
  const clipId = `${prefix}clip`;

  const defs = [
    ...defsParts,
    `<clipPath id="${clipId}"><rect x="-30" y="-30" width="60" height="60" rx="10"/></clipPath>`,
  ].join('\n    ');

  const group =
    iconId === 'icon-user'
      ? `    <g id="${iconId}" filter="url(#shadow)">
      <rect class="user-icon-bg" x="-30" y="-30" width="60" height="60" rx="10" stroke-width="1.5"/>
      <g transform="translate(-24, -24)">
        ${body}
      </g>
    </g>`
      : `    <g id="${iconId}" filter="url(#shadow)">
      <g clip-path="url(#${clipId})">
        <g transform="translate(-30, -30) scale(${scale.toFixed(6)})">
          ${body}
        </g>
      </g>
    </g>`;

  return { defs, group };
}

async function generate() {
  const iconDefs: string[] = [];
  const iconGroups: string[] = [];

  for (const [iconId, url] of Object.entries(OFFICIAL_AWS_ICONS)) {
    const raw = await fetchAwsIcon(iconId, url);
    const { defs, group } = namespaceOfficialIcon(iconId, raw);
    iconDefs.push(defs);
    iconGroups.push(`    <!-- Official AWS Icon: ${path.basename(url)} -->\n${group}`);
  }

  const markers = [
    ['arrow', '#475569'],
    ['arrow-orange', '#ED7100'],
    ['arrow-green', '#3F8624'],
    ['arrow-red', '#DD344C'],
    ['arrow-teal', '#01A88D'],
    ['arrow-pink', '#E7157B'],
    ['arrow-purple', '#8C4FFF'],
  ]
    .map(
      ([id, color]) => `    <marker id="${id}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="${color}"/>
    </marker>`,
    )
    .join('\n');

  function buildSvg(mode: 'light' | 'dark'): string {
    const isDark = mode === 'dark';
    const canvasFill = isDark ? '#0D1117' : '#FFFFFF';
    const canvasStroke = isDark ? '#30363D' : '#E2E8F0';
    const titleFill = isDark ? '#E6EDF3' : '#0F172A';
    const subFill = isDark ? '#8B949E' : '#64748B';
    const nodeTitleFill = isDark ? '#E6EDF3' : '#0F172A';
    const nodeSubFill = isDark ? '#9CA3AF' : '#64748B';
    const legendFill = isDark ? '#161B22' : '#F8FAFC';
    const legendStroke = isDark ? '#30363D' : '#E2E8F0';
    const legendTitleFill = isDark ? '#8B949E' : '#475569';
    const legendTextFill = isDark ? '#E6EDF3' : '#1E293B';
    const userBgFill = isDark ? '#21262D' : '#F1F5F9';
    const userBgStroke = isDark ? '#484F58' : '#CBD5E1';

    const darkGroups = [
      { fill: '#161B22', fillOpacity: 1, stroke: '#30363D', badgeFill: '#21262D', textColor: '#E6EDF3' },
      { fill: '#0F2318', fillOpacity: 0.75, stroke: '#238636', badgeFill: '#123320', textColor: '#7EE787' },
      { fill: '#2A1215', fillOpacity: 0.75, stroke: '#DA3633', badgeFill: '#3D161A', textColor: '#FFA198' },
    ];

    const groupsSvg = GROUPS.map((g, idx) => {
      const palette = isDark ? darkGroups[idx] : g;
      const opacityAttr =
        'fillOpacity' in palette && palette.fillOpacity !== undefined
          ? ` fill-opacity="${palette.fillOpacity}"`
          : '';
      return `  <rect x="${g.x}" y="${g.y}" width="${g.w}" height="${g.h}" rx="12" fill="${palette.fill}"${opacityAttr} stroke="${palette.stroke}" stroke-width="1.8" stroke-dasharray="7 5"/>
  <rect x="${g.x + 16}" y="${g.y + 10}" width="${g.badgeWidth}" height="26" rx="6" fill="${palette.badgeFill}"/>
  <text x="${g.x + 28}" y="${g.y + 27}" fill="${palette.textColor}" font-size="12.5" font-weight="700" letter-spacing="0.2">${escapeXml(g.title)}</text>`;
    }).join('\n\n');

    const pathsSvg = EDGES.map(
      (e) =>
        `  <path d="${e.d}" fill="none" stroke="${e.stroke}" stroke-width="${e.width ?? 2}"${e.dashed ? ` stroke-dasharray="${e.dashed}"` : ''} marker-end="url(#${e.marker})"/>`,
    ).join('\n');

    const labelsSvg = EDGES.filter((e) => e.label)
      .map(({ label: l }) => {
        if (!l) return '';
        const isAlert = l.fill === '#FEF2F2';
        const fill = isDark ? (isAlert ? '#3D161A' : '#161B22') : (l.fill ?? '#FFFFFF');
        const stroke = isDark ? (isAlert ? '#F85149' : '#484F58') : l.stroke;
        const color = isDark ? (isAlert ? '#FFA198' : '#E6EDF3') : l.color;
        return `  <rect x="${l.x}" y="${l.y}" width="${l.w}" height="17" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="0.8"/>
  <text x="${l.x + l.w / 2}" y="${l.y + 12}" text-anchor="middle" fill="${color}" font-size="9.5" font-weight="${l.bold ? '700' : '600'}">${escapeXml(l.text)}</text>`;
      })
      .join('\n');

    const nodesSvg = NODES.map((n) => {
      const subLines = n.lines
        .map(
          (line, i) =>
            `    <text x="0" y="${60 + i * 12}" text-anchor="middle" fill="${nodeSubFill}" font-size="10">${escapeXml(line)}</text>`,
        )
        .join('\n');
      return `  <g transform="translate(${n.x}, ${n.y})">
    <use href="#${n.icon}"/>
    <text x="0" y="46" text-anchor="middle" fill="${nodeTitleFill}" font-size="12" font-weight="700">${escapeXml(n.title)}</text>
${subLines}
  </g>`;
    }).join('\n\n');

    const legendSvg = LEGEND.map(
      (item) => `    <rect x="${item.x}" y="0" width="16" height="16" rx="4" fill="${item.color}"/>
    <text x="${item.x + 23}" y="12.5" fill="${legendTextFill}" font-size="12" font-weight="600">${escapeXml(item.label)}</text>`,
    ).join('\n');

    return `<!-- Generated by scripts/generate-architecture-diagram.ts (${mode} mode) — do not edit manually. -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 1310" width="1440" height="1310" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif">
  <style>
    .user-icon-bg { fill: ${userBgFill}; stroke: ${userBgStroke}; }
  </style>
  <defs>
    <filter id="shadow" x="-15%" y="-15%" width="130%" height="140%">
      <feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="#0F172A" flood-opacity="${isDark ? '0.45' : '0.14'}"/>
    </filter>
${markers}

    <!-- Official AWS Icon Gradients & ClipPaths -->
    ${iconDefs.join('\n    ')}

${iconGroups.join('\n\n')}
${CUSTOM_ICONS}
  </defs>

  <!-- Canvas -->
  <rect x="0" y="0" width="1440" height="1310" rx="14" fill="${canvasFill}" stroke="${canvasStroke}" stroke-width="1.5"/>

  <!-- Header -->
  <text x="28" y="42" fill="${titleFill}" font-size="22" font-weight="700" letter-spacing="-0.3">EHR Annotation Platform — AWS Serverless Architecture</text>
  <text x="28" y="63" fill="${subFill}" font-size="13">Event-driven clinical NLP ingestion, HIPAA-aligned PII scrubbing, DynamoDB single-table storage, WORM audit trail &amp; DoW circuit breaker</text>

  <!-- External Actors / APIs (outside AWS boundary) -->
  <g transform="translate(315, 132)">
    <use href="#icon-user"/>
    <text x="0" y="46" text-anchor="middle" fill="${nodeTitleFill}" font-size="12" font-weight="700">Clinician</text>
    <text x="0" y="60" text-anchor="middle" fill="${nodeSubFill}" font-size="10">Browser / Reviewer (External)</text>
  </g>

  <g transform="translate(565, 1126)">
    <use href="#icon-omop"/>
    <text x="0" y="46" text-anchor="middle" fill="${nodeTitleFill}" font-size="12" font-weight="700">OMOPHub</text>
    <text x="0" y="60" text-anchor="middle" fill="${nodeSubFill}" font-size="10">Vocabulary API (External)</text>
  </g>

  <!-- AWS Cloud Boundary Contents -->
  <g transform="translate(0, 120)">
  <!-- Groups -->
${groupsSvg}

  <!-- Connectors -->
${pathsSvg}

  <!-- Edge Labels -->
${labelsSvg}

  <!-- Nodes -->
${nodesSvg}
  </g>

  <!-- Cross-boundary Connectors (External <-> AWS) -->
  <path d="M 347 132 L 525 132 L 525 261" fill="none" stroke="#475569" stroke-width="2" marker-end="url(#arrow)"/>
  <rect x="392" y="110" width="96" height="17" rx="4" fill="${isDark ? '#161B22' : '#FFFFFF'}" stroke="${isDark ? '#484F58' : '#CBD5E1'}" stroke-width="0.8"/>
  <text x="440" y="122" text-anchor="middle" fill="${isDark ? '#E6EDF3' : '#334155'}" font-size="9.5" font-weight="600">API Key + JWT</text>

  <path d="M 315 198 L 315 401" fill="none" stroke="#DD344C" stroke-width="2" stroke-dasharray="5 4" marker-end="url(#arrow-red)"/>
  <rect x="267" y="250" width="96" height="17" rx="4" fill="${isDark ? '#161B22' : '#FFFFFF'}" stroke="${isDark ? '#484F58' : '#FECDD3'}" stroke-width="0.8"/>
  <text x="315" y="262" text-anchor="middle" fill="${isDark ? '#E6EDF3' : '#9F1239'}" font-size="9.5" font-weight="600">Sign-in / JWT</text>

  <path d="M 315 1004 L 315 1126 L 533 1126" fill="none" stroke="#475569" stroke-width="2" marker-end="url(#arrow)"/>
  <rect x="364" y="1104" width="128" height="17" rx="4" fill="${isDark ? '#161B22' : '#FFFFFF'}" stroke="${isDark ? '#484F58' : '#CBD5E1'}" stroke-width="0.8"/>
  <text x="428" y="1116" text-anchor="middle" fill="${isDark ? '#E6EDF3' : '#334155'}" font-size="9.5" font-weight="600">4. Grounding (HTTPS)</text>

  <!-- Legend -->
  <rect x="24" y="1214" width="1392" height="72" rx="10" fill="${legendFill}" stroke="${legendStroke}" stroke-width="1.2"/>
  <text x="44" y="1236" fill="${legendTitleFill}" font-size="11" font-weight="700" letter-spacing="0.6">AWS SERVICE CATEGORY LEGEND</text>
  <g transform="translate(44, 1252)">
${legendSvg}
  </g>
</svg>
`;
  }

  const lightSvg = buildSvg('light');
  const darkSvg = buildSvg('dark');

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_LIGHT_PATH, lightSvg, 'utf8');
  fs.writeFileSync(OUTPUT_DARK_PATH, darkSvg, 'utf8');
  fs.writeFileSync(OUTPUT_PATH, lightSvg, 'utf8');
  console.log(
    `Generated light (${lightSvg.length}B), dark (${darkSvg.length}B), and default aws-architecture.svg (${Object.keys(OFFICIAL_AWS_ICONS).length} official AWS icons)`,
  );
}

await generate();
