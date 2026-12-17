# Notification Service architecture

Notification Service turns booking confirmation messages into email. Booking Service publishes a message to RabbitMQ; the notification consumer sends it through Gmail SMTP using Nodemailer.

```mermaid
flowchart LR
  Booking[Booking Service] -->|Email message| Queue[(RabbitMQ noti-queue)]
  Queue --> Notification[Notification Service]
  Notification -->|Nodemailer and SMTP| Gmail[Gmail]
```

## Message flow

The consumer reads JSON containing a recipient email, subject, and text. It acknowledges the message after the email send resolves. Email processing is asynchronous, so the booking workflow does not wait for delivery.

## Implementation

The service contains the RabbitMQ consumer and email transport setup. Its runtime does not register a customer-facing HTTP API. See the [queue contract](API.md) and [service guide](README.md) for local configuration.
