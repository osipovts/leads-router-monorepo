import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';

import request from 'supertest';

import { type E2eEnvironment, startGateway } from '../support/environment';

interface MockCaptchaServer {
  url: string;
  setHandler: (handler: (req: IncomingMessage, res: ServerResponse) => void) => void;
  close: () => Promise<void>;
}

async function startMockCaptchaServer(): Promise<MockCaptchaServer> {
  let currentHandler: (req: IncomingMessage, res: ServerResponse) => void = (_req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, score: 0.9 }));
  };

  const server: Server = createServer((req, res) => {
    currentHandler(req, res);
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      resolve();
    });
  });

  const address = server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('Mock captcha server has no TCP address');
  }

  return {
    url: `http://127.0.0.1:${address.port.toString()}/verify`,
    setHandler: (handler) => {
      currentHandler = handler;
    },
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => {
          if (err) {
            reject(err);
            return;
          }
          resolve();
        });
      }),
  };
}

function restoreEnv(key: string, value: string | undefined): void {
  if (value === undefined) {
    Reflect.deleteProperty(process.env, key);
  } else {
    process.env[key] = value;
  }
}

export function captchaSuite(_env: () => E2eEnvironment): void {
  describe('captcha verification', () => {
    const validLead = {
      name: 'Captcha E2E',
      contact: 'captcha-e2e@test.local',
      message: 'hello with captcha',
    };

    it('enforces Google reCAPTCHA v3 (400 missing, 403 reject, 201 pass, 201 fail-open)', async () => {
      const mock = await startMockCaptchaServer();
      const prevProvider = process.env.CAPTCHA_PROVIDER;
      const prevSecret = process.env.CAPTCHA_SECRET_KEY;
      const prevUrl = process.env.CAPTCHA_VERIFY_URL;
      const prevMinScore = process.env.CAPTCHA_GOOGLE_MIN_SCORE;

      process.env.CAPTCHA_PROVIDER = 'google';
      process.env.CAPTCHA_SECRET_KEY = 'test-google-secret';
      process.env.CAPTCHA_VERIFY_URL = mock.url;
      process.env.CAPTCHA_GOOGLE_MIN_SCORE = '0.5';

      const app = await startGateway();
      try {
        // 400 when header is missing
        await request(app.getHttpServer()).post('/api/v1/leads').send(validLead).expect(400);

        // 403 when provider rejects
        mock.setHandler((_req, res) => {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true, score: 0.1 }));
        });
        await request(app.getHttpServer())
          .post('/api/v1/leads')
          .set('X-Captcha-Token', 'low-score-token')
          .send(validLead)
          .expect(403);

        // 201 when provider passes
        mock.setHandler((_req, res) => {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true, score: 0.9 }));
        });
        await request(app.getHttpServer())
          .post('/api/v1/leads')
          .set('X-Captcha-Token', 'good-token')
          .send(validLead)
          .expect(201);

        // 201 fail-open when provider returns 503
        mock.setHandler((_req, res) => {
          res.writeHead(503, { 'Content-Type': 'text/plain' });
          res.end('Service Unavailable');
        });
        await request(app.getHttpServer())
          .post('/api/v1/leads')
          .set('X-Captcha-Token', 'any-token')
          .send(validLead)
          .expect(201);
      } finally {
        await app.close();
        await mock.close();
        restoreEnv('CAPTCHA_PROVIDER', prevProvider);
        restoreEnv('CAPTCHA_SECRET_KEY', prevSecret);
        restoreEnv('CAPTCHA_VERIFY_URL', prevUrl);
        restoreEnv('CAPTCHA_GOOGLE_MIN_SCORE', prevMinScore);
      }
    });

    it('enforces Yandex SmartCaptcha (403 reject, 201 pass)', async () => {
      const mock = await startMockCaptchaServer();
      const prevProvider = process.env.CAPTCHA_PROVIDER;
      const prevSecret = process.env.CAPTCHA_SECRET_KEY;
      const prevUrl = process.env.CAPTCHA_VERIFY_URL;

      process.env.CAPTCHA_PROVIDER = 'yandex';
      process.env.CAPTCHA_SECRET_KEY = 'test-yandex-secret';
      process.env.CAPTCHA_VERIFY_URL = mock.url;

      const app = await startGateway();
      try {
        mock.setHandler((_req, res) => {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ status: 'failed' }));
        });
        await request(app.getHttpServer())
          .post('/api/v1/leads')
          .set('X-Captcha-Token', 'bad-yandex-token')
          .send(validLead)
          .expect(403);

        mock.setHandler((_req, res) => {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ status: 'ok' }));
        });
        await request(app.getHttpServer())
          .post('/api/v1/leads')
          .set('X-Captcha-Token', 'good-yandex-token')
          .send(validLead)
          .expect(201);
      } finally {
        await app.close();
        await mock.close();
        restoreEnv('CAPTCHA_PROVIDER', prevProvider);
        restoreEnv('CAPTCHA_SECRET_KEY', prevSecret);
        restoreEnv('CAPTCHA_VERIFY_URL', prevUrl);
      }
    });
  });
}
