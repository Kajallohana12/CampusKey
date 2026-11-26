import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { FEATURES } from '../features'

function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function initials(name) {
  return (name ?? '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
}

function statusClass(status) {
  return `badge badge-${String(status).toLowerCase()}`
}

const statusCopy = {
  NotRequested: {
    title: 'Get your digital CampusKey ID',
    body: 'Apply once. Your department reviews the request, then your card, rotating QR and campus identity are available on web and mobile.',
  },
  Pending: {
    title: 'Your application is with your department',
    body: 'You will be able to open the card as soon as a Department Admin approves the request.',
  },
  Rejected: {
    title: 'Your application needs attention',
    body: 'Check the reviewer’s reason below, then submit a new request when the issue is resolved.',
  },
  Revoked: {
    title: 'This card has been revoked',
    body: 'The old card and QR are no longer valid. Contact your department, then apply for a replacement card.',
  },
  Expired: {
    title: 'This card has expired',
    body: 'Apply for a replacement to restore your digital ID and rotating QR.',
  },
}

export default function MyCardPage() {
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [qr, setQr] = useState(null)
  const [qrError, setQrError] = useState('')
  const [seconds, setSeconds] = useState(0)
  const [refreshKey, setRefreshKey] = useState(0)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setData(await api.myCard())
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const activeCard = data?.card?.status === 'Active' ? data.card : null
  const activeCardId = activeCard?.id

  useEffect(() => {
    if (!activeCardId) {
      setQr(null)
      setSeconds(0)
      return undefined
    }

    let cancelled = false

    async function refreshQr() {
      try {
        const next = await api.myCardQr()
        if (cancelled) return
        setQr(next)
        setQrError('')
        setSeconds(
          Math.max(0, Math.round((new Date(next.expiresAtUtc).getTime() - Date.now()) / 1000)),
        )
      } catch (err) {
        if (!cancelled) setQrError(err.message)
      }
    }

    refreshQr()
    const rotate = setInterval(refreshQr, 50000)
    const tick = setInterval(() => setSeconds((value) => (value > 0 ? value - 1 : 0)), 1000)

    return () => {
      cancelled = true
      clearInterval(rotate)
      clearInterval(tick)
    }
  }, [activeCardId, refreshKey])

  async function requestCard() {
    setBusy(true)
    setError('')
    try {
      await api.requestCard()
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return (
      <div className="page">
        <p className="muted">Loading your digital card…</p>
      </div>
    )
  }

  const status = data?.status ?? 'NotRequested'
  const rejected = status === 'Rejected'
  const pending = status === 'Pending'
  const copy = statusCopy[status] ?? statusCopy.NotRequested
  const canRequest = data?.canRequest ?? status === 'NotRequested'

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">Student identity</p>
          <h1>My digital card</h1>
          <p className="muted">
            Your CampusKey ID and its signed QR are available here and in the mobile app. The QR
            rotates every 60 seconds, so screenshots stop working quickly.
          </p>
        </div>
        <div className="header-actions">
          <span className={statusClass(status)}>{status === 'NotRequested' ? 'Not requested' : status}</span>
          <button type="button" className="btn btn-ghost" onClick={load}>
            Refresh
          </button>
        </div>
      </header>

      {error && <p className="form-error">{error}</p>}

      {activeCard ? (
        <>
          <section className="digital-card" aria-label="CampusKey digital student card">
            <div className="liveness-ribbon" aria-hidden="true" />
            <div className="digital-card-head">
              <div className="digital-brand">
                <span className="digital-brand-mark">CK</span>
                <span>
                  <strong>CampusKey</strong>
                  <small>University</small>
                </span>
              </div>
              <span className="card-live">
                <i aria-hidden="true" /> Live card
              </span>
            </div>

            <div className="digital-card-main">
              <div className="card-photo" aria-hidden="true">
                {initials(data.studentName ?? user.fullName ?? user.username)}
              </div>

              <div className="card-identity">
                <p className="card-overline">Student</p>
                <h2>{data.studentName ?? user.fullName ?? user.username}</h2>
                <p className="card-reg">{data.regNo ?? user.username}</p>
                <p className="card-department">{data.departmentName ?? 'Department not assigned'}</p>
              </div>

              <div className="card-qr-block">
                {qr?.imageDataUrl ? (
                  <img className="card-qr" src={qr.imageDataUrl} alt="Rotating CampusKey card QR" />
                ) : (
                  <div className="card-qr card-qr-loading">
                    <span>{qrError ? 'QR unavailable' : 'Preparing QR…'}</span>
                  </div>
                )}
                <span className="card-qr-caption">
                  {qr ? `Refreshes in ${seconds}s` : 'Signed and time-limited'}
                </span>
              </div>
            </div>

            <div className="digital-card-foot">
              <div>
                <span>Card number</span>
                <strong className="mono">{activeCard.cardNumber}</strong>
              </div>
              <div>
                <span>Valid through</span>
                <strong>{formatDate(activeCard.expiresAtUtc)}</strong>
              </div>
              <div className="card-foot-note">Rotating signed QR · CampusKey ID</div>
            </div>
          </section>

          <section className="card qr-help">
            <div>
              <h2>How the rotating QR works</h2>
              <p className="muted">
                Each code is signed for this card only and expires after 60 seconds. Security guards
                and campus staff verify it against CampusKey before trusting the identity.
              </p>
            </div>
            <div className="qr-help-actions">
              {qrError && <p className="form-error">{qrError}</p>}
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setRefreshKey((value) => value + 1)}
              >
                Refresh QR now
              </button>
            </div>
          </section>

          {FEATURES.faceVerification && (
            <section className="card qr-help">
              <div>
                <h2>Face identity</h2>
                <p className="muted">
                  Enrol a live face capture and use it to confirm that the person opening this card
                  is really you. Photos and screens are rejected by the liveness model.
                </p>
              </div>
              <div className="qr-help-actions">
                <Link className="btn btn-primary" to="/face">
                  Manage face profile
                </Link>
              </div>
            </section>
          )}
        </>
      ) : (
        <section className="card card-application">
          <div className="application-icon" aria-hidden="true">
            {pending ? '◷' : rejected ? '!' : 'CK'}
          </div>
          <div className="application-body">
            <div className="application-heading">
              <div>
                <p className="eyebrow">Card application</p>
                <h2>{copy.title}</h2>
              </div>
              <span className={statusClass(status)}>{status === 'NotRequested' ? 'Not requested' : status}</span>
            </div>
            <p className="muted">{copy.body}</p>

            {rejected && data?.latestRequest?.rejectionReason && (
              <div className="rejection-box">
                <strong>Reviewer feedback</strong>
                <p>{data.latestRequest.rejectionReason}</p>
              </div>
            )}

            {pending && data?.latestRequest && (
              <dl className="detail-list compact-details">
                <div>
                  <dt>Requested</dt>
                  <dd>{new Date(data.latestRequest.requestedAtUtc).toLocaleString()}</dd>
                </div>
                <div>
                  <dt>Department</dt>
                  <dd>{data.latestRequest.departmentName ?? '—'}</dd>
                </div>
              </dl>
            )}

            {canRequest && (
              <button type="button" className="btn btn-primary" onClick={requestCard} disabled={busy}>
                {busy
                  ? 'Submitting…'
                  : rejected || status === 'Revoked' || status === 'Expired'
                    ? 'Apply for a new card'
                    : 'Apply for my digital card'}
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
