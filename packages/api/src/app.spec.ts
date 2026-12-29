import { describe, expect, test, beforeEach, afterEach } from 'bun:test';
import { app } from './app';
import {
  validateEnv,
  AnnotationEntity,
  AuditLogEntity,
  MEDICAL_ENTITIES,
} from 'shared';

describe('App Security & Middleware', () => {
  const originalSecret = process.env.ORIGIN_VERIFY_SECRET;
  const originalApiKey = process.env.API_KEY;

  afterEach(() => {
    if (originalSecret !== undefined) {
      process.env.ORIGIN_VERIFY_SECRET = originalSecret;
    } else {
      delete process.env.ORIGIN_VERIFY_SECRET;
    }
    if (originalApiKey !== undefined) {
      process.env.API_KEY = originalApiKey;
    } else {
      delete process.env.API_KEY;
    }
  });

  test('GET / healthcheck returns status ok', async () => {
    const response = await app.handle(new Request('http://localhost/'));
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data).toEqual({ status: 'ok', framework: 'elysia' });
  });

  test('allows request from allowed origin', async () => {
    const response = await app.handle(
      new Request('http://localhost/', {
        headers: { origin: 'https://ehr-backend-frontend.vercel.app' },
      }),
    );
    expect(response.status).toBe(200);
  });

  test('rejects request from forbidden origin with 403', async () => {
    const response = await app.handle(
      new Request('http://localhost/documents', {
        headers: { origin: 'https://malicious-site.com' },
      }),
    );
    expect(response.status).toBe(403);
    const data = await response.json();
    expect(data).toEqual({
      error: 'Forbidden',
      message: 'Unauthorized origin',
    });
  });

  test('rejects request when ORIGIN_VERIFY_SECRET is set and header is missing/invalid', async () => {
    process.env.ORIGIN_VERIFY_SECRET = 'secret_token_123';

    const response = await app.handle(
      new Request('http://localhost/documents', {
        headers: {
          origin: 'https://ehr-backend-frontend.vercel.app',
          'x-origin-verify': 'wrong_secret',
        },
      }),
    );
    expect(response.status).toBe(403);
    const data = await response.json();
    expect(data).toEqual({
      error: 'Forbidden',
      message: 'Invalid origin verification secret',
    });
  });

  test('allows request when ORIGIN_VERIFY_SECRET matches', async () => {
    process.env.ORIGIN_VERIFY_SECRET = 'secret_token_123';

    const response = await app.handle(
      new Request('http://localhost/', {
        headers: {
          origin: 'https://ehr-backend-frontend.vercel.app',
          'x-origin-verify': 'secret_token_123',
        },
      }),
    );
    expect(response.status).toBe(200);
  });

  test('rejects request with 401 when API key is missing or invalid on protected route', async () => {
    delete process.env.ORIGIN_VERIFY_SECRET;
    process.env.API_KEY = 'test_api_key_123';

    const response = await app.handle(
      new Request('http://localhost/documents', {
        headers: {
          origin: 'https://ehr-backend-frontend.vercel.app',
          'x-api-key': 'wrong_key',
        },
      }),
    );
    expect(response.status).toBe(401);
    const data = await response.json();
    expect(data).toEqual({
      error: 'Unauthorized',
      message: 'Invalid or missing API Key',
    });
  });

  test('triggers rate limiter based on right-most IP in X-Forwarded-For', async () => {
    const targetIp = '203.0.113.99';
    const makeReq = (spoofedPrefix: string) =>
      app.handle(
        new Request('http://localhost/', {
          headers: {
            'x-forwarded-for': `${spoofedPrefix}, ${targetIp}`,
            origin: 'https://ehr-backend-frontend.vercel.app',
          },
        }),
      );

    // Send 60 requests with varying spoofed prefixes but same right-most IP
    for (let i = 0; i < 60; i++) {
      const res = await makeReq(`1.2.3.${i}`);
      expect(res.status).toBe(200);
    }

    // 61st request should be rate limited because right-most IP matches
    const rateLimitedRes = await makeReq('9.9.9.9');
    expect(rateLimitedRes.status).toBe(429);
  });
});

