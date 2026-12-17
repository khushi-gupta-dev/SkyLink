import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, ArrowRight, CalendarDays, Check, Clock3, Plane, Printer, RotateCcw, Users, XCircle } from 'lucide-react'
import { getRecoveryCases } from '../services/recovery'
import { apiFetch, readApiResponse } from '../services/api'
import './MyBookingsPage.css'

function formatDate(value, withTime = false) {
  if (!value || !Number.isFinite(Date.parse(value))) return 'Schedule unavailable'
  return new Intl.DateTimeFormat(undefined, withTime
    ? { dateStyle: 'medium', timeStyle: 'short' }
    : { dateStyle: 'medium' }).format(new Date(value))
}

async function fetchBookingPage(id, token) {
  let recoveryCases = []
  let recoveryError = ''
  try {
    const rows = await getRecoveryCases(token)
    recoveryCases = Array.isArray(rows) ? rows : []
  } catch (requestError) {
    if ([400, 401, 403].includes(requestError.status)) throw requestError
    recoveryError = 'Recovery updates are temporarily unavailable. Open Recovery to check again.'
  }

  if (id) {
    const detail = await readApiResponse(await apiFetch(`/bookingService/api/v1/bookings/${id}`, {
      headers: { 'x-access-token': token },
    }), 'The booking service could not complete this request.')
    return { recoveryCases, recoveryError, detail }
  }
  const rows = await readApiResponse(await apiFetch('/bookingService/api/v1/bookings', {
    headers: { 'x-access-token': token },
  }), 'The booking service could not complete this request.')
  return { recoveryCases, recoveryError, bookings: Array.isArray(rows) ? rows : [] }
}

function MyBookingsPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [bookings, setBookings] = useState([])
  const [detail, setDetail] = useState(null)
  const [flight, setFlight] = useState(null)
  const [loading, setLoading] = useState(true)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')
  const [recoveryCases, setRecoveryCases] = useState([])
  const [recoveryError, setRecoveryError] = useState('')
  const [now, setNow] = useState(() => Date.now())
  const token = sessionStorage.getItem('authToken') || localStorage.getItem('authToken') || ''

  const request = useCallback(async (path, options = {}) => readApiResponse(await apiFetch(path, {
    ...options,
    headers: { 'x-access-token': token, ...(options.headers || {}) },
  }), 'The booking service could not complete this request.'), [token])

  const load = useCallback(async () => {
    try {
      const result = await fetchBookingPage(id, token)
      setRecoveryCases(result.recoveryCases)
      setRecoveryError(result.recoveryError)
      if (id) {
        setDetail(result.detail)
        setFlight(result.detail.flight || null)
      } else {
        setBookings(result.bookings)
      }
    } catch (requestError) {
      if ([400, 401, 403].includes(requestError.status)) {
        navigate('/login', { replace: true, state: { from: id ? `/my-bookings/${id}` : '/my-bookings' } })
        return
      }
      setError(requestError.message || 'Could not load your bookings.')
    } finally {
      setLoading(false)
    }
  }, [id, navigate, token])

  useEffect(() => {
    if (!token) {
      navigate('/login', { replace: true, state: { from: id ? `/my-bookings/${id}` : '/my-bookings' } })
      return
    }
    let active = true
    fetchBookingPage(id, token)
      .then((result) => {
        if (!active) return
        setRecoveryCases(result.recoveryCases)
        setRecoveryError(result.recoveryError)
        if (id) {
          setDetail(result.detail)
          setFlight(result.detail.flight || null)
        } else {
          setBookings(result.bookings)
        }
        setError('')
      })
      .catch((requestError) => {
        if (!active) return
        if ([400, 401, 403].includes(requestError.status)) {
          navigate('/login', { replace: true, state: { from: id ? `/my-bookings/${id}` : '/my-bookings' } })
          return
        }
        setError(requestError.message || 'Could not load your bookings.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [id, navigate, token])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const cancel = async () => {
    const confirmation = canRetryRefund
      ? 'Retry the cancellation refund? The refund is 85% of the fare; 15% is retained as the cancellation charge.'
      : 'Request cancellation? For a paid booking, 85% of the fare will be refunded and 15% retained as the cancellation charge.'
    if (!detail || !window.confirm(confirmation)) return
    setWorking(true)
    setError('')
    try {
      const updated = await request(`/bookingService/api/v1/bookings/${id}/cancel`, { method: 'POST' })
      setDetail(updated)
    } catch (requestError) {
      try {
        const latestBooking = await request(`/bookingService/api/v1/bookings/${id}`)
        setDetail(latestBooking)
      } catch {
        // Keep the original cancellation error visible if the follow-up refresh also fails.
      }
      setError(requestError.message || 'Could not cancel this booking.')
    } finally {
      setWorking(false)
    }
  }

  const isUpcoming = (booking) => Number.isFinite(Date.parse(booking.flight?.departureTime)) && Date.parse(booking.flight.departureTime) > now
  const groups = [
    { title: 'Upcoming trips', entries: bookings.filter((booking) => booking.status !== 'cancelled' && isUpcoming(booking)) },
    { title: 'Past trips', entries: bookings.filter((booking) => booking.status !== 'cancelled' && Number.isFinite(Date.parse(booking.flight?.departureTime)) && !isUpcoming(booking)) },
    { title: 'Cancelled bookings', entries: bookings.filter((booking) => booking.status === 'cancelled') },
    { title: 'Schedule unavailable', entries: bookings.filter((booking) => booking.status !== 'cancelled' && !Number.isFinite(Date.parse(booking.flight?.departureTime))) },
  ]
  const routeFor = (flightData) => `${flightData?.departureAirport?.code || flightData?.departureAirportId || '—'} → ${flightData?.arrivalAirport?.code || flightData?.arrivalAirportId || '—'}`
  const canCancel = detail && detail.status !== 'cancelled' && flight
    && (detail.status === 'cancellation_requested'
      || (Number.isFinite(Date.parse(flight.departureTime)) && Date.parse(flight.departureTime) > now))
  const canRetryRefund = detail?.refund?.reason === 'cancellation'
    && detail.refund.status === 'failed'
    && ['booked', 'cancellation_requested'].includes(detail.status)
  const refundAmount = detail?.refund?.reason === 'cancellation' && detail.refund.status === 'failed'
    ? Math.round(Number(detail.totalCost) * 100 * 0.85) / 100
    : Number(detail?.refund?.amount || 0) / 100
  const recoveryForBooking = (bookingId) => recoveryCases.find((recoveryCase) => Number(recoveryCase.bookingId) === Number(bookingId))
  const activeRecovery = (recoveryCase) => recoveryCase && ['awaiting_approval', 'failed', 'rebooking'].includes(recoveryCase.status)
  const recoveryMessage = (recoveryCase) => recoveryCase?.status === 'completed'
    ? 'Your disrupted booking has been rebooked.'
    : recoveryCase?.status === 'failed'
      ? 'Recovery needs your attention before it can continue.'
      : 'A disruption affected this booking. Review your alternative flights.'
  const detailRecovery = id ? recoveryForBooking(id) : null
  const completedRecovery = detailRecovery?.status === 'completed'
  const originalFlight = completedRecovery ? detailRecovery.recoveryDetails?.originalFlight : null

  return <main className="my-bookings-page">
    <header className="my-bookings-header"><Link className="my-bookings-brand" to="/"><span><Plane size={17} /></span>Sky<span>Link</span></Link><Link to="/" className="my-bookings-home">Back to home <ArrowRight size={15} /></Link></header>
    <section className="my-bookings-content">
      <Link to={id ? '/my-bookings' : '/'} className="my-bookings-back"><ArrowLeft size={15} /> {id ? 'All bookings' : 'Home'}</Link>
      <p className="my-bookings-kicker">YOUR JOURNEY, ALL IN ONE PLACE</p>
      <div className="my-bookings-title-row"><div><h1>{id ? 'Booking details' : 'My bookings'}</h1><p>{id ? 'Review your itinerary, passengers, and booking status.' : 'Keep track of upcoming plans and past journeys.'}</p></div>{id && detail?.status === 'booked' && <button type="button" className="my-bookings-refresh my-booking-print-button" onClick={() => window.print()}><Printer size={15} /> {completedRecovery ? 'Save updated ticket' : 'Print / save PDF'}</button>}{!id && <button type="button" className="my-bookings-refresh" onClick={() => { setLoading(true); setError(''); load() }} disabled={loading}><RotateCcw size={15} /> Refresh</button>}</div>

      {error && <p className="my-bookings-error" role="alert">{error}</p>}
      {recoveryError && <p className="my-bookings-recovery-error" role="status">{recoveryError} <Link to="/recovery">Open recovery</Link></p>}
      {loading ? <div className="my-bookings-empty">Loading your bookings…</div> : id && detail ? <>
        {detailRecovery && <RecoveryNotice recoveryCase={detailRecovery} activeRecovery={activeRecovery} recoveryMessage={recoveryMessage} />}
        {completedRecovery && <div className="my-booking-updated-itinerary"><Check size={17} /><div><strong>Updated ticket ready</strong><span>Your booking now reflects the replacement flight. Use “Save updated ticket” to print or save the new itinerary as a PDF.</span></div></div>}
        <div className="my-booking-ticket">
          <div className="my-booking-ticket-print-head"><strong>Sky<span>Link</span></strong><span>Electronic flight ticket · Reference #{detail.id}</span></div>
          {originalFlight && <article className="my-booking-card my-booking-original-itinerary">
            <div className="my-booking-card-head"><span className="my-booking-plane"><Plane size={19} /></span><div><strong>Original booking</strong><small>{originalFlight.flightNumber || 'Original flight'} · disrupted itinerary</small></div><span className="my-booking-status status-cancelled">Disrupted</span></div>
            <div className="my-booking-route"><div><small>FROM</small><strong>{originalFlight.departureAirport?.code || originalFlight.departureAirportId || '—'}</strong><span>{originalFlight.departureAirport?.City?.name || 'Departure'}</span></div><span className="my-booking-route-line"><i /></span><div><small>TO</small><strong>{originalFlight.arrivalAirport?.code || originalFlight.arrivalAirportId || '—'}</strong><span>{originalFlight.arrivalAirport?.City?.name || 'Arrival'}</span></div></div>
            <div className="my-booking-meta"><span><CalendarDays size={16} /> Departure <strong>{formatDate(originalFlight.departureTime, true)}</strong></span><span><Clock3 size={16} /> Arrival <strong>{formatDate(originalFlight.arrivalTime, true)}</strong></span></div>
          </article>}
          <div className="my-booking-detail-grid">
          <article className="my-booking-card my-booking-itinerary">
          <div className="my-booking-card-head"><span className="my-booking-plane"><Plane size={19} /></span><div><strong>{completedRecovery ? 'Rebooked ticket' : (flight?.flightNumber || `Booking #${detail.id}`)}</strong><small>{flight?.flightNumber ? `${flight.flightNumber} · booking reference #${detail.id}` : `Booking reference #${detail.id}`}</small></div><span className={`my-booking-status status-${detail.status}`}>{detail.status.replaceAll('_', ' ')}</span></div>
            <div className="my-booking-route"><div><small>FROM</small><strong>{flight?.departureAirport?.code || flight?.departureAirportId || '—'}</strong><span>{flight?.departureAirport?.City?.name || 'Departure'}</span></div><span className="my-booking-route-line"><i /></span><div><small>TO</small><strong>{flight?.arrivalAirport?.code || flight?.arrivalAirportId || '—'}</strong><span>{flight?.arrivalAirport?.City?.name || 'Arrival'}</span></div></div>
            <div className="my-booking-meta"><span><CalendarDays size={16} /> Departure <strong>{formatDate(flight?.departureTime, true)}</strong></span><span><Clock3 size={16} /> Arrival <strong>{formatDate(flight?.arrivalTime, true)}</strong></span><span><Users size={16} /> Travellers <strong>{detail.noOfSeats}</strong></span></div>
          </article>
          <aside className="my-booking-card my-booking-total"><p className="my-bookings-kicker">BOOKING SUMMARY</p><div><span>Status</span><strong className={`my-booking-status status-${detail.status}`}>{detail.status.replaceAll('_', ' ')}</strong></div><div><span>Travellers</span><strong>{detail.noOfSeats}</strong></div><div className="my-booking-total-amount"><span>Total</span><strong>₹{Number(detail.totalCost).toLocaleString('en-IN')}</strong></div>{detail.refund && <div><span>{detail.refund.reason === 'cancellation' ? 'Refund (85%)' : 'Refund'}</span><strong>{detail.refund.status} · ₹{refundAmount.toLocaleString('en-IN')}</strong></div>}{detail.refund?.reason === 'cancellation' && <div><span>Cancellation charge (15%)</span><strong>₹{(Number(detail.totalCost) - refundAmount).toLocaleString('en-IN')}</strong></div>}{detail.status === 'cancellation_requested' && <p className="my-booking-cancellation-note">Cancellation is processing. The refund is sent to the original payment method after Razorpay accepts it. Seats are released after acceptance.</p>}{(canCancel || canRetryRefund) && <button type="button" className="my-booking-cancel" onClick={cancel} disabled={working}>{working ? 'Processing…' : canRetryRefund ? <><RotateCcw size={15} /> Retry refund</> : detail.status === 'cancellation_requested' ? <><RotateCcw size={15} /> Complete cancellation</> : <><XCircle size={15} /> Request cancellation</>}</button>}</aside>
          </div>
          <section className="my-booking-card my-booking-passengers"><p className="my-bookings-kicker">TRAVELLER INFORMATION</p><h2>Passengers</h2>{(detail.passengerDetails || []).map((passenger, index) => <article key={`${index}-${passenger.email}`}><span>{index + 1}</span><div><strong>{passenger.fullName}</strong><small>{passenger.email} · {passenger.phone}</small></div></article>)}{!detail.passengerDetails?.length && <p>Passenger details are not available for this booking.</p>}</section>
        </div>
      </> : !id && bookings.length === 0 ? <div className="my-bookings-empty"><span><Plane size={22} /></span><h2>No bookings yet</h2><p>Your confirmed trips will appear here after you book a flight.</p><Link to="/#flight-search" className="my-booking-primary">Find a flight <ArrowRight size={15} /></Link></div> : !id && groups.map((group) => <section className="my-booking-group" key={group.title}><div className="my-booking-group-head"><h2>{group.title}</h2><span>{group.entries.length}</span></div>{group.entries.length ? <div className="my-booking-list">{group.entries.map((booking) => { const recoveryCase = recoveryForBooking(booking.id); return <article className="my-booking-card my-booking-list-item" key={booking.id}><span className="my-booking-plane"><Plane size={18} /></span><div className="my-booking-list-main"><div><strong>{routeFor(booking.flight)}</strong><span className={`my-booking-status status-${booking.status}`}>{booking.status.replaceAll('_', ' ')}</span></div><small>{booking.flight?.flightNumber || `Booking #${booking.id}`} · {formatDate(booking.flight?.departureTime, true)}</small>{recoveryCase && <span className={`my-booking-recovery-label ${activeRecovery(recoveryCase) ? 'is-active' : 'is-complete'}`}><AlertTriangle size={12} /> {recoveryMessage(recoveryCase)}</span>}</div><div className="my-booking-list-price"><strong>₹{Number(booking.totalCost).toLocaleString('en-IN')}</strong><small>{booking.noOfSeats} {booking.noOfSeats === 1 ? 'traveller' : 'travellers'}</small></div>{recoveryCase && activeRecovery(recoveryCase) ? <Link to="/recovery" className="my-booking-recovery-link">Review <ArrowRight size={15} /></Link> : <Link to={`/my-bookings/${booking.id}`} aria-label={`View booking ${booking.id}`}><ArrowRight size={17} /></Link>}</article> })}</div> : <p className="my-booking-group-empty">No {group.title.toLowerCase()} to show.</p>}</section>)}
    </section>
  </main>
}

function RecoveryNotice({ recoveryCase, activeRecovery, recoveryMessage }) {
  return <div className={`my-booking-recovery-notice ${activeRecovery(recoveryCase) ? 'is-active' : 'is-complete'}`} role="status">
    <AlertTriangle size={18} />
    <div><strong>{recoveryMessage(recoveryCase)}</strong><span>Recovery case #{recoveryCase.id} · status: {recoveryCase.status.replaceAll('_', ' ')}</span></div>
    {activeRecovery(recoveryCase) && <Link to="/recovery">Review alternatives <ArrowRight size={14} /></Link>}
  </div>
}

export default MyBookingsPage
