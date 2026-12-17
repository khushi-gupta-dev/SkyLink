import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, BadgeCheck, CalendarDays, CheckCircle2, Clock3, CreditCard, Plane, Users } from 'lucide-react'
import { getCurrentUser } from '../services/auth'
import { apiFetch, readApiResponse } from '../services/api'
import './BookingPage.css'

let razorpayScriptPromise

function loadRazorpayCheckout() {
  if (window.Razorpay) return Promise.resolve(true)
  if (!razorpayScriptPromise) {
    razorpayScriptPromise = new Promise((resolve) => {
      const script = document.createElement('script')
      script.src = 'https://checkout.razorpay.com/v1/checkout.js'
      script.onload = () => resolve(true)
      script.onerror = () => {
        razorpayScriptPromise = null
        resolve(false)
      }
      document.body.appendChild(script)
    })
  }
  return razorpayScriptPromise
}

function authToken() {
  return sessionStorage.getItem('authToken') || localStorage.getItem('authToken') || ''
}

function bookingRequestKey(fingerprint) {
  const storageKey = `booking-create:${fingerprint.flightId}`
  const signature = JSON.stringify(fingerprint)
  try {
    const previous = JSON.parse(sessionStorage.getItem(storageKey) || 'null')
    if (previous?.signature === signature && previous.key) return { key: previous.key, storageKey }
    const key = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`
    sessionStorage.setItem(storageKey, JSON.stringify({ signature, key }))
    return { key, storageKey }
  } catch {
    return { key: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`, storageKey: null }
  }
}

