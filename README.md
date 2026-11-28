# О проекте

Бэкенд для приема лид-форм и отправки их в различные приемники: PostgreSQL, Telegram, email и другие адаптеры. В
монорепе также лежит минимальный пример фронтенда — `apps/frontend`.

## Архитектура

```
  [ Gateway ] ──► [ BullMQ/Redis ] ──► [ Router ]
                                            │
        ┌────────────┬──────────────┬───────┴──────┐
        ▼            ▼              ▼              ▼
     [ DB ]     [ Telegram ]    [ Email ]       [ HTTP ] ──► [ Gateway: Каскад ]
```

## Каскад

HTTP-адаптер позволяет строить цепочки инстансов: в `HTTP_LEAD_DELIVERY_ENDPOINTS` можно указать один или несколько
эндпоинтов `POST /api/v1/leads` на других серверах-инстансах, организовав таким образом каскад.

Каскад может быть полезен для отправки лидов из РФ в Telegram и другие деградировавшие в стране сервисы: входной узел на
российском сервере принимает лид (там же можно его сохранить в БД-адаптере чтобы он точно не потерялся), затем через
HTTP-адаптер лид отправляется на зарубежный инстанс, и оттуда уходит в Telegram.

## Быстрый запуск

Скопируйте репозиторий

```bash
git clone https://github.com/osipovts/leads-router-monorepo.git
```

Скопируйте `.env.example` в `.env` и настройте проект.

```bash
cd leads-router-monorepo
cp .env.example .env # здесь лежат инфраструктурные переменные - учётные данные, порты
cp apps/gateway/.env.example apps/gateway/.env # лимиты запросов, Swagger, BullMQ
cp apps/router/.env.example apps/router/.env # учётные данные адаптеров (Telegram, PostgreSQL, email)
```

Запустите

```bash
docker compose up --build
```

После запуска будут доступны:

1. Пример фронтенда на [http://localhost:5173](http://localhost:5173)
2. Swagger UI на [http://localhost:3000/docs](http://localhost:3000/docs). Включается переменной `APP_SWAGGER_ENABLE`
   в `apps/gateway/.env`; путь лежит вне `/api`, поэтому nginx фронтенда не проксирует его наружу
3. Bull Dashboard на [http://localhost:4000](http://localhost:4000)

Healthcheck контейнеров: gateway отвечает на `GET /health` (вне `/api`, наружу через nginx не проксируется) и
возвращает 503, пока очередь не подключена к Redis; router без HTTP-сервера обновляет файл пульса
`/tmp/router-heartbeat`, пока воркер работает и подключён к Redis.

`docker-compose.yml` содержит лишь самодостаточную демо-конфигурацию: для полноценного production-использования он не
рекомендуется.

# Фронтенд

`apps/frontend` - минимальное React-приложение (Vite + TS): форма отправки лида на `POST /api/v1/leads` с показом
результата и тремя демо-страницами для ручной проверки капчи:

* `/none` (и `/`) — без капчи (`CAPTCHA_PROVIDER=none`)
* `/google` — Google reCAPTCHA v3 (`CAPTCHA_PROVIDER=google`, требуется `VITE_GOOGLE_CAPTCHA_SITE_KEY`)
* `/yandex` — Yandex SmartCaptcha (`CAPTCHA_PROVIDER=yandex`, требуется `VITE_YANDEX_CAPTCHA_SITE_KEY`)

Порт фронтенда настраивается переменной `FRONTEND_FORWARD_PORT` в корневом `.env` (по умолчанию `5173`).

## Капча (`apps/gateway`)

Проверка капчи включается для `POST /api/v1/leads` через переменные окружения в `apps/gateway/.env`:

* `CAPTCHA_PROVIDER`: `none` (по умолчанию) | `google` | `yandex`
* `CAPTCHA_SECRET_KEY`: секретный ключ провайдера (обязателен при `provider != none`)
* `CAPTCHA_TIMEOUT_MS`: таймаут запроса к провайдеру в мс (`500..15000`, по умолчанию `3000`)
* `CAPTCHA_GOOGLE_MIN_SCORE`: минимальный порог `score` для Google reCAPTCHA v3 (`0.0..1.0`, по умолчанию `0.5`)
* `CAPTCHA_VERIFY_URL`: опциональное переопределение endpoint проверки (в `production` требуется `https:`)

Клиент передаёт токен в заголовке `X-Captcha-Token`. При сбое провайдера, таймауте или `5xx` `gateway` переходит в
`fail-open` (пропускает лид и пишет `warn`-лог), чтобы сбой внешнего сервиса не останавливал приём заявок.

* Для Google reCAPTCHA v3 обязательно включите **domain verification** в консоли Google reCAPTCHA.
* При кросс-доменных запросах к `gateway` (без same-origin прокси) разрешите заголовок `X-Captcha-Token` в
  `Access-Control-Allow-Headers` на уровне прокси/CORS.

# Тесты

```
pnpm lint
pnpm test:unit
pnpm typecheck
pnpm test:e2e
```
