import { GoogleRecaptchaV3Verifier } from '../verifiers/google-recaptcha-v3.verifier';
import { YandexSmartCaptchaVerifier } from '../verifiers/yandex-smartcaptcha.verifier';

function mockJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function getFormBody(init: RequestInit | undefined): URLSearchParams {
  expect(init?.body).toBeInstanceOf(URLSearchParams);
  if (!(init?.body instanceof URLSearchParams)) {
    throw new Error('Expected URLSearchParams body');
  }
  return init.body;
}

describe('CaptchaVerifiers', () => {
  const originalFetch = globalThis.fetch;
  let fetchMock: jest.MockedFunction<typeof fetch>;

  beforeEach(() => {
    fetchMock = jest.fn();
    globalThis.fetch = fetchMock;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  describe('GoogleRecaptchaV3Verifier', () => {
    const verifier = new GoogleRecaptchaV3Verifier('secret-key', 0.5, 'https://example.test/siteverify');

    it('returns pass on success=true with score >= minScore and sends remoteip when provided', async () => {
      fetchMock.mockResolvedValue(mockJsonResponse({ success: true, score: 0.8 }));

      const result = await verifier.verify('tok-123', '203.0.113.10', AbortSignal.timeout(1000));

      expect(result).toEqual({ status: 'pass' });
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe('https://example.test/siteverify');
      const body = getFormBody(init);
      expect(body.get('secret')).toBe('secret-key');
      expect(body.get('response')).toBe('tok-123');
      expect(body.get('remoteip')).toBe('203.0.113.10');
    });

    it('omits remoteip when clientIp is undefined', async () => {
      fetchMock.mockResolvedValue(mockJsonResponse({ success: true, score: 0.5 }));

      await verifier.verify('tok-123', undefined, AbortSignal.timeout(1000));

      const body = getFormBody(fetchMock.mock.calls[0][1]);
      expect(body.has('remoteip')).toBe(false);
    });

    it('returns reject on low score', async () => {
      fetchMock.mockResolvedValue(mockJsonResponse({ success: true, score: 0.2 }));

      const result = await verifier.verify('tok-123', undefined, AbortSignal.timeout(1000));

      expect(result).toEqual({ status: 'reject', reason: 'low_score', score: 0.2, errorCodes: undefined });
    });

    it('returns reject when success is false', async () => {
      fetchMock.mockResolvedValue(mockJsonResponse({ success: false, 'error-codes': ['invalid-input-response'] }));

      const result = await verifier.verify('tok-123', undefined, AbortSignal.timeout(1000));

      expect(result).toEqual({
        status: 'reject',
        reason: 'verification_failed',
        errorCodes: ['invalid-input-response'],
      });
    });

    it.each([400, 413])('maps HTTP %i to reject', async (status) => {
      fetchMock.mockResolvedValue(new Response('bad request', { status }));

      const result = await verifier.verify('tok-123', undefined, AbortSignal.timeout(1000));

      expect(result).toEqual({ status: 'reject', reason: `http_${String(status)}` });
    });

    it.each([401, 403, 404, 429, 500, 503])('maps HTTP %i to provider_error', async (status) => {
      fetchMock.mockResolvedValue(new Response('error', { status }));

      const result = await verifier.verify('tok-123', undefined, AbortSignal.timeout(1000));

      expect(result).toEqual({ status: 'provider_error', reason: `http_${String(status)}`, httpStatus: status });
    });

    it('maps invalid JSON to provider_error', async () => {
      fetchMock.mockResolvedValue(new Response('not-json', { status: 200 }));

      const result = await verifier.verify('tok-123', undefined, AbortSignal.timeout(1000));

      expect(result).toEqual({ status: 'provider_error', reason: 'invalid_json' });
    });

    it('maps TimeoutError to provider_error with reason timeout', async () => {
      const timeoutError = new Error('timed out');
      timeoutError.name = 'TimeoutError';
      fetchMock.mockRejectedValue(timeoutError);

      const result = await verifier.verify('tok-123', undefined, AbortSignal.timeout(1000));

      expect(result).toEqual({ status: 'provider_error', reason: 'timeout' });
    });

    it('maps network error to provider_error with reason network_error', async () => {
      fetchMock.mockRejectedValue(new TypeError('fetch failed'));

      const result = await verifier.verify('tok-123', undefined, AbortSignal.timeout(1000));

      expect(result).toEqual({ status: 'provider_error', reason: 'network_error' });
    });
  });

  describe('YandexSmartCaptchaVerifier', () => {
    const verifier = new YandexSmartCaptchaVerifier('yandex-secret', 'https://example.test/validate');

    it('returns pass on status=ok and sends ip when provided', async () => {
      fetchMock.mockResolvedValue(mockJsonResponse({ status: 'ok', message: '' }));

      const result = await verifier.verify('ytok', '198.51.100.5', AbortSignal.timeout(1000));

      expect(result).toEqual({ status: 'pass' });
      const body = getFormBody(fetchMock.mock.calls[0][1]);
      expect(body.get('secret')).toBe('yandex-secret');
      expect(body.get('token')).toBe('ytok');
      expect(body.get('ip')).toBe('198.51.100.5');
    });

    it('omits ip when clientIp is undefined', async () => {
      fetchMock.mockResolvedValue(mockJsonResponse({ status: 'ok' }));

      await verifier.verify('ytok', undefined, AbortSignal.timeout(1000));

      const body = getFormBody(fetchMock.mock.calls[0][1]);
      expect(body.has('ip')).toBe(false);
    });

    it('returns reject on status=failed', async () => {
      fetchMock.mockResolvedValue(mockJsonResponse({ status: 'failed' }));

      const result = await verifier.verify('ytok', undefined, AbortSignal.timeout(1000));

      expect(result).toEqual({ status: 'reject', reason: 'verification_failed' });
    });

    it.each([400, 413])('maps HTTP %i to reject', async (status) => {
      fetchMock.mockResolvedValue(new Response('bad', { status }));

      const result = await verifier.verify('ytok', undefined, AbortSignal.timeout(1000));

      expect(result).toEqual({ status: 'reject', reason: `http_${String(status)}` });
    });

    it.each([401, 403, 429, 502])('maps HTTP %i to provider_error', async (status) => {
      fetchMock.mockResolvedValue(new Response('err', { status }));

      const result = await verifier.verify('ytok', undefined, AbortSignal.timeout(1000));

      expect(result).toEqual({ status: 'provider_error', reason: `http_${String(status)}`, httpStatus: status });
    });
  });
});