describe('Boot-Time Environment Variable Validation (TypeBox)', () => {
  test('validates valid environment configuration successfully', () => {
    const result = validateEnv({
      NODE_ENV: 'development',
      PORT: '3000',
    });
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  test('catches invalid NODE_ENV deployment mode and throws error', () => {
    const result = validateEnv(
      {
        NODE_ENV: 'staging',
      },
      { throwOnError: false },
    );
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('NODE_ENV'))).toBe(true);

    expect(() => {
      validateEnv({
        NODE_ENV: 'staging',
      });
    }).toThrow('Boot-Time Config Validation Failed');
  });

  test('catches invalid data type format via TypeBox schema', () => {
    const result = validateEnv(
      {
        NODE_ENV: 'development',
        PORT: 'invalid_port_string',
      },
      { throwOnError: false },
    );
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  test('throws error in production when mandatory variables (including API_KEY) are missing', () => {
    expect(() => {
      validateEnv({
        NODE_ENV: 'production',
        DOCUMENTS_BUCKET_NAME: 'test-bucket',
        EHR_TABLE_NAME: 'test-table',
        // missing API_KEY
      });
    }).toThrow('Boot-Time Config Validation Failed');
  });

  test('passes validation in production when all required variables are set', () => {
    const result = validateEnv({
      NODE_ENV: 'production',
      DOCUMENTS_BUCKET_NAME: 'test-bucket',
      EHR_TABLE_NAME: 'test-table',
      API_KEY: 'secret-key-123456789',
    });
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });
});

describe('Cognito Clinician Authentication Guard', () => {
  const dummyUuid = '123e4567-e89b-12d3-a456-426614174000';
  const testApiKey = 'valid_test_api_key_456';
  const defaultHeaders = {
    'Content-Type': 'application/json',
    'x-api-key': testApiKey,
  };

  const originalApiKey = process.env.API_KEY;
  const originalSecret = process.env.ORIGIN_VERIFY_SECRET;

  beforeEach(() => {
    delete process.env.ORIGIN_VERIFY_SECRET;
    process.env.API_KEY = testApiKey;
  });

  afterEach(() => {
    if (originalApiKey !== undefined) {
      process.env.API_KEY = originalApiKey;
    } else {
      delete process.env.API_KEY;
    }
    if (originalSecret !== undefined) {
      process.env.ORIGIN_VERIFY_SECRET = originalSecret;
    } else {
      delete process.env.ORIGIN_VERIFY_SECRET;
    }
  });

  test('PATCH /annotations/:id rejects with 401 when Authorization token is invalid', async () => {
    process.env.API_KEY = testApiKey;
    const response = await app.handle(
      new Request(`http://localhost/annotations/${dummyUuid}`, {
        method: 'PATCH',
        headers: {
          ...defaultHeaders,
          Authorization: 'Bearer invalid-token',
        },
        body: JSON.stringify({ status: 'accepted' }),
      }),
    );
    expect(response.status).toBe(401);
    const data = await response.json();
    expect(data).toEqual({
      error: 'Unauthorized',
      message: 'Invalid or expired clinician authentication token',
    });
  });

  test('PATCH /annotations/:id rejects with 401 when status is updated without clinician Authorization header', async () => {
    process.env.API_KEY = testApiKey;
    const response = await app.handle(
      new Request(`http://localhost/annotations/${dummyUuid}`, {
        method: 'PATCH',
        headers: defaultHeaders,
        body: JSON.stringify({ status: 'accepted' }),
      }),
    );

    expect(response.status).toBe(401);
    const data = await response.json();
    expect(data).toEqual({
      error: 'Unauthorized',
      message: 'Clinician authentication required for write operations',
    });
  });

  test('PATCH /annotations/:id rejects with 401 even when status is omitted', async () => {
    const response = await app.handle(
      new Request(`http://localhost/annotations/${dummyUuid}`, {
        method: 'PATCH',
        headers: defaultHeaders,
        body: JSON.stringify({ text: 'modified text' }),
      }),
    );

    expect(response.status).toBe(401);
  });

  test('POST /annotations rejects with 401 without clinician Authorization header', async () => {
    const response = await app.handle(
      new Request('http://localhost/annotations', {
        method: 'POST',
        headers: defaultHeaders,
        body: JSON.stringify({
          documentId: 'doc-123',
          text: 'diabetes',
          label: MEDICAL_ENTITIES.CONDITION,
          startOffset: 0,
          endOffset: 8,
          source: 'human',
        }),
      }),
    );

    expect(response.status).toBe(401);
  });

  test('DELETE /annotations/:id rejects with 401 without clinician Authorization header', async () => {
    const response = await app.handle(
      new Request(`http://localhost/annotations/${dummyUuid}`, {
        method: 'DELETE',
        headers: defaultHeaders,
      }),
    );

    expect(response.status).toBe(401);
  });

  test('POST /annotations/relationships rejects with 401 without clinician Authorization header', async () => {
    const response = await app.handle(
      new Request('http://localhost/annotations/relationships', {
        method: 'POST',
        headers: defaultHeaders,
        body: JSON.stringify({
          documentId: 'doc-123',
          sourceAnnotationId: dummyUuid,
          targetAnnotationId: dummyUuid,
          relationType: 'treatment_for',
        }),
      }),
    );

    expect(response.status).toBe(401);
  });

  test('DELETE /annotations/relationships/:id rejects with 401 without clinician Authorization header', async () => {
    const response = await app.handle(
      new Request(
        `http://localhost/annotations/relationships/${dummyUuid}?documentId=doc-123`,
        {
          method: 'DELETE',
          headers: defaultHeaders,
        },
      ),
    );

    expect(response.status).toBe(401);
  });

  test('PATCH /annotations/:id accepts valid clinician Authorization token and records clinician audit log', async () => {
    process.env.API_KEY = testApiKey;
    const origQuery = (AnnotationEntity as any).query;
    const origPatch = (AnnotationEntity as any).patch;
    const origAuditCreate = (AuditLogEntity as any).create;

    let auditedDescription = '';
    (AuditLogEntity as any).create = (payload: any) => ({
      go: () => {
        auditedDescription = payload.description || '';
        return Promise.resolve({ data: payload });
      },
    });

    const sampleAnnotation = {
      documentId: 'doc-123',
      annotationId: dummyUuid,
      text: 'diabetes',
      label: MEDICAL_ENTITIES.CONDITION,
      startOffset: 0,
      endOffset: 8,
      source: 'human' as const,
      status: 'suggested' as const,
      createdAt: new Date().toISOString(),
    };

    (AnnotationEntity as any).query = {
      bySk: () => ({
        go: () =>
          Promise.resolve({
            data: [sampleAnnotation],
          }),
      }),
    };

    (AnnotationEntity as any).patch = () => ({
      set: (updates: any) => ({
        go: () =>
          Promise.resolve({
            data: {
              ...sampleAnnotation,
              ...updates,
            },
          }),
      }),
    });

    try {
      const response = await app.handle(
        new Request(`http://localhost/annotations/${dummyUuid}`, {
          method: 'PATCH',
          headers: {
            ...defaultHeaders,
            Authorization: 'Bearer valid-clinician-token',
          },
          body: JSON.stringify({ status: 'accepted' }),
        }),
      );

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.status).toBe('accepted');
      expect(auditedDescription).toContain('dr.smith@hospital.org');
      expect(auditedDescription).toContain('approved suggested');
    } finally {
      (AnnotationEntity as any).query = origQuery;
      (AnnotationEntity as any).patch = origPatch;
      if (origAuditCreate) {
        (AuditLogEntity as any).create = origAuditCreate;
      }
    }
  });
});
