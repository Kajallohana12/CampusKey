import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client'
import Modal from '../components/Modal'

const tabs = ['Pending', 'Approved', 'Rejected', 'All']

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

export default function CardRequestsPage() {
  const [status, setStatus] = useState('Pending')
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [approveTarget, setApproveTarget] = useState(null)
  const [rejectTarget, setRejectTarget] = useState(null)
  const [rejectReason, setRejectReason] = useState('')
  const [revokeTarget, setRevokeTarget] = useState(null)
  const [revokeReason, setRevokeReason] = useState('')
  const [working, setWorking] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const list = await api.listCardRequests(status === 'All' ? null : status)
      setRows(Array.isArray(list) ? list : [])
    } catch (err) {
      setError(err.message)
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [status])

  useEffect(() => {
    load()
  }, [load])

  async function approve() {
    if (!approveTarget) return
    setWorking(true)
    setError('')
    try {
      const result = await api.approveCardRequest(approveTarget.id)
      setNotice(`Card ${result.card?.cardNumber ?? ''} issued to ${approveTarget.studentName}.`)
      setApproveTarget(null)
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setWorking(false)
    }
  }

  async function reject(event) {
    event.preventDefault()
    if (!rejectTarget) return
    setWorking(true)
    setError('')
    try {
      await api.rejectCardRequest(rejectTarget.id, rejectReason.trim())
      setNotice(`Card request for ${rejectTarget.studentName} rejected.`)
      setRejectTarget(null)
      setRejectReason('')
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setWorking(false)
    }
  }

  async function revoke(event) {
    event.preventDefault()
    if (!revokeTarget?.card) return
    setWorking(true)
    setError('')
    try {
      await api.revokeCard(revokeTarget.card.id, revokeReason.trim())
      setNotice(`Card ${revokeTarget.card.cardNumber} revoked.`)
      setRevokeTarget(null)
      setRevokeReason('')
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setWorking(false)
    }
  }

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">Digital identity</p>
          <h1>Card requests</h1>
          <p className="muted">
            Approve a student&apos;s digital ID application to issue the card immediately. The card
            carries a rotating signed QR that guards and lenders can verify. Department Admins only
            see their own department.
          </p>
        </div>
        <button type="button" className="btn btn-ghost" onClick={load} disabled={loading}>
          Refresh
        </button>
      </header>

      <div className="tabs" role="tablist">
        {tabs.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={status === tab}
            className={status === tab ? 'tab active' : 'tab'}
            onClick={() => {
              setStatus(tab)
              setNotice('')
            }}
          >
            {tab}
          </button>
        ))}
      </div>

      {error && <p className="form-error">{error}</p>}
      {notice && <p className="notice">{notice}</p>}

      <section className="card table-card">
        {loading ? (
          <p className="muted table-empty">Loading card requests…</p>
        ) : rows.length === 0 ? (
          <p className="muted table-empty">No {status.toLowerCase()} card requests.</p>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Department</th>
                  <th>Card number</th>
                  <th>Requested</th>
                  <th>Status</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {rows.map((request) => (
                  <tr key={request.id}>
                    <td>
                      <strong>{request.studentName}</strong>
                      <div className="muted small mono">{request.regNo}</div>
                    </td>
                    <td>{request.departmentName ?? '—'}</td>
                    <td>
                      {request.card ? (
                        <>
                          <span className="mono">{request.card.cardNumber}</span>
                          <div className="muted small">Expires {formatDate(request.card.expiresAtUtc)}</div>
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>{formatDate(request.requestedAtUtc)}</td>
                    <td>
                      <span className={statusClass(request.status)}>{request.status}</span>
                      {request.card?.status && request.card.status !== 'Active' && (
                        <div>
                          <span className={statusClass(request.card.status)}>{request.card.status}</span>
                        </div>
                      )}
                      {request.rejectionReason && (
                        <div className="muted small">{request.rejectionReason}</div>
                      )}
                    </td>
                    <td className="row-actions">
                      {request.status === 'Pending' && (
                        <>
                          <button
                            type="button"
                            className="btn btn-small btn-primary"
                            disabled={working}
                            onClick={() => setApproveTarget(request)}
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            className="btn btn-small btn-danger-ghost"
                            disabled={working}
                            onClick={() => {
                              setRejectTarget(request)
                              setRejectReason('')
                            }}
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {request.status === 'Approved' && request.card?.status === 'Active' && (
                        <button
                          type="button"
                          className="btn btn-small btn-danger-ghost"
                          disabled={working}
                          onClick={() => {
                            setRevokeTarget(request)
                            setRevokeReason('')
                          }}
                        >
                          Revoke card
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {approveTarget && (
        <Modal title={`Issue a card to ${approveTarget.studentName}?`} onClose={() => setApproveTarget(null)}>
          <p className="muted">
            This issues {approveTarget.regNo} an active CampusKey digital card with a four-year
            validity. The student can immediately display the card and its rotating QR.
          </p>
          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setApproveTarget(null)}
              disabled={working}
            >
              Cancel
            </button>
            <button type="button" className="btn btn-primary" onClick={approve} disabled={working}>
              {working ? 'Issuing…' : 'Approve and issue card'}
            </button>
          </div>
        </Modal>
      )}

      {rejectTarget && (
        <Modal title={`Reject ${rejectTarget.studentName}?`} onClose={() => setRejectTarget(null)}>
          <form onSubmit={reject}>
            <label className="field">
              <span>Reason (visible to the student)</span>
              <textarea
                rows={4}
                minLength={5}
                maxLength={512}
                value={rejectReason}
                onChange={(event) => setRejectReason(event.target.value)}
                required
                autoFocus
              />
            </label>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setRejectTarget(null)}
                disabled={working}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-danger" disabled={working}>
                {working ? 'Rejecting…' : 'Reject request'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {revokeTarget && (
        <Modal title={`Revoke ${revokeTarget.card.cardNumber}?`} onClose={() => setRevokeTarget(null)}>
          <p className="muted">
            Revoking blocks the current QR immediately. The student can apply for a new card after
            the department resolves the issue.
          </p>
          <form onSubmit={revoke}>
            <label className="field">
              <span>Revocation reason</span>
              <textarea
                rows={3}
                minLength={5}
                maxLength={512}
                value={revokeReason}
                onChange={(event) => setRevokeReason(event.target.value)}
                required
                autoFocus
              />
            </label>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setRevokeTarget(null)}
                disabled={working}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-danger" disabled={working}>
                {working ? 'Revoking…' : 'Revoke card'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
