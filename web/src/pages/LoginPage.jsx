import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthContext'

export default function LoginPage() {
  const { login, verifyTwoFactor } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const notice = location.state?.notice

  const [form, setForm] = useState({ username: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [setupRequired, setSetupRequired] = useState(false)
  
  // 2FA state
  const [twoFactor, setTwoFactor] = useState(null) // { token, maskedEmail, badge }
  const [digits, setDigits] = useState(['', '', '', '', '', ''])
  const [resendNotice, setResendNotice] = useState('')
  const [resendBusy, setResendBusy] = useState(false)
  const [countdown, setCountdown] = useState(60)
  const inputRefs = useRef([])

  const [changedNotice] = useState(() =>
    sessionStorage.getItem('campuskey.passwordChanged')
      ? 'Password changed. Sign in again with your new password.'
      : '',
  )

  useEffect(() => {
    sessionStorage.removeItem('campuskey.passwordChanged')
  }, [])

  useEffect(() => {
    let active = true

    api
      .setupStatus()
      .then((status) => {
        if (active) setSetupRequired(status.requiresSetup)
      })
      .catch(() => {})

    return () => {
      active = false
    }
  }, [])

  // Auto-focus first digit when 2FA view opens
  useEffect(() => {
    if (twoFactor) {
      setCountdown(60)
      setDigits(['', '', '', '', '', ''])
      setTimeout(() => inputRefs.current[0]?.focus(), 150)
    }
  }, [twoFactor])

  // Countdown timer for 2FA resend
  useEffect(() => {
    if (!twoFactor || countdown <= 0) return
    const timer = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [twoFactor, countdown])

  function update(field) {
    return (event) => setForm((current) => ({ ...current, [field]: event.target.value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setResendNotice('')
    setBusy(true)

    try {
      const res = await login(form.username.trim(), form.password)
      if (res?.requiresTwoFactor) {
        setTwoFactor({
          token: res.twoFactorToken,
          maskedEmail: res.maskedEmail,
          badge: res.studentBadge,
        })
        return
      }
      navigate(res.mustChangePassword ? '/change-password' : '/', { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  function handleDigitChange(index, val) {
    const clean = val.replace(/\D/g, '')
    const char = clean.slice(-1)
    const next = [...digits]
    next[index] = char
    setDigits(next)

    if (char && index < 5) {
      inputRefs.current[index + 1]?.focus()
    }

    const fullCode = next.join('')
    if (fullCode.length === 6) {
      executeVerification(fullCode)
    }
  }

  function handleKeyDown(index, event) {
    if (event.key === 'Backspace') {
      if (!digits[index] && index > 0) {
        inputRefs.current[index - 1]?.focus()
      }
    } else if (event.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus()
    } else if (event.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1]?.focus()
    }
  }

  function handlePaste(event) {
    event.preventDefault()
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (!pasted) return

    const next = ['', '', '', '', '', '']
    for (let i = 0; i < pasted.length; i++) {
      next[i] = pasted[i]
    }
    setDigits(next)

    const focusIdx = Math.min(pasted.length, 5)
    inputRefs.current[focusIdx]?.focus()

    if (pasted.length === 6) {
      executeVerification(pasted)
    }
  }

  async function executeVerification(codeToVerify) {
    if (busy) return
    setError('')
    setResendNotice('')
    setBusy(true)

    try {
      const user = await verifyTwoFactor(twoFactor.token, codeToVerify)
      navigate(user.mustChangePassword ? '/change-password' : '/', { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleResendCode() {
    if (resendBusy || countdown > 0) return
    setError('')
    setResendBusy(true)

    try {
      const result = await api.resendTwoFactor(twoFactor.token)
      setResendNotice(result.message || 'A new verification code has been dispatched.')
      setCountdown(60)
      setDigits(['', '', '', '', '', ''])
      inputRefs.current[0]?.focus()
    } catch (err) {
      setError(err.message)
    } finally {
      setResendBusy(false)
    }
  }

  const badge = twoFactor?.badge
  const initial = (badge?.fullName || form.username || 'S').trim()[0]?.toUpperCase()

  return (
    <div className="auth-page">
      <section className="auth-hero">
        <div className="brand brand-large" style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{
            width: '54px',
            height: '54px',
            borderRadius: '14px',
            background: 'linear-gradient(135deg, #0A2A66 0%, #1D5FE0 100%)',
            border: '2px solid rgba(255, 255, 255, 0.25)',
            boxShadow: '0 8px 20px rgba(0, 0, 0, 0.3)',
            display: 'grid',
            placeItems: 'center',
          }}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 2L3 6V12C3 17.5 6.8 22.2 12 23.5C17.2 22.2 21 17.5 21 12V6L12 2Z"
                fill="#1D5FE0"
                stroke="#FFFFFF"
                strokeWidth="1.5"
              />
              <path
                d="M9 8.5V13.5C9 15.2 10.3 16.5 12 16.5C13.7 16.5 15 15.2 15 13.5V8.5"
                stroke="#FFFFFF"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <div>
            <div style={{ fontSize: '0.68rem', fontWeight: '800', letterSpacing: '0.14em', color: '#FCD34D', textTransform: 'uppercase' }}>
              UNIVERSITY
            </div>
            <strong style={{ fontSize: '1.4rem', fontWeight: '800', letterSpacing: '-0.02em', color: '#ffffff' }}>
              CampusKey
            </strong>
            <small style={{ display: 'block', fontSize: '0.74rem', color: '#93C5FD', fontWeight: '600' }}>
              Smart Campus Digital Identity (DUID)
            </small>
          </div>
        </div>

        <div className="auth-hero-copy">
          <p className="eyebrow" style={{ color: '#FCD34D', letterSpacing: '0.12em' }}>OFFICIAL ACADEMIC PORTAL</p>
          <h1>One verified identity for every campus service.</h1>
          <p>
            Your digital university student ID, rotating cryptographic QR codes, on-device AI face verification,
            and peer-to-peer library resource exchange — in one auditable system.
          </p>
        </div>

        <ul className="auth-features">
          <li>Rotating HMAC-SHA256 QR codes (refreshed every 60s)</li>
          <li>RFB-320 &amp; MiniFASNetV2 passive face liveness</li>
          <li>Peer-to-peer resource exchange with 20 library essentials</li>
          <li>Role-scoped departmental audit &amp; security clearance</li>
        </ul>

        {/* Academic FYP Panel Showcase Card on Login */}
        <div style={{
          background: 'rgba(255, 255, 255, 0.08)',
          backdropFilter: 'blur(12px)',
          border: '1px solid rgba(255, 255, 255, 0.16)',
          borderRadius: '14px',
          padding: '1rem 1.25rem',
          maxWidth: '34rem',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
            <span style={{ fontSize: '0.9rem' }}>🎓</span>
            <span style={{ fontSize: '0.66rem', fontWeight: '800', letterSpacing: '0.12em', color: '#FCD34D', textTransform: 'uppercase' }}>
              FYP ENGINEERING SHOWCASE
            </span>
          </div>
          <div style={{ fontSize: '1rem', fontWeight: '800', color: '#ffffff', letterSpacing: '-0.01em' }}>
            Kajal Lohana
          </div>
          <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#93C5FD', marginTop: '0.15rem' }}>
            Registration No: 2380111 · BS Computer Science (BSCS)
          </div>
          <div style={{ fontSize: '0.72rem', color: '#CBD5E1', marginTop: '0.2rem' }}>
            Faculty of Computing &amp; Engineering · University
          </div>
        </div>
      </section>

      <section className="auth-panel">
        {twoFactor ? (
          /* ========================================================
             THEME: PHYSICAL DIGITAL STUDENT ID BADGE
             ======================================================== */
          <div
            style={{
              maxWidth: '430px',
              width: '100%',
              margin: '0 auto',
              background: '#ffffff',
              borderRadius: '24px',
              border: '2px solid #e2e8f0',
              boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.18), 0 0 0 1px rgba(15, 23, 42, 0.04)',
              overflow: 'hidden',
              position: 'relative',
              animation: 'fadeIn 0.3s ease-out',
            }}
          >
            {/* Lanyard Clip Slot Cutout */}
            <div
              style={{
                width: '54px',
                height: '7px',
                borderRadius: '4px',
                background: '#cbd5e1',
                border: '1px solid #94a3b8',
                margin: '12px auto 6px auto',
              }}
            />

            {/* Smart Card Header Banner */}
            <div
              style={{
                background: 'linear-gradient(135deg, #0b2545 0%, #17407e 100%)',
                padding: '16px 20px',
                color: '#ffffff',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div>
                <div style={{ fontSize: '10px', fontWeight: '800', letterSpacing: '1.2px', textTransform: 'uppercase', color: '#67e8f9' }}>
                  Digital Student Badge
                </div>
                <div style={{ fontSize: '18px', fontWeight: '800', letterSpacing: '-0.3px', color: '#ffffff' }}>
                  CampusKey
                </div>
              </div>

              {/* Metallic Smart Card Chip */}
              <div
                style={{
                  width: '38px',
                  height: '28px',
                  borderRadius: '6px',
                  background: 'linear-gradient(135deg, #d97706 0%, #fde68a 50%, #b45309 100%)',
                  border: '1px solid #78350f',
                  boxShadow: 'inset 0 1px 2px rgba(255,255,255,0.7)',
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <div
                  style={{
                    width: '26px',
                    height: '18px',
                    border: '1px solid rgba(120,53,15,0.5)',
                    borderRadius: '3px',
                  }}
                />
              </div>
            </div>

            {/* Student ID Card Details Section */}
            <div style={{ padding: '20px 24px 14px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                
                {/* Photo / Avatar with Verified Status Ring */}
                <div style={{ position: 'relative' }}>
                  {badge?.photoPath ? (
                    <img
                      src={badge.photoPath}
                      alt={badge.fullName}
                      style={{
                        width: '64px',
                        height: '64px',
                        borderRadius: '16px',
                        objectFit: 'cover',
                        border: '2px solid #0284c7',
                        boxShadow: '0 4px 10px rgba(2, 132, 199, 0.2)',
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: '64px',
                        height: '64px',
                        borderRadius: '16px',
                        background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#ffffff',
                        fontSize: '26px',
                        fontWeight: '800',
                        boxShadow: '0 4px 10px rgba(2, 132, 199, 0.25)',
                      }}
                    >
                      {initial}
                    </div>
                  )}

                  {/* Active Verified Pill Dot */}
                  <div
                    style={{
                      position: 'absolute',
                      bottom: '-3px',
                      right: '-3px',
                      width: '16px',
                      height: '16px',
                      borderRadius: '50%',
                      background: '#10b981',
                      border: '2px solid #ffffff',
                    }}
                  />
                </div>

                {/* Identity Info */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '17px', fontWeight: '800', color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {badge?.fullName || form.username}
                  </div>
                  
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '3px' }}>
                    <span style={{ fontSize: '11px', fontWeight: '800', color: '#0284c7', background: '#e0f2fe', padding: '2px 8px', borderRadius: '6px', fontFamily: 'monospace' }}>
                      ID: {badge?.regNo || form.username}
                    </span>
                    {badge?.batch && (
                      <span style={{ fontSize: '11px', color: '#64748b', fontWeight: '600' }}>
                        Batch {badge.batch}
                      </span>
                    )}
                  </div>

                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '3px', fontWeight: '500' }}>
                    {badge?.program || 'Undergraduate'}
                  </div>
                </div>
              </div>
            </div>

            {/* Holographic Security Ribbon */}
            <div
              style={{
                height: '8px',
                background: 'linear-gradient(90deg, #38bdf8 0%, #818cf8 25%, #c084fc 50%, #f472b6 75%, #38bdf8 100%)',
                opacity: 0.85,
              }}
            />

            {/* Embedded 2FA Verification Form on Card */}
            <div style={{ padding: '24px 24px 20px', textAlign: 'center' }}>
              <div style={{ display: 'inline-block', background: '#fef2f2', border: '1px solid #fecaca', padding: '3px 10px', borderRadius: '20px', marginBottom: '10px' }}>
                <span style={{ fontSize: '11px', fontWeight: '700', color: '#dc2626', letterSpacing: '0.6px', textTransform: 'uppercase' }}>
                  🔒 Identity Access Locked
                </span>
              </div>

              <div style={{ fontSize: '13px', color: '#475569', marginBottom: '6px' }}>
                Enter the 6-digit code sent to your personal email:
              </div>

              <div style={{ display: 'inline-block', background: '#f1f5f9', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '4px 12px', fontSize: '13px', fontWeight: '700', color: '#0b2545', marginBottom: '16px' }}>
                ✉️ {twoFactor.maskedEmail}
              </div>

              {resendNotice && <p className="notice" style={{ textAlign: 'left', margin: '0 0 12px' }}>{resendNotice}</p>}
              {error && <p className="form-error" style={{ textAlign: 'left', margin: '0 0 12px' }}>{error}</p>}

              {/* 6 Digit Input Capsules */}
              <div
                style={{
                  display: 'flex',
                  gap: '8px',
                  justifyContent: 'center',
                  margin: '12px 0 20px',
                }}
                onPaste={handlePaste}
              >
                {digits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => (inputRefs.current[idx] = el)}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleDigitChange(idx, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(idx, e)}
                    style={{
                      width: '44px',
                      height: '52px',
                      textAlign: 'center',
                      fontSize: '1.65rem',
                      fontWeight: '800',
                      fontFamily: 'Consolas, Monaco, monospace',
                      borderRadius: '12px',
                      border: digit ? '2px solid #0284c7' : '2px solid #cbd5e1',
                      background: digit ? '#f0f9ff' : '#ffffff',
                      color: '#0b2545',
                      boxShadow: digit ? '0 0 0 3px rgba(2, 132, 199, 0.15)' : 'none',
                      outline: 'none',
                      transition: 'all 0.15s ease-in-out',
                    }}
                  />
                ))}
              </div>

              <button
                type="button"
                className="btn btn-primary btn-block"
                disabled={busy || digits.join('').length < 6}
                onClick={() => executeVerification(digits.join(''))}
                style={{
                  padding: '0.75rem 1rem',
                  fontSize: '0.95rem',
                  fontWeight: '700',
                  borderRadius: '12px',
                  background: 'linear-gradient(135deg, #0284c7 0%, #1e40af 100%)',
                }}
              >
                {busy ? 'Unlocking Card…' : '🔓 Verify & Unlock ID Card'}
              </button>

              {/* Resend & Cancel */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginTop: '1.25rem',
                  paddingTop: '0.85rem',
                  borderTop: '1px solid #f1f5f9',
                  fontSize: '0.85rem',
                }}
              >
                {countdown > 0 ? (
                  <span style={{ color: '#94a3b8' }}>
                    Resend in <strong style={{ color: '#64748b' }}>{countdown}s</strong>
                  </span>
                ) : (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ padding: '3px 6px', fontSize: '0.85rem', color: '#0284c7', fontWeight: '700' }}
                    onClick={handleResendCode}
                    disabled={resendBusy}
                  >
                    {resendBusy ? 'Sending…' : '↻ Resend Code'}
                  </button>
                )}

                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ padding: '3px 6px', fontSize: '0.85rem', color: '#64748b' }}
                  onClick={() => {
                    setTwoFactor(null)
                    setDigits(['', '', '', '', '', ''])
                    setError('')
                    setResendNotice('')
                  }}
                >
                  ← Sign In As Another User
                </button>
              </div>
            </div>

            {/* Card Bottom Barcode & Security Strip */}
            <div
              style={{
                background: '#0f172a',
                padding: '8px 20px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                color: '#94a3b8',
                fontSize: '10px',
                fontFamily: 'monospace',
                letterSpacing: '1px',
              }}
            >
              <span>||||| ||| ||||||| ||||</span>
              <span>CAMPUSKEY SECURE DUID</span>
            </div>
          </div>
        ) : (
          <form className="card auth-card" onSubmit={handleSubmit}>
            <header>
              <h2>Sign in</h2>
              <p>Students and staff use the same CampusKey account across web and mobile.</p>
            </header>

            {notice && <p className="notice">{notice}</p>}
            {changedNotice && <p className="notice">{changedNotice}</p>}
            {setupRequired && (
              <p className="notice">
                First-time setup is required. <Link to="/setup">Create the first Super Admin</Link>.
              </p>
            )}
            {error && <p className="form-error">{error}</p>}

            <label className="field">
              <span>Username</span>
              <input
                autoComplete="username"
                autoFocus
                value={form.username}
                onChange={update('username')}
                placeholder="Username or registration number"
                required
              />
            </label>

            <label className="field">
              <span>Password</span>
              <input
                type="password"
                autoComplete="current-password"
                value={form.password}
                onChange={update('password')}
                placeholder="Your password"
                required
              />
            </label>

            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </button>

            <p className="auth-alt">
              New student? <Link to="/apply">Submit an admission application</Link>
            </p>
          </form>
        )}
      </section>
    </div>
  )
}
