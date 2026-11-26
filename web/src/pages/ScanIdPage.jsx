import { useState } from 'react'
import { api } from '../api/client'
import QrScanner from '../components/QrScanner'

const purposes = [
  ['Other', 'General identity check'],
  ['LibraryIssue', 'Library issue'],
  ['LibraryReturn', 'Library return'],
  ['ParkingCheckIn', 'Parking check-in'],
  ['ParkingCheckOut', 'Parking check-out'],
  ['LabVerification', 'Lab verification'],
  ['ExamVerification', 'Exam verification'],
]

function initials(name) {
  return (name ?? '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
}

function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

export default function ScanIdPage() {
  const [purpose, setPurpose] = useState('Other')
  const [result, setResult] = useState(null)
  const [history, setHistory] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [manualToken, setManualToken] = useState('')

  async function scan(token) {
    if (!token || busy) return
    setBusy(true)
    setError('')
    try {
      const identity = await api.scanCard(token, purpose)
      setResult(identity)
      setHistory((current) => [identity, ...current].slice(0, 6))
      setManualToken('')
    } catch (err) {
      setError(
        err.code === 'QR_EXPIRED'
          ? 'That QR has expired. Ask the student to refresh their card — the code changes every 60 seconds.'
          : err.message,
      )
    } finally {
      setBusy(false)
    }
  }

  async function submitManual(event) {
    event.preventDefault()
    await scan(manualToken.trim())
  }

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">Campus security</p>
          <h1>Scan a student ID</h1>
          <p className="muted">
            Verify a rotating CampusKey QR and resolve the holder&apos;s identity. Every scan is
            written to the audit trail with its purpose.
          </p>
        </div>
        {result && (
          <button type="button" className="btn btn-ghost" onClick={() => setResult(null)}>
            Scan another
          </button>
        )}
      </header>

      {error && <p className="form-error">{error}</p>}

      <div className="scan-layout">
        <section className="card">
          <div className="scan-purpose">
            <label className="field">
              <span>Scan purpose</span>
              <select value={purpose} onChange={(event) => setPurpose(event.target.value)}>
                {purposes.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <p className="muted small">
              Choose what the scan is for so the audit trail is useful in a later investigation.
            </p>
          </div>

          <QrScanner onScan={scan} disabled={busy} />

          {busy && <p className="muted">Verifying QR…</p>}

          <details className="manual-token">
            <summary>Camera unavailable? Paste a QR token</summary>
            <form onSubmit={submitManual}>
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
              <button
                type="submit"
                className="btn btn-small btn-primary"
                disabled={!manualToken.trim() || busy}
              >
                Verify token
              </button>
            </form>
          </details>
        </section>

        <section className="card identity-panel">
          {result ? (
            <>
              <div className="identity-head">
                <div className="identity-avatar">{initials(result.studentName)}</div>
                <div>
                  <p className="eyebrow">Verified student</p>
                  <h2>{result.studentName}</h2>
                  <p className="muted mono">{result.regNo}</p>
                </div>
                <span className="badge badge-approved">Valid</span>
              </div>

              <dl className="detail-list">
                <div>
                  <dt>Card number</dt>
                  <dd className="mono">{result.cardNumber}</dd>
                </div>
                <div>
                  <dt>Department</dt>
                  <dd>{result.departmentName ?? '—'}</dd>
                </div>
                <div>
                  <dt>Program</dt>
                  <dd>{result.program ?? '—'}</dd>
                </div>
                <div>
                  <dt>Batch</dt>
                  <dd>{result.batch ?? '—'}</dd>
                </div>
                <div>
                  <dt>Purpose</dt>
                  <dd>{result.purpose}</dd>
                </div>
                <div>
                  <dt>Scanned</dt>
                  <dd>{formatDate(result.scannedAtUtc)}</dd>
                </div>
              </dl>

              <p className="scan-footnote">
                The QR signature and 60-second window were verified by CampusKey. The scan log ID is{' '}
                <span className="mono">{result.scanLogId}</span>.
              </p>
            </>
          ) : (
            <div className="empty-state">
              <div className="scan-empty-icon" aria-hidden="true">
                ▣
              </div>
              <h2>Waiting for a scan</h2>
              <p className="muted">
                Start the camera and hold the student&apos;s card QR inside the frame. The result
                appears here with the student&apos;s name, registration number and department.
              </p>
            </div>
          )}
        </section>
      </div>

      {history.length > 0 && (
        <section className="card">
          <h2>This session</h2>
          <div className="scan-history">
            {history.map((entry) => (
              <div className="scan-history-row" key={entry.scanLogId}>
                <span className="identity-avatar small-avatar">{initials(entry.studentName)}</span>
                <span>
                  <strong>{entry.studentName}</strong>
                  <span className="muted small"> · {entry.regNo}</span>
                </span>
                <span className="muted small">{entry.purpose}</span>
                <span className="muted small">{formatDate(entry.scannedAtUtc)}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
