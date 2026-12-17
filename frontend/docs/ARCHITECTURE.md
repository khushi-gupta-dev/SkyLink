# Frontend architecture

## Structure and layers

| Path | Responsibility |
|---|---|
| `src/App.jsx` | Browser route table |
| `src/pages/` | Search, booking, account, support, recovery, and admin screens |
| `src/components/` | Shared UI components |
| `src/services/api.js` | API base URL and fetch helper |
| `src/services/auth.js` | Signup/signin/current-user Gateway requests |
| `src/services/admin.js` | Admin catalogue, booking, disruption, and recovery requests |
| `src/services/recovery.js` | Customer recovery requests |
| `vite.config.js` | Development proxy to the API Gateway |

The browser stores the JWT in `sessionStorage` by default, or `localStorage`
when the user chooses to remain signed in. Authenticated requests send
`x-access-token`; sign-out clears both stores. No server-side application data
is persisted by the frontend.

## Browser routes

`/`, `/flight-search`, `/assistant`, `/login`, `/signup`, `/admin`,
`/booking/:flightId`, `/my-bookings`, `/my-bookings/:id`, `/recovery`, and
`/profile` are registered in `src/App.jsx`. Unmatched paths redirect to
`/login`.

## Communication

```mermaid
flowchart LR
  Browser[React app] -->|same-origin or VITE_API_BASE_URL| Gateway[API Gateway]
  Gateway -->|REST proxy| Flights[Flights Service]
  Gateway -->|REST proxy| Booking[Flight Booking Service]
  Gateway -->|REST proxy| Support[Support Service]
  Browser -->|Razorpay Checkout script| Razorpay[Razorpay]
```

Vite proxies `/api`, `/flightsService`, `/bookingService`, and
`/supportService` to the Gateway in development. Production requests use the
deployed Gateway origin.

## Main flows

- Search loads airport and city collections, then requests matching flights.
- Booking sends passenger data and a stable idempotency key, obtains a
  server-created Razorpay order, and submits Checkout verification.
- Customer recovery displays alternatives and submits approve/decline/retry.
- Admin actions are sent through the Gateway and are authorized there.
