import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client'

const tabs = ['Pending', 'Approved', 'Rejected', 'All']

function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function statusClass(status) {
  return `badge badge-${status.toLowerCase()}`
}

function Modal({ title, children, onClose }) {
  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  )
}

export default function AdmissionsPage() {
  const [status, setStatus] = useState('Pending')
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [approval, setApproval] = useState(null)
  const [copied, setCopied] = useState(false)
  const [rejectTarget, setRejectTarget] = useState(null)
  const [rejectReason, setRejectReason] = useState('')
  const [rejecting, setRejecting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const list = await api.listAdmissions(status === 'All' ? null : status)
      setRows(list)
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

  async function approve(application) {
    setBusyId(application.id)
    setError('')
    try {
      const result = await api.approveAdmission(application.id)
      setApproval(result)
      setCopied(false)
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  async function submitRejection(event) {
    event.preventDefault()
    if (!rejectTarget) return

    setRejecting(true)
    setError('')
    try {
      await api.rejectAdmission(rejectTarget.id, rejectReason.trim())
      setRejectTarget(null)
      setRejectReason('')
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setRejecting(false)
    }
  }

  async function copyCredentials() {
    if (!approval) return
    try {
      await navigator.clipboard.writeText(
        `CampusKey username: ${approval.username}\nTemporary password: ${approval.temporaryPassword}`,
      )
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">Department review</p>
          <h1>Admission applications</h1>
          <p className="muted">
            Approving an application creates the student account, issues a one-time temporary
            password, and emails it to the applicant. Department Admins only see their own
            department.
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
            onClick={() => setStatus(tab)}
          >
            {tab}
          </button>
        ))}
      </div>

      {error && <p className="form-error">{error}</p>}

      <section className="card table-card">
        {loading ? (
          <p className="muted table-empty">Loading applications…</p>
        ) : rows.length === 0 ? (
          <p className="muted table-empty">No {status.toLowerCase()} applications.</p>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Applicant</th>
                  <th>Registration</th>
                  <th>Department</th>
                  <th>Program / batch</th>
                  <th>Submitted</th>
                  <th>Status</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {rows.map((application) => (
                  <tr key={application.id}>
                    <td>
                      <strong>{application.fullName}</strong>
                      <div className="muted small">{application.email ?? 'No email'}</div>
                    </td>
                    <td className="mono">{application.regNo}</td>
                    <td>{application.departmentName ?? '—'}</td>
                    <td>
                      {application.program ?? '—'}
                      <div className="muted small">{application.batch ?? '—'}</div>
                    </td>
                    <td>{formatDate(application.submittedAtUtc)}</td>
                    <td>
                      <span className={statusClass(application.status)}>{application.status}</span>
                      {application.rejectionReason && (
                        <div className="muted small">{application.rejectionReason}</div>
                      )}
                    </td>
                    <td className="row-actions">
                      {application.status === 'Pending' && (
                        <>
                          <button
                            type="button"
                            className="btn btn-small btn-primary"
                            disabled={busyId === application.id}
                            onClick={() => approve(application)}
                          >
                            {busyId === application.id ? 'Approving…' : 'Approve'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-small btn-danger-ghost"
                            disabled={busyId === application.id}
                            onClick={() => {
                              setRejectTarget(application)
                              setRejectReason('')
                            }}
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {approval && (
        <Modal title="Student account created" onClose={() => setApproval(null)}>
          <p className="muted">
            {approval.emailSent
              ? `Credentials were emailed to ${approval.application.email}. The temporary password is shown only once and must be changed at first sign-in.`
              : approval.application.email
                ? `Email delivery failed. Share these credentials with ${approval.application.fullName} manually; the temporary password is shown only once.`
                : `No email address was provided. Share these credentials with ${approval.application.fullName} manually; the temporary password is shown only once.`}
          </p>
          <div className="credential-box">
            <div>
              <span>Username</span>
              <code>{approval.username}</code>
            </div>
            <div>
              <span>Temporary password</span>
              <code>{approval.temporaryPassword}</code>
            </div>
          </div>
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setApproval(null)}>
              Close
            </button>
            <button type="button" className="btn btn-primary" onClick={copyCredentials}>
              {copied ? 'Copied' : 'Copy credentials'}
            </button>
          </div>
        </Modal>
      )}

      {rejectTarget && (
        <Modal title={`Reject ${rejectTarget.fullName}?`} onClose={() => setRejectTarget(null)}>
          <form onSubmit={submitRejection}>
            <label className="field">
              <span>Reason (visible to the applicant)</span>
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
                disabled={rejecting}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-danger" disabled={rejecting}>
                {rejecting ? 'Rejecting…' : 'Reject application'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
