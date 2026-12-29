import { timingSafeEqual } from 'node:crypto';
import { Elysia, status } from 'elysia';
import { cors } from '@elysiajs/cors';
import { rateLimit } from 'elysia-rate-limit';
import { documentsApp } from './documents/documents.router';
import { annotationsApp } from './annotations/annotations.router';
import { verifyClinicianAuth } from './middleware/auth';
import { config } from 'shared';

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

export const app = new Elysia()
  .use(
    rateLimit({
      duration: 60000,
      max: 60,
      generator: (req) => {
        const forwarded = req.headers.get('x-forwarded-for');
        if (forwarded) {
          const ips = forwarded.split(',').map((ip) => ip.trim());
          return ips[ips.length - 1] || 'unknown';
        }
        return req.headers.get('x-real-ip') || 'unknown';
      },
      errorResponse: new Response(
        JSON.stringify({
          error: 'Too Many Requests',
          message: 'Rate limit exceeded. Please try again later.',
        }),
        {
          status: 429,
          headers: { 'Content-Type': 'application/json' },
        },
      ),
    }),
  )
  .use(
    !config.isLambda
      ? cors({
          origin: Array.from(config.allowedOrigins),
          allowedHeaders: [
            'Content-Type',
            'Authorization',
            'X-Amz-Date',
            'X-Api-Key',
            'X-Origin-Verify',
            'X-Amz-Security-Token',
          ],
          methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        })
      : (x) => x,
  )
  .onRequest(({ request }) => {
    if (!config.isProduction) {
      const url = new URL(request.url);
      console.log(`[Elysia Logger] ${request.method} ${url.pathname}`);
    }
  })
  .onBeforeHandle('global', async ({ request }) => {
    const url = new URL(request.url);
    if (url.pathname === '/' || request.method === 'OPTIONS') {
      return;
    }

    const origin = request.headers.get('origin');
    const originSecret = request.headers.get('x-origin-verify');

    if (origin && !config.allowedOrigins.has(origin)) {
      return status(403, {
        error: 'Forbidden',
        message: 'Unauthorized origin',
      });
    }

    if (
      config.originVerifySecret &&
      (!originSecret || !safeEqual(originSecret, config.originVerifySecret))
    ) {
      return status(403, {
        error: 'Forbidden',
        message: 'Invalid origin verification secret',
      });
    }

    const apiKey = request.headers.get('x-api-key');
    const expectedApiKey = config.apiKey;

    if (!apiKey || !expectedApiKey || !safeEqual(apiKey, expectedApiKey)) {
      return status(401, {
        error: 'Unauthorized',
        message: 'Invalid or missing API Key',
      });
    }

    // Read endpoints (GET/HEAD) are intentionally public for the synthetic-data demo.
    // All mutating methods (POST, PUT, PATCH, DELETE) require a verified Cognito clinician JWT.
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      const authHeader =
        request.headers.get('authorization') ||
        request.headers.get('Authorization');
      if (!authHeader) {
        return status(401, {
          error: 'Unauthorized',
          message: 'Clinician authentication required for write operations',
        });
      }
      const clinician = await verifyClinicianAuth(authHeader);
      if (!clinician) {
        return status(401, {
          error: 'Unauthorized',
          message: 'Invalid or expired clinician authentication token',
        });
      }
    }
  })
  .use(documentsApp)
  .use(annotationsApp)
  .get('/', () => ({ status: 'ok', framework: 'elysia' }));

export type App = typeof app;
