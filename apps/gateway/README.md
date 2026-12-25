# Gateway

HTTP-вход: принимает лиды, проверяет лимиты и капчу, ставит по задаче BullMQ на каждый канал доставки.

## Эндпоинты

* `POST /api/v1/leads` — валидирует тело (`LeadRequestDto`), при необходимости проверяет капчу и рассылает лид во все
  каналы. Повтор запроса с тем же `id` дедуплицируется на стороне Redis (`LEADS_DEDUPLICATION_TTL_MS`).
* `GET /health` — проверка готовности очереди для healthcheck (`503`, пока нет соединения с Redis). Вынесен за
  пределы `/api`, чтобы nginx фронтенда не проксировал его наружу.

## Swagger

Включается `APP_SWAGGER_ENABLE=true`. Пути `APP_SWAGGER_API_DOCS` (`docs`) и `APP_SWAGGER_API_JSON_DOCS` (`json-docs`)
намеренно лежат вне `/api`.

## Rate limiting

Счётчики хранятся в Redis (Lua-скрипт, фиксированное окно), поэтому лимит общий для всех реплик `gateway`. Настройки:
`THROTTLE_TTL_MS` и `THROTTLE_LIMIT`. За reverse-proxy задайте `APP_TRUST_PROXY_HOPS`, иначе все клиенты поделят IP
прокси. При недоступности Redis запросы сразу получают `503`.

## Очередь и повторы

Настройки BullMQ: `BULLMQ_CONNECTION_*`, `LEADS_QUEUE_ATTEMPTS`, `LEADS_QUEUE_BACKOFF`,
`LEADS_QUEUE_COMPLETED_RETENTION_MS`, `LEADS_QUEUE_FAILED_RETENTION_MS`. При потере Redis команды не буферизуются
локально (`enableOfflineQueue: false`, таймаут команды 5 с).

## Капча

Включается для `POST /api/v1/leads` в `apps/gateway/.env`:

* `CAPTCHA_PROVIDER`: `none` (по умолчанию) | `google` | `yandex`;
* `CAPTCHA_SECRET_KEY`: секретный ключ провайдера (обязателен при `provider != none`);
* `CAPTCHA_TIMEOUT_MS`: таймаут запроса к провайдеру в мс (`500..15000`, по умолчанию `3000`);
* `CAPTCHA_GOOGLE_MIN_SCORE`: минимальный `score` для Google reCAPTCHA v3 (`0.0..1.0`, по умолчанию `0.5`);
* `CAPTCHA_VERIFY_URL`: переопределение endpoint проверки (в `production` только `https:`).

Токен передаётся в заголовке `X-Captcha-Token`. При сетевой ошибке, таймауте или `5xx` провайдера срабатывает
`fail-open` (лид пропускается, пишется `warn`-лог); после серии сбоев открывается circuit breaker.

* Для Google reCAPTCHA v3 включите **domain verification** в консоли Google.
* При кросс-доменных запросах без same-origin прокси разрешите `X-Captcha-Token` в `Access-Control-Allow-Headers`.
