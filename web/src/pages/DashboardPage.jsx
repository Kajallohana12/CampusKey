import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { visibleActivity, visibleDashboardStats } from '../features'

const REFRESH_MS = 10000

const capabilities = {
  SuperAdmin: 'Full platform administration, departmental governance, cryptographic audit trail, and biometric authorization.',
  DepartmentAdmin: 'Departmental oversight, student enrollment approvals, digital ID issuance, and identity verification.',
  ExamAdmin: 'Examination terms, admit card issuance, seating clearance, and digital cryptographic signatures.',
  Librarian: 'Central library book catalogue, OPAC services, borrowing/lending logs, and automated overdue tracking.',
  LabAdmin: 'Computing & AI lab workstation allocation, static station passwords, and ephemeral OTP requests.',
  SecurityGuard: 'Campus perimeter security, gate entry/exit logging, and rotating QR code verification.',
  Ssc: 'Student Support Centre (SSC), sports equipment loan operations, and student welfare.',
  Student: 'High-security Digital University ID (DUID), rotating cryptographic QR codes, and peer resource exchange.',
}

function formatDateTime(value) {
  if (!value) return '—'
  return new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function timeAgo(value) {
  if (!value) return ''
  const diff = Date.now() - new Date(value).getTime()
  const minutes = Math.floor(diff / 60000)

  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`

  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`

  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

export default function DashboardPage() {
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async (background = false) => {
    if (background) {
      setRefreshing(true)
    } else {
      setLoading(true)
    }

    setError('')

    try {
      setData(await api.dashboard())
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    load()
    const timer = window.setInterval(() => load(true), REFRESH_MS)

    const onVisible = () => {
      if (document.visibilityState === 'visible') load(true)
    }

    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)

    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
    }
  }, [load])

  const stats = visibleDashboardStats(data?.stats)
  const recentActivity = visibleActivity(data?.recentActivity)
  const isStudent = user.role === 'Student'

  return (
    <div className="page dashboard-page">
      {/* Executive University Hero Banner */}
      <section className="dashboard-hero">
        <div className="dashboard-hero-content">
          <div className="hero-pill-row">
            <span className="hero-tag-pill">SMART CAMPUS · 2026</span>
            <span className="hero-term-pill">Fall 2026 Academic Term</span>
            <span className="hero-security-pill">
              <span className="hero-sec-dot" />
              2FA Encrypted Session
            </span>
          </div>
          <h1 className="hero-title">
            Welcome, {user.fullName ?? user.username}
          </h1>
          <p className="hero-desc">
            {capabilities[user.role] ?? 'Smart campus digital identity and peer resource exchange platform.'}
          </p>
        </div>

        <div className="dashboard-hero-aside">
          <div className="hero-quick-meta">
            <span className="meta-sub">Institutional Node</span>
            <strong className="meta-val">University Main Campus</strong>
          </div>
          <div className="hero-actions-row">
            <span className={refreshing ? 'live-badge live-badge-busy' : 'live-badge'}>
              <i />
              {refreshing ? 'Synchronizing…' : 'Live Sync'}
            </span>
            <button
              type="button"
              className="btn btn-ghost-light hero-refresh-btn"
              onClick={() => load(true)}
              disabled={loading || refreshing}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="23 4 23 10 17 10" />
                <polyline points="1 20 1 14 7 14" />
                <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
              </svg>
              Refresh
            </button>
          </div>
        </div>
      </section>

      {error && <p className="form-error">{error}</p>}

      {/* KPI Stats Grid with Executive Icons & Trend Badges */}
      {loading && !data ? (
        <section className="card loading-card">
          <div className="pulse-loader" />
          <p className="muted">Fetching real-time university database telemetry…</p>
        </section>
      ) : data ? (
        <section className="stat-grid">
          {stats.map((stat, idx) => {
            const icons = ['💳', '🎓', '⏳', '🤝', '📖', '🚗', '🔬', '🛡️']
            const icon = icons[idx % icons.length]
            return stat.link ? (
              <Link key={stat.key} className="card stat-card stat-card-executive stat-link" to={stat.link}>
                <div className="stat-card-top">
                  <span className="stat-icon-wrapper">{icon}</span>
                  <span className="stat-pill-trend">Active Node</span>
                </div>
                <div className="stat-card-body">
                  <span className="stat-label">{stat.label}</span>
                  <strong className="stat-value">{stat.value}</strong>
                </div>
                <div className="stat-card-footer">
                  <span className="stat-hint-text">{stat.hint ?? 'View details'}</span>
                  <span className="stat-arrow">→</span>
                </div>
              </Link>
            ) : (
              <article key={stat.key} className="card stat-card stat-card-executive">
                <div className="stat-card-top">
                  <span className="stat-icon-wrapper">{icon}</span>
                  <span className="stat-pill-trend">Telemetry</span>
                </div>
                <div className="stat-card-body">
                  <span className="stat-label">{stat.label}</span>
                  <strong className="stat-value">{stat.value}</strong>
                </div>
                <div className="stat-card-footer">
                  <span className="stat-hint-text">{stat.hint ?? 'Live telemetry'}</span>
                </div>
              </article>
            )
          })}
        </section>
      ) : null}

      {/* Quick Action Command Center */}
      <section className="quick-actions-strip card">
        <div className="quick-strip-header">
          <h2>Quick Actions &amp; Smart Portals</h2>
          <span className="quick-strip-tag">High-Priority Operations</span>
        </div>
        <div className="quick-action-cards">
          {isStudent ? (
            <>
              <Link to="/my-card" className="quick-action-item">
                <div className="quick-icon-box">🪪</div>
                <div className="quick-info">
                  <strong>View Digital Student ID</strong>
                  <small>Live rotating cryptographic QR code</small>
                </div>
                <span className="quick-arrow">→</span>
              </Link>
              <Link to="/face" className="quick-action-item">
                <div className="quick-icon-box">👤</div>
                <div className="quick-info">
                  <strong>Face Biometrics Passkey</strong>
                  <small>RFB-320 &amp; MiniFASNetV2 verification</small>
                </div>
                <span className="quick-arrow">→</span>
              </Link>
              <Link to="/borrow" className="quick-action-item">
                <div className="quick-icon-box">🤝</div>
                <div className="quick-info">
                  <strong>Borrow &amp; Lend Essentials</strong>
                  <small>20 campus tools with 1-tap request</small>
                </div>
                <span className="quick-arrow">→</span>
              </Link>
            </>
          ) : (
            <>
              <Link to="/admissions" className="quick-action-item">
                <div className="quick-icon-box">📋</div>
                <div className="quick-info">
                  <strong>Review Admissions</strong>
                  <small>Pending student candidate applications</small>
                </div>
                <span className="quick-arrow">→</span>
              </Link>
              <Link to="/card-requests" className="quick-action-item">
                <div className="quick-icon-box">💳</div>
                <div className="quick-info">
                  <strong>Approve ID Cards</strong>
                  <small>Cryptographic keypair generation</small>
                </div>
                <span className="quick-arrow">→</span>
              </Link>
              <Link to="/students" className="quick-action-item">
                <div className="quick-icon-box">🎓</div>
                <div className="quick-info">
                  <strong>Student Directory</strong>
                  <small>Enrolled student profiles &amp; batches</small>
                </div>
                <span className="quick-arrow">→</span>
              </Link>
            </>
          )}
        </div>
      </section>

      {/* Two-Column Structured Security Details & Live Audit Timeline */}
      <section className="two-column">
        {/* Account Profile & Security Clearance */}
        <article className="card account-vault-card">
          <div className="card-heading">
            <div>
              <span className="eyebrow">IDENTITY VERIFICATION</span>
              <h2>Security Profile</h2>
            </div>
            <span className="badge badge-verified">✔ Verified Session</span>
          </div>

          <dl className="detail-list executive-detail-list">
            <div>
              <dt>Authenticated User</dt>
              <dd className="mono font-semibold">{user.username}</dd>
            </div>
            <div>
              <dt>Full Legal Name</dt>
              <dd className="font-semibold">{user.fullName ?? '—'}</dd>
            </div>
            <div>
              <dt>Institutional Role</dt>
              <dd>
                <span className="role-tag-pill">{user.role}</span>
              </dd>
            </div>
            <div>
              <dt>Official Campus Email</dt>
              <dd className="mono">{user.email ?? '—'}</dd>
            </div>
            <div>
              <dt>Contact Telephone</dt>
              <dd>{user.phone ?? '—'}</dd>
            </div>
            <div>
              <dt>Password Security</dt>
              <dd>
                {user.mustChangePassword ? (
                  <span className="badge badge-danger">Password Change Required</span>
                ) : (
                  <span className="badge badge-success">Strong &amp; Compliant</span>
                )}
              </dd>
            </div>
            <div>
              <dt>Security Protocol</dt>
              <dd className="mono text-success">SHA-256 Two-Factor Authentication</dd>
            </div>
          </dl>
        </article>

        {/* Live Campus Audit Timeline */}
        <article className="card activity-vault-card">
          <div className="card-heading">
            <div>
              <span className="eyebrow">REAL-TIME TELEMETRY</span>
              <h2>Campus Activity Audit</h2>
            </div>
            <span className="muted small font-medium">Auto-refreshes every 10s</span>
          </div>

          {recentActivity.length ? (
            <ul className="activity-list executive-activity-list">
              {recentActivity.map((entry, index) => (
                <li key={`${entry.createdAtUtc}-${index}`} className="activity-row">
                  <div className="activity-dot-col">
                    <span className="activity-dot-executive" />
                    {index < recentActivity.length - 1 && <span className="activity-timeline-line" />}
                  </div>
                  <div className="activity-copy">
                    <div className="activity-top-line">
                      <strong className="activity-title">{entry.label}</strong>
                      <span className="activity-time-badge">{timeAgo(entry.createdAtUtc)}</span>
                    </div>
                    <span className="activity-meta-line">
                      <span className="activity-actor">{entry.actor ?? 'System Node'}</span>
                      <span className="activity-dot-sep">·</span>
                      <span className="activity-time-precise">{formatDateTime(entry.createdAtUtc)}</span>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="empty-activity-box">
              <span className="empty-icon">🛡️</span>
              <p className="muted">No security events recorded yet. Real-time actions appear here automatically.</p>
            </div>
          )}

          <div className="live-footnote-bar">
            <span>Audit Digest: {formatDateTime(data?.generatedAtUtc)}</span>
            <span className="footnote-sec-badge">🔒 Tamper-Evident SHA-256</span>
          </div>
        </article>
      </section>

      {/* FYP Evaluation Committee Showcase Banner */}
      <footer className="dashboard-fyp-attestation">
        <div className="fyp-attest-inner">
          <div className="fyp-attest-left">
            <span className="fyp-attest-seal">CAMPUSKEY</span>
            <div className="fyp-attest-copy">
              <strong>CampusKey (DUID) — Digital University ID &amp; Smart Campus Identity</strong>
              <span>Final Year Project (FYP) · Faculty of Computing &amp; Engineering · University</span>
            </div>
          </div>
          <div className="fyp-attest-right">
            <div className="fyp-attest-pill">Candidate: Kajal Lohana</div>
            <div className="fyp-attest-pill fyp-pill-reg">Reg No: 2380111 (BSCS)</div>
            <div className="fyp-attest-pill fyp-pill-tech">ASP.NET Core 8 · SQL Server 2025 · React 19 · Face AI</div>
          </div>
        </div>
      </footer>
    </div>
  )
}
