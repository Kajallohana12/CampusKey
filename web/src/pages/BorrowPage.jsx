import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import Modal from '../components/Modal'
import QrScanner from '../components/QrScanner'

const tabs = [
  { id: 'open', label: 'Open requests' },
  { id: 'mine', label: 'My requests' },
  { id: 'offers', label: 'My offers' },
  { id: 'handovers', label: 'Handovers' },
]

const emptyPost = { title: '', description: '', category: '' }

function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function statusClass(status) {
  return `badge badge-${String(status).toLowerCase()}`
}

function defaultDueInput() {
  const date = new Date()
  date.setDate(date.getDate() + 7)
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
  return local.toISOString().slice(0, 16)
}

export default function BorrowPage() {
  const { user } = useAuth()
  const [tab, setTab] = useState('open')
  const [openPosts, setOpenPosts] = useState([])
  const [myPosts, setMyPosts] = useState([])
  const [myOffers, setMyOffers] = useState([])
  const [handovers, setHandovers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [form, setForm] = useState(emptyPost)
  const [creating, setCreating] = useState(false)
  const [busy, setBusy] = useState('')
  const [offerTarget, setOfferTarget] = useState(null)
  const [offerMessage, setOfferMessage] = useState('')
  const [acceptTarget, setAcceptTarget] = useState(null)
  const [handoverTarget, setHandoverTarget] = useState(null)
  const [handoverDue, setHandoverDue] = useState(defaultDueInput)
  const [handoverNotes, setHandoverNotes] = useState('')
  const [scannedToken, setScannedToken] = useState('')
  const [manualToken, setManualToken] = useState('')
  const [handoverError, setHandoverError] = useState('')
  const initialLoad = useRef(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [open, mine, offers, loans] = await Promise.all([
        api.listBorrowPosts(),
        api.listMyBorrowPosts(),
        api.listMyBorrowOffers(),
        api.listBorrowHandovers(),
      ])
      setOpenPosts(Array.isArray(open) ? open : [])
      setMyPosts(Array.isArray(mine) ? mine : [])
      setMyOffers(Array.isArray(offers) ? offers : [])
      setHandovers(Array.isArray(loans) ? loans : [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    // React StrictMode mounts effects twice in development. Without this guard
    // the page fires eight parallel calls through Chrome's six-connection limit
    // and the initial load can stall behind the queued CORS preflights.
    if (initialLoad.current) return
    initialLoad.current = true
    load()
  }, [load])

  const acceptedOfferCount = useMemo(
    () => myOffers.filter((offer) => offer.offerStatus === 'Accepted' && !offer.hasHandover).length,
    [myOffers],
  )

  function updateForm(field) {
    return (event) => setForm((current) => ({ ...current, [field]: event.target.value }))
  }

  async function createPost(event) {
    event.preventDefault()
    setCreating(true)
    setError('')
    try {
      await api.createBorrowPost({
        title: form.title,
        description: form.description || null,
        category: form.category || null,
      })
      setForm(emptyPost)
      setNotice('Your borrow request is live. Other students can now offer the item.')
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setCreating(false)
    }
  }

  async function sendOffer(event) {
    event.preventDefault()
    if (!offerTarget) return
    setBusy(offerTarget.id)
    setError('')
    try {
      await api.createBorrowOffer(offerTarget.id, offerMessage.trim())
      setNotice('Your offer was sent. The student who posted the request can accept it.')
      setOfferTarget(null)
      setOfferMessage('')
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  async function acceptOffer() {
    if (!acceptTarget) return
    setBusy(acceptTarget.offer.id)
    setError('')
    try {
      await api.acceptBorrowOffer(acceptTarget.offer.id)
      setNotice(
        'Offer accepted. The lender must scan your card QR at handover to complete the exchange.',
      )
      setAcceptTarget(null)
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  async function declineOffer(offer) {
    setBusy(offer.id)
    setError('')
    try {
      await api.declineBorrowOffer(offer.id)
      setNotice('Offer declined.')
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  function openHandover(offer) {
    setHandoverTarget(offer)
    setHandoverDue(defaultDueInput())
    setHandoverNotes('')
    setScannedToken('')
    setManualToken('')
    setHandoverError('')
  }

  async function submitHandover(event) {
    event.preventDefault()
    if (!handoverTarget) return
    const token = scannedToken || manualToken.trim()
    if (!token) {
      setHandoverError('Scan the borrower’s card QR, or paste a current token.')
      return
    }

    setBusy(handoverTarget.id)
    setHandoverError('')
    try {
      await api.createBorrowHandover({
        offerId: handoverTarget.id,
        qrToken: token,
        dueAtUtc: new Date(handoverDue).toISOString(),
        notes: handoverNotes || null,
      })
      setHandoverTarget(null)
      setNotice('Handover recorded. Both students can see the active loan under Handovers.')
      await load()
      setTab('handovers')
    } catch (err) {
      setHandoverError(err.message)
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">Campus exchange</p>
          <h1>Borrow &amp; lend</h1>
          <p className="muted">
            Request an item, offer something you own, and record the handover only after scanning
            the borrower&apos;s rotating CampusKey QR. Returns and condition photos arrive in FYP-II.
          </p>
        </div>
        <button type="button" className="btn btn-ghost" onClick={load} disabled={loading}>
          Refresh
        </button>
      </header>

      <div className="tabs" role="tablist">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={tab === item.id ? 'tab active' : 'tab'}
            onClick={() => {
              setTab(item.id)
              setNotice('')
            }}
          >
            {item.label}
            {item.id === 'offers' && acceptedOfferCount > 0 && (
              <span className="tab-count">{acceptedOfferCount}</span>
            )}
          </button>
        ))}
      </div>

      {error && <p className="form-error">{error}</p>}
      {notice && <p className="notice">{notice}</p>}

      {loading ? (
        <p className="muted">Loading borrowing activity…</p>
      ) : tab === 'open' ? (
        <section className="borrow-list">
          {openPosts.length === 0 ? (
            <div className="card empty-state">
              <h2>No open requests right now</h2>
              <p className="muted">When another student needs an item, their request appears here.</p>
            </div>
          ) : (
            openPosts.map((post) => (
              <article className="card borrow-item" key={post.id}>
                <div className="borrow-item-head">
                  <div>
                    <span className={statusClass(post.status)}>{post.status}</span>
                    <h3>{post.title}</h3>
                  </div>
                  <span className="muted small">{formatDate(post.createdAtUtc)}</span>
                </div>
                {post.description && <p className="borrow-description">{post.description}</p>}
                <div className="borrow-meta">
                  <span>
                    <strong>{post.ownerName}</strong>
                    <span className="muted small"> · {post.ownerRegNo ?? 'student'}</span>
                  </span>
                  <span className="muted small">{post.ownerDepartment ?? '—'}</span>
                  <span className="muted small">
                    {post.offerCount} {post.offerCount === 1 ? 'offer' : 'offers'}
                  </span>
                  {post.category && <span className="badge">{post.category}</span>}
                </div>
                <div className="borrow-actions">
                  {post.ownerUserId === user.id ? (
                    <span className="muted small">This is your request</span>
                  ) : post.myOffer ? (
                    <span className={statusClass(post.myOffer.status)}>
                      Your offer: {post.myOffer.status}
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-small btn-primary"
                      onClick={() => {
                        setOfferTarget(post)
                        setOfferMessage('')
                      }}
                    >
                      Offer to lend
                    </button>
                  )}
                </div>
              </article>
            ))
          )}
        </section>
      ) : tab === 'mine' ? (
        <div className="borrow-split">
          <section className="card form-card">
            <header>
              <h2>New borrow request</h2>
              <p className="muted">
                Describe what you need. Other students can offer the item; you choose one offer and
                meet the lender for a QR-verified handover.
              </p>
            </header>
            <form className="form-grid" onSubmit={createPost}>
              <label className="field span-2">
                <span>What do you need?</span>
                <input
                  value={form.title}
                  onChange={updateForm('title')}
                  minLength={3}
                  maxLength={160}
                  placeholder="e.g. Scientific calculator for one week"
                  required
                />
              </label>
              <label className="field">
                <span>Category</span>
                <input
                  value={form.category}
                  onChange={updateForm('category')}
                  maxLength={64}
                  placeholder="Electronics, books, lab kit…"
                />
              </label>
              <label className="field span-2">
                <span>Details</span>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={updateForm('description')}
                  maxLength={2000}
                  placeholder="Condition expectations, duration, campus pickup point…"
                />
              </label>
              <div className="span-2 form-actions">
                <button type="submit" className="btn btn-primary" disabled={creating}>
                  {creating ? 'Posting…' : 'Post request'}
                </button>
              </div>
            </form>
          </section>

          <section className="borrow-list">
            {myPosts.length === 0 ? (
              <div className="card empty-state">
                <h2>You have no borrow requests</h2>
                <p className="muted">Use the form above to ask the campus for an item.</p>
              </div>
            ) : (
              myPosts.map((post) => {
                const pendingOffers = (post.offers ?? []).filter(
                  (offer) => offer.status === 'Pending',
                )
                return (
                  <article className="card borrow-item" key={post.id}>
                    <div className="borrow-item-head">
                      <div>
                        <span className={statusClass(post.status)}>{post.status}</span>
                        <h3>{post.title}</h3>
                      </div>
                      <span className="muted small">{formatDate(post.createdAtUtc)}</span>
                    </div>
                    {post.description && <p className="borrow-description">{post.description}</p>}
                    {post.category && <span className="badge">{post.category}</span>}

                    <div className="offer-list">
                      <h4>
                        Offers <span className="muted">({post.offerCount})</span>
                      </h4>
                      {(post.offers ?? []).length === 0 ? (
                        <p className="muted small">No offers yet.</p>
                      ) : (
                        post.offers.map((offer) => (
                          <div className="offer-row" key={offer.id}>
                            <div className="offer-person">
                              <strong>{offer.lenderName}</strong>
                              <span className="muted small">
                                {offer.lenderRegNo ?? 'student'} · {formatDate(offer.createdAtUtc)}
                              </span>
                              {offer.message && <p>{offer.message}</p>}
                            </div>
                            <div className="offer-actions">
                              <span className={statusClass(offer.status)}>{offer.status}</span>
                              {post.status === 'Open' && offer.status === 'Pending' && (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn-small btn-primary"
                                    disabled={busy === offer.id}
                                    onClick={() => setAcceptTarget({ post, offer })}
                                  >
                                    Accept
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-small btn-danger-ghost"
                                    disabled={busy === offer.id}
                                    onClick={() => declineOffer(offer)}
                                  >
                                    Decline
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {post.status === 'Claimed' && (
                      <p className="borrow-hint">
                        Offer accepted. The lender scans your card QR at handover — open{' '}
                        <strong>My digital card</strong> when you meet.
                      </p>
                    )}
                    {post.status === 'Completed' && (
                      <p className="borrow-hint muted">
                        Handover recorded. Return and condition tracking arrive in FYP-II.
                      </p>
                    )}
                    {post.status === 'Open' && pendingOffers.length > 0 && (
                      <p className="borrow-hint muted">
                        Accept one offer to stop receiving new offers.
                      </p>
                    )}
                  </article>
                )
              })
            )}
          </section>
        </div>
      ) : tab === 'offers' ? (
        <section className="borrow-list">
          {myOffers.length === 0 ? (
            <div className="card empty-state">
              <h2>You have not offered anything yet</h2>
              <p className="muted">
                Browse open requests and offer an item you can lend to another student.
              </p>
            </div>
          ) : (
            myOffers.map((offer) => (
              <article className="card borrow-item" key={offer.id}>
                <div className="borrow-item-head">
                  <div>
                    <span className={statusClass(offer.offerStatus)}>{offer.offerStatus}</span>
                    <h3>{offer.postTitle}</h3>
                  </div>
                  <span className="muted small">{formatDate(offer.createdAtUtc)}</span>
                </div>
                <div className="borrow-meta">
                  <span>
                    Borrower: <strong>{offer.ownerName}</strong>
                    <span className="muted small"> · {offer.ownerRegNo ?? 'student'}</span>
                  </span>
                  <span className="muted small">{offer.ownerDepartment ?? '—'}</span>
                  <span className={statusClass(offer.postStatus)}>Request {offer.postStatus}</span>
                </div>
                {offer.message && <p className="borrow-description">{offer.message}</p>}
                <div className="borrow-actions">
                  {offer.offerStatus === 'Accepted' && !offer.hasHandover && (
                    <button
                      type="button"
                      className="btn btn-small btn-primary"
                      onClick={() => openHandover(offer)}
                    >
                      Scan borrower card &amp; record handover
                    </button>
                  )}
                  {offer.hasHandover && (
                    <span className="borrow-hint muted">
                      Handover {offer.handoverStatus?.toLowerCase()} — due{' '}
                      {formatDate(offer.dueAtUtc)}
                    </span>
                  )}
                  {offer.offerStatus === 'Pending' && (
                    <span className="muted small">Waiting for the borrower to decide.</span>
                  )}
                  {offer.offerStatus === 'Declined' && (
                    <span className="muted small">The borrower chose another offer.</span>
                  )}
                </div>
              </article>
            ))
          )}
        </section>
      ) : (
        <section className="borrow-list">
          {handovers.length === 0 ? (
            <div className="card empty-state">
              <h2>No handovers yet</h2>
              <p className="muted">
                A handover appears after a lender scans the borrower&apos;s QR and records the return
                time.
              </p>
            </div>
          ) : (
            handovers.map((loan) => (
              <article className="card borrow-item" key={loan.id}>
                <div className="borrow-item-head">
                  <div>
                    <span className={statusClass(loan.status)}>{loan.status}</span>
                    <h3>{loan.postTitle}</h3>
                  </div>
                  <span className="muted small">Handed over {formatDate(loan.handedOverAtUtc)}</span>
                </div>
                <div className="borrow-meta">
                  <span>
                    Lender: <strong>{loan.lenderName}</strong>
                  </span>
                  <span>
                    Borrower: <strong>{loan.borrowerName}</strong>
                    <span className="muted small"> · {loan.borrowerRegNo ?? 'student'}</span>
                  </span>
                  <span className="muted small">{loan.borrowerDepartment ?? '—'}</span>
                </div>
                <div className="handover-dates">
                  <div>
                    <span>Due back</span>
                    <strong>{formatDate(loan.dueAtUtc)}</strong>
                  </div>
                  {loan.returnedAtUtc && (
                    <div>
                      <span>Returned</span>
                      <strong>{formatDate(loan.returnedAtUtc)}</strong>
                    </div>
                  )}
                </div>
                {loan.handoverNotes && <p className="borrow-description">{loan.handoverNotes}</p>}
                <p className="borrow-hint muted">
                  QR verification: {loan.status === 'Active' ? 'completed at handover' : 'recorded'}.
                  Returns are completed in FYP-II.
                </p>
              </article>
            ))
          )}
        </section>
      )}

      {offerTarget && (
        <Modal
          title={`Offer to lend: ${offerTarget.title}`}
          onClose={() => setOfferTarget(null)}
        >
          <p className="muted">
            Tell {offerTarget.ownerName} what you can provide and when you are available.
          </p>
          <form onSubmit={sendOffer}>
            <label className="field">
              <span>Message (optional)</span>
              <textarea
                rows={3}
                maxLength={1000}
                value={offerMessage}
                onChange={(event) => setOfferMessage(event.target.value)}
                placeholder="I have one you can borrow. I am free after 2 pm at the CS block."
                autoFocus
              />
            </label>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setOfferTarget(null)}
                disabled={busy === offerTarget.id}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={busy === offerTarget.id}>
                {busy === offerTarget.id ? 'Sending…' : 'Send offer'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {acceptTarget && (
        <Modal title={`Accept ${acceptTarget.offer.lenderName}’s offer?`} onClose={() => setAcceptTarget(null)}>
          <p className="muted">
            Other pending offers for “{acceptTarget.post.title}” will be declined automatically.
            The lender then scans your card QR to record the handover.
          </p>
          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setAcceptTarget(null)}
              disabled={busy === acceptTarget.offer.id}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={acceptOffer}
              disabled={busy === acceptTarget.offer.id}
            >
              {busy === acceptTarget.offer.id ? 'Accepting…' : 'Accept offer'}
            </button>
          </div>
        </Modal>
      )}

      {handoverTarget && (
        <Modal
          title={`Record handover: ${handoverTarget.postTitle}`}
          onClose={() => setHandoverTarget(null)}
          wide
        >
          <p className="muted">
            You offered this item to {handoverTarget.ownerName} ({handoverTarget.ownerRegNo}). Scan
            the borrower&apos;s current card QR to prove the item went to the right student.
          </p>

          <QrScanner onScan={setScannedToken} disabled={Boolean(scannedToken)} />

          {scannedToken && (
            <p className="notice">
              QR captured. It will be verified and logged when you record the handover.
            </p>
          )}

          <details className="manual-token">
            <summary>Camera unavailable? Paste a QR token</summary>
            <label className="field">
              <span>Current card QR token</span>
              <textarea
                rows={2}
                className="mono"
                value={manualToken}
                onChange={(event) => setManualToken(event.target.value)}
                placeholder="CK1.…"
              />
            </label>
          </details>

          <form onSubmit={submitHandover} className="handover-form">
            <label className="field">
              <span>Return by</span>
              <input
                type="datetime-local"
                value={handoverDue}
                onChange={(event) => setHandoverDue(event.target.value)}
                required
              />
            </label>
            <label className="field">
              <span>Handover notes (optional)</span>
              <textarea
                rows={2}
                maxLength={2000}
                value={handoverNotes}
                onChange={(event) => setHandoverNotes(event.target.value)}
                placeholder="Item condition, accessories included, pickup point…"
              />
            </label>

            {handoverError && <p className="form-error">{handoverError}</p>}

            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setHandoverTarget(null)}
                disabled={busy === handoverTarget.id}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={busy === handoverTarget.id || (!scannedToken && !manualToken.trim())}
              >
                {busy === handoverTarget.id ? 'Recording…' : 'Record handover'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