function BookingPage() {
  const { flightId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const initialTravellerCount = Math.min(6, Math.max(1, Number(location.state?.bookingIntent?.travellers ?? searchParams.get('travellers') ?? 1) || 1))
  const [initialIntent] = useState(() => ({
    flightId: Number(flightId),
    bookingId: searchParams.get('bookingId'),
    date: location.state?.bookingIntent?.date ?? searchParams.get('date') ?? '',
    travellers: initialTravellerCount,
    flight: location.state?.bookingIntent?.flight || null,
  }))
  const existingBookingId = initialIntent.bookingId
  const [travellers, setTravellers] = useState(initialIntent.travellers)
  const [flight, setFlight] = useState(initialIntent.flight)
  const [user, setUser] = useState(null)
  const [booking, setBooking] = useState(null)
  const [passengerDetails, setPassengerDetails] = useState(() => Array.from({ length: initialIntent.travellers }, () => ({ fullName: '', email: '', phone: '' })))
  const [step, setStep] = useState('details')
  const [confirmed, setConfirmed] = useState(false)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const date = initialIntent.date

  useEffect(() => {
    let active = true
    const token = authToken()
    if (!token) {
      navigate('/login', { replace: true, state: { bookingIntent: initialIntent } })
      return () => { active = false }
    }
    let profileLoaded = false
    async function loadBooking() {
      try {
        const profile = await getCurrentUser(token)
        profileLoaded = true
        if (!active) return
        setUser(profile)

        let selectedFlight = initialIntent.flight
        if (existingBookingId) {
          const existingBooking = await readApiResponse(await apiFetch(`/bookingService/api/v1/bookings/${existingBookingId}`, {
            headers: { 'x-access-token': token },
          }), 'The booking service could not complete this request.')
          if (!active) return
          setBooking(existingBooking)
          const savedPassengers = Array.isArray(existingBooking.passengerDetails) ? existingBooking.passengerDetails : []
          const savedTravellerCount = Math.max(1, Number(existingBooking.noOfSeats) || savedPassengers.length || 1)
          setTravellers(savedTravellerCount)
          setPassengerDetails(savedPassengers.length ? savedPassengers : Array.from({ length: savedTravellerCount }, () => ({ fullName: '', email: '', phone: '' })))
          if (existingBooking.status === 'booked') {
            setConfirmed(true)
            setStep('confirmation')
          } else if (existingBooking.status === 'initiated' || existingBooking.status === 'pending') {
            setStep('payment')
          } else {
            setBooking(null)
            setError('This booking is no longer active. Review the flight and start a new booking.')
          }
          selectedFlight = existingBooking.flight || selectedFlight
        }
        if (!selectedFlight) {
          selectedFlight = await readApiResponse(await apiFetch(`/flightsService/api/v1/flights/${initialIntent.flightId}`), 'The booking service could not complete this request.')
        }
        if (active) setFlight(selectedFlight)
      } catch (requestError) {
        if (!active) return
        if (!profileLoaded && [400, 401, 403].includes(requestError.status)) {
          navigate('/login', { replace: true, state: { bookingIntent: initialIntent } })
        } else {
          setError(requestError.message || 'Could not load your account or this flight. Please try again.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadBooking()

    return () => { active = false }
  }, [existingBookingId, initialIntent, navigate])

  const continueToPayment = async () => {
    if (booking) {
      setStep('payment')
      return
    }
    setError('')
    setSubmitting(true)
    try {
      const requestFingerprint = { flightId: Number(flightId), userId: user.id, noOfSeats: travellers, passengerDetails }
      const requestKey = bookingRequestKey(requestFingerprint)
      const currentBooking = await readApiResponse(await apiFetch('/bookingService/api/v1/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-idempotency-key': requestKey.key, 'x-access-token': authToken() },
        body: JSON.stringify({ flightId: Number(flightId), userId: user.id, noOfSeats: travellers, passengerDetails }),
      }), 'The booking service could not complete this request.')
      if (requestKey.storageKey) sessionStorage.removeItem(requestKey.storageKey)
      setBooking(currentBooking)
      setStep('payment')
      const nextParams = new URLSearchParams(location.search)
      nextParams.set('bookingId', String(currentBooking.id))
      navigate(`${location.pathname}?${nextParams.toString()}`, { replace: true, state: location.state })
    } catch (requestError) {
      setError(requestError.message || 'Could not reserve this flight. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const startRazorpayPayment = async () => {
    setError('')
    setSubmitting(true)
    try {
      const checkoutAvailable = await loadRazorpayCheckout()
      if (!checkoutAvailable) throw new Error('Could not load Razorpay Checkout. Check your connection and try again.')

      const order = await readApiResponse(await apiFetch('/bookingService/api/v1/bookings/payments/order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-idempotency-key': globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`,
          'x-access-token': authToken(),
        },
        body: JSON.stringify({ bookingId: booking.id }),
      }), 'The booking service could not complete this request.')

      const checkout = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: 'SkyLink',
        description: `Flight booking #${booking.id}`,
        order_id: order.razorpayOrderId,
        prefill: {
          name: passengerDetails[0]?.fullName || '',
          email: passengerDetails[0]?.email || '',
          contact: passengerDetails[0]?.phone || '',
        },
        theme: { color: '#c63755' },
        modal: { ondismiss: () => setSubmitting(false) },
        handler: async (payment) => {
          try {
            const result = await readApiResponse(await apiFetch(`/bookingService/api/v1/bookings/${booking.id}/payments/verify`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'x-access-token': authToken() },
              body: JSON.stringify(payment),
            }), 'The booking service could not complete this request.')
            if (result.status !== 'captured') {
              throw new Error(result.status === 'late_capture'
                ? 'Payment was received after the booking hold expired. Please contact support for refund reconciliation.'
                : 'Payment has not been captured yet. Please check your booking status before retrying.')
            }
            setConfirmed(true)
            setStep('confirmation')
          } catch (requestError) {
            setError(requestError.message || 'Could not verify the payment. Check your booking before trying again.')
          } finally {
            setSubmitting(false)
          }
        },
      })
      checkout.on('payment.failed', (event) => {
        setError(event.error?.description || 'Payment failed. You can try again.')
        setSubmitting(false)
      })
      checkout.open()
    } catch (requestError) {
      setError(requestError.message || 'Could not start payment. Please try again.')
      setSubmitting(false)
    }
  }

  const changeTravellerCount = (event) => {
    const nextCount = Number(event.target.value)
    setTravellers(nextCount)
    setPassengerDetails((current) => Array.from({ length: nextCount }, (_, index) => current[index] || ({ fullName: '', email: '', phone: '' })))
  }

  const formatTime = (value) => value ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : 'Time unavailable'
  const route = `${flight?.departureAirport?.code || flight?.departureAirportId || '—'} → ${flight?.arrivalAirport?.code || flight?.arrivalAirportId || '—'}`

  return <main className="booking-page">
    <header className="booking-header"><Link to="/" className="booking-brand"><span className="booking-brand-icon"><Plane size={18} /></span>Sky<span>Link</span></Link><span>FLIGHT BOOKING</span></header>
    <section className="booking-content">
      <Link to="/#flight-search" className="booking-back"><ArrowLeft size={15} /> Back to search</Link>
      <p className="booking-kicker">YOUR JOURNEY, ONE STEP CLOSER</p>
      <h1>{confirmed ? 'Booking confirmed' : step === 'payment' ? 'Complete your payment' : 'Review your flight'}</h1>
      <p className="booking-subtitle">{confirmed ? 'Your booking has been confirmed.' : step === 'payment' ? 'Pay securely with Razorpay to confirm your booking.' : 'Check your trip and passenger details before continuing.'}</p>
      <ol className="booking-steps" aria-label="Booking progress">
        <li className={step === 'details' ? 'active' : 'complete'}><span>{step === 'details' ? '1' : <CheckCircle2 size={15} />}</span>Passenger details</li>
        <li className={step === 'payment' ? 'active' : step === 'confirmation' ? 'complete' : ''}><span>{step === 'confirmation' ? <CheckCircle2 size={15} /> : '2'}</span>Payment</li>
        <li className={step === 'confirmation' ? 'active' : ''}><span>3</span>Confirmation</li>
      </ol>

      {loading ? <div className="booking-panel booking-loading">Loading your flight details…</div> : error && !flight ? <div className="booking-panel"><p className="booking-error" role="alert">{error}</p><Link to="/#flight-search" className="booking-action secondary">Return to flight search</Link></div> : flight && <div className="booking-layout">
        <div className="booking-main-column">
        <article className="booking-panel booking-flight-card">
          <div className="booking-flight-head"><span className="booking-plane"><Plane size={19} /></span><div><strong>{flight.flightNumber || 'SkyLink flight'}</strong><small>{flight.airplaneDetail?.modelNumber || 'Flight details'}</small></div><span className="booking-route">{route}</span></div>
          <div className="booking-times"><div><small>DEPARTURE</small><strong>{formatTime(flight.departureTime)}</strong></div><span className="booking-flight-line"><i /></span><div><small>ARRIVAL</small><strong>{formatTime(flight.arrivalTime)}</strong></div></div>
          <div className="booking-meta"><span><CalendarDays size={16} /> Search date: <strong>{date || 'Any available date'}</strong></span><span><Users size={16} /> Travellers: <strong>{travellers}</strong></span></div>
        </article>
        {confirmed ? <section className="booking-panel booking-passengers booking-confirmation-passengers">
          <div className="booking-passengers-heading"><div><p className="booking-summary-label">TRAVELLER INFORMATION</p><h2>Passengers</h2></div><span>{travellers} {travellers === 1 ? 'passenger' : 'passengers'}</span></div>
          <div className="booking-passenger-list">{passengerDetails.map((passenger, index) => <article className="booking-passenger-confirmed" key={index}><span className="booking-passenger-number">{index + 1}</span><div><strong>{passenger.fullName}</strong><span>{passenger.email} · {passenger.phone}</span></div></article>)}</div>
        </section> : <form className="booking-panel booking-passengers" id="passenger-form" onSubmit={(event) => { event.preventDefault(); continueToPayment() }}>
          <div className="booking-passengers-heading"><div><p className="booking-summary-label">TRAVELLER INFORMATION</p><h2>Passenger details</h2></div><label className="booking-count-control" htmlFor="booking-traveller-count"><span>Travellers</span><select id="booking-traveller-count" value={travellers} onChange={changeTravellerCount} disabled={Boolean(booking) || submitting}>{[1, 2, 3, 4, 5, 6].map((count) => <option key={count} value={count}>{count}</option>)}</select></label></div>
          <div className="booking-passenger-list">
            {passengerDetails.map((passenger, index) => <fieldset className="booking-passenger" key={index} disabled={Boolean(booking) || submitting}>
              <legend>Passenger {index + 1}</legend>
              <label>Full name<input required maxLength={120} autoComplete={index === 0 ? 'name' : 'off'} value={passenger.fullName} onChange={(event) => setPassengerDetails((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, fullName: event.target.value } : item))} placeholder="As shown on travel ID" /></label>
              <label>Email address<input required type="email" maxLength={254} autoComplete={index === 0 ? 'email' : 'off'} value={passenger.email} onChange={(event) => setPassengerDetails((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, email: event.target.value } : item))} placeholder="name@example.com" /></label>
              <label>Phone number<input required type="tel" maxLength={20} pattern="[+0-9][0-9 ()-]{6,19}" autoComplete={index === 0 ? 'tel' : 'off'} value={passenger.phone} onChange={(event) => setPassengerDetails((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, phone: event.target.value } : item))} placeholder="+1 555 123 4567" /></label>
            </fieldset>)}
          </div>
        </form>}
        </div>

        <aside className="booking-panel booking-summary">
          {confirmed ? <div className="booking-confirmed"><CheckCircle2 size={38} /><h2>Booking confirmed</h2><p>Reference <strong>#{booking?.id}</strong></p><span className="booking-status"><BadgeCheck size={14} /> BOOKED</span><div className="booking-confirmed-total"><span>Paid</span><strong>₹{Number(booking?.totalCost).toLocaleString('en-IN')}</strong></div></div> : step === 'payment' ? <>
            <p className="booking-summary-label">SECURE PAYMENT</p>
            <div className="booking-demo-banner"><CreditCard size={18} /><div><strong>Razorpay Checkout</strong><span>Payment is verified by the booking service</span></div></div>
            <div className="booking-total-row"><span>{travellers} {travellers === 1 ? 'traveller' : 'travellers'}</span><span>₹{Number(booking?.totalCost).toLocaleString('en-IN')}</span></div>
            <div className="booking-total-row booking-total"><strong>Total due</strong><strong>₹{Number(booking?.totalCost).toLocaleString('en-IN')}</strong></div>
            <p className="booking-payment-note"><Clock3 size={14} /> Your final amount is calculated by the booking service.</p>
            {error && <p className="booking-error" role="alert">{error}</p>}
            <button className="booking-action" type="button" onClick={startRazorpayPayment} disabled={submitting}>{submitting ? 'Opening secure checkout…' : 'Pay securely with Razorpay'}</button>
            <button className="booking-back-step" type="button" onClick={() => { setError(''); setStep('details') }} disabled={submitting}>Back to passenger details</button>
          </> : <>
            <p className="booking-summary-label">FARE ESTIMATE</p>
            <div className="booking-total-row"><span>{travellers} {travellers === 1 ? 'traveller' : 'travellers'}</span><span>₹{(Number(flight.price) * travellers).toLocaleString('en-IN')}</span></div>
            <div className="booking-total-row booking-total"><strong>Estimated total</strong><strong>₹{(Number(flight.price) * travellers).toLocaleString('en-IN')}</strong></div>
            <p className="booking-payment-note"><Clock3 size={14} /> Final total is calculated by the booking service.</p>
            {error && <p className="booking-error" role="alert">{error}</p>}
            <button className="booking-action" type="submit" form="passenger-form" disabled={submitting || loading || !user}>{submitting ? 'Creating booking…' : 'Continue to payment'}</button>
          </>}
          {confirmed && <><Link to={`/my-bookings/${booking?.id}`} className="booking-action">View ticket &amp; save as PDF</Link><Link to="/my-bookings" className="booking-back-step">My bookings</Link><Link to="/" className="booking-back-step">Return home</Link></>}
        </aside>
      </div>}
    </section>
  </main>
}

export default BookingPage
