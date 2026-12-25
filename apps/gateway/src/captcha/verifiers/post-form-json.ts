import type { CaptchaVerifyResult } from '../captcha-verifier.interface';

export type PostFormJsonResult = { ok: true; data: unknown } | { ok: false; result: CaptchaVerifyResult };

export async function postFormJson(
  url: string,
  params: URLSearchParams,
  signal: AbortSignal,
): Promise<PostFormJsonResult> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params,
      signal,
    });
  } catch (error: unknown) {
    const isTimeout = error instanceof Error && error.name === 'TimeoutError';
    return { ok: false, result: { status: 'provider_error', reason: isTimeout ? 'timeout' : 'network_error' } };
  }

  if (response.status === 400 || response.status === 413) {
    return { ok: false, result: { status: 'reject', reason: `http_${String(response.status)}` } };
  }

  if (!response.ok) {
    return {
      ok: false,
      result: {
        status: 'provider_error',
        reason: `http_${String(response.status)}`,
        httpStatus: response.status,
      },
    };
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { ok: false, result: { status: 'provider_error', reason: 'invalid_json' } };
  }

  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return { ok: false, result: { status: 'provider_error', reason: 'invalid_json' } };
  }

  return { ok: true, data: body };
}
