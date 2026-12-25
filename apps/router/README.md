# Router

Воркер BullMQ без HTTP-сервера. Каждый канал доставки — отдельный NestJS-модуль в
`src/leads/infrastructure/delivery/<канал>/`; работа с БД и внешними SDK скрыта в `lead.repository.ts` и `*.client.ts`.

## console

Пишет лид целиком (включая `contact` и `message`) в лог. Используется только для отладки, по умолчанию выключен.

* `CONSOLE_LEAD_DELIVERY_ENABLED` (по умолчанию `false`).

## database

Сохраняет лиды в PostgreSQL через Prisma (`id` — первичный ключ, повторы пропускаются).

* `DATABASE_LEAD_DELIVERY_ENABLED`;
* `DATABASE_URL` — валидируется только при включённом канале;
* `DATABASE_CONNECTION_TIMEOUT`, `DATABASE_STATEMENT_TIMEOUT` — таймауты pg в мс (по умолчанию `10000` и `15000`).

## telegram

Отправляет лид через Bot API. На `429` задержка повтора не меньше `retry_after` из ответа Telegram, даже если backoff
очереди (`LEADS_QUEUE_BACKOFF`) короче. Выкатывайте `router` раньше `gateway`: задачи ссылаются на стратегию backoff,
которую регистрирует воркер.

* `TELEGRAM_LEAD_DELIVERY_ENABLED`;
* `TELEGRAM_LEAD_DELIVERY_CHAT_ID`;
* `TELEGRAM_CLIENT_TOKEN`.

## http

Рассылает лид по списку URL. Редиректы отключены (`3xx` — постоянная ошибка без ретраев, чтобы `POST` не превращался
в `GET` без тела). Клиентские ретраи отключены — повторяет только BullMQ. Если получатель вернул `Retry-After`
(секунды или HTTP-date), повтор ждёт не меньше самой долгой запрошенной паузы.

В логах и ошибках задач URL маскируется до origin и префикса SHA-256 (`https://host [3f2a9c01b2d4]`). При частичном
сбое принявшие лид адресаты записываются в `deliveredDestinations` (SHA-256 от URL), и повтор идёт только к
остальным. При падении воркера между ответом и записью отметки возможен дубль — получатель должен дедуплицировать
запросы по `id`.

* `HTTP_LEAD_DELIVERY_ENABLED`;
* `HTTP_LEAD_DELIVERY_ENDPOINTS` — URL через запятую;
* `HTTP_CLIENT_TIMEOUT` — таймаут запроса в мс.

## email

Отправляет лид через SMTP (`nodemailer`).

* `EMAIL_LEAD_DELIVERY_ENABLED`;
* `EMAIL_LEAD_DELIVERY_TO`;
* `EMAIL_CLIENT_HOST`, `EMAIL_CLIENT_PORT`, `EMAIL_CLIENT_SECURE`, `EMAIL_CLIENT_USER`, `EMAIL_CLIENT_PASSWORD`,
  `EMAIL_CLIENT_FROM`;
* `EMAIL_CLIENT_REQUIRE_TLS` — при `EMAIL_CLIENT_SECURE=false` требует STARTTLS (по умолчанию `true`);
* `EMAIL_CLIENT_CONNECTION_TIMEOUT`, `EMAIL_CLIENT_GREETING_TIMEOUT`, `EMAIL_CLIENT_SOCKET_TIMEOUT` — таймауты в мс
  (по умолчанию `10000`, `10000` и `30000`).
