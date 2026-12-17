# Notification Service guide

Notification Service consumes booking-confirmation messages from RabbitMQ and sends email through Nodemailer and Gmail SMTP.

## At a glance

- **Queue:** `noti-queue`.
- **Integrations:** RabbitMQ and Gmail SMTP.
- **Tests:** 2 tests; see [test report](../../docs/TEST_METRICS.md).

## Run locally

```powershell
npm ci
Copy-Item .env.example .env
npm run dev
npm test
```

Configure `PORT` (default `3002`), `RABBITMQ_URL` (default
`amqp://localhost`), `GMAIL_EMAIL`, and `GMAIL_PASS` in local settings.

## Message flow

Booking Service publishes a JSON message containing `recepientEmail`,
`subject`, and `text`. The consumer sends the email and acknowledges the
message after the send resolves. This lets booking requests complete while
email delivery runs asynchronously.

See the [queue contract](API.md) and [architecture](ARCHITECTURE.md) for
message and consumer details.
