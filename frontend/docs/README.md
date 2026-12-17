# Frontend guide

The React/Vite application provides SkyLink's customer and admin experiences for flight search, accounts, bookings, payment, support, and disruption recovery.

## Routes

`/`, `/flight-search`, `/assistant`, `/login`, `/signup`,
`/booking/:flightId`, `/my-bookings`, `/my-bookings/:id`, `/recovery`,
`/profile`, and `/admin`. The route table is in `src/App.jsx`.

## Run locally

```powershell
npm ci
Copy-Item .env.example .env
npm run dev
npm run lint
npm run build
```

Vite proxies `/api`, `/flightsService`, `/bookingService`, and
`/supportService` to the Gateway during local development.

## Configuration and behavior

- `VITE_API_PROXY_TARGET` selects the development Gateway origin and defaults
  to `http://localhost:5000`.
- `VITE_API_BASE_URL` optionally selects a deployed Gateway origin; leave it
  empty for same-origin requests.
- The JWT is stored in `sessionStorage` by default, or `localStorage` when a
  user chooses to remain signed in. Requests send `x-access-token`.
- Booking uses a server-created Razorpay order and submits checkout
  verification to Booking Service.
- Recovery pages display alternatives, disruption context, deadlines, and
  workflow status. Admin pages provide booking, inventory, and disruption
  summaries.
- Responsive layouts and reduced-motion preferences are supported.

Keep `VITE_*` values public; browser configuration is included in the client
bundle. See [API dependencies](API.md) and [frontend architecture](ARCHITECTURE.md).
