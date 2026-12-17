# Notification Service API

The service listens on port `3002` but registers no HTTP application routes.
It is not exposed through the API Gateway. HTTP requests therefore receive
the framework's default not-found response; there are no HTTP success
responses or HTTP auth rules to document.

## RabbitMQ consumer contract

The consumer reads JSON messages from `noti-queue`:

```json
{
  "recepientEmail": "customer@example.test",
  "subject": "Booking confirmed",
  "text": "..."
}
```

`recepientEmail` is the current payload spelling. Booking Service uses the
first passenger's email. The consumer acknowledges after email send succeeds.
Email delivery runs asynchronously and is separate from the booking API
response.
