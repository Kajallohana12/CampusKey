import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api/client'

const emptyForm = {
  fullName: '',
  username: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
}

export default function SetupPage() {
  const navigate = useNavigate()
  const [status, setStatus] = useState(null)
  const [statusError, setStatusError] = useState('')
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true

    api
      .setupStatus()
      .then((result) => {
        if (active) setStatus(result)
      })
      .catch((err) => {
        if (active) setStatusError(err.message)
      })

    return () => {
      active = false
    }
  }, [])

  function update(field) {
    return (event) => setForm((current) => ({ ...current, [field]: event.target.value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (form.password !== form.confirmPassword) {
      setError('The two passwords do not match.')
      return
    }

    setBusy(true)

    try {
      await api.setup({
        fullName: form.fullName,
        username: form.username,
        email: form.email,
        phone: form.phone || null,
        password: form.password,
      })
      navigate('/login', {
        replace: true,
        state: { notice: 'Setup complete. Sign in with your new Super Admin account.' },
      })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (statusError) {
    return (
      <div className="centered-page">
        <div className="card auth-card">
          <h2>Setup unavailable</h2>
          <p className="form-error">{statusError}</p>
          <p className="muted">
            Make sure the CampusKey API is running and connected to the database, then reload this
            page.
          </p>
          <Link className="btn btn-primary" to="/login">
            Back to sign in
          </Link>
        </div>
      </div>
    )
  }

  if (!status) {
    return (
      <div className="centered-page">
        <p className="muted">Checking installation…</p>
      </div>
    )
  }

  if (!status.requiresSetup) {
    return (
      <div className="centered-page">
        <div className="card auth-card">
          <p className="eyebrow">CampusKey</p>
          <h2>Setup is already complete</h2>
          <p className="muted">
            This installation already has user accounts. Sign in with an administrator account to
            manage staff and students.
          </p>
          <Link className="btn btn-primary" to="/login">
            Go to sign in
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="auth-page">
      <section className="auth-hero">
        <div className="brand brand-large">
          <span className="brand-mark">CK</span>
          <span>
            <strong>CampusKey</strong>
            <small>University</small>
          </span>
        </div>

        <div className="auth-hero-copy">
          <p className="eyebrow">First-time setup</p>
          <h1>Create the first Super Admin.</h1>
          <p>
            CampusKey no longer ships with demo accounts. This one-time step creates the
            administrator who will manage departments, staff accounts and the first students.
          </p>
        </div>

        <ul className="auth-features">
          <li>No seeded users or shared demo passwords</li>
          <li>Staff accounts are created by the Super Admin</li>
          <li>Students receive credentials after admission approval</li>
        </ul>
      </section>

      <section className="auth-panel">
        <form className="card auth-card" onSubmit={handleSubmit}>
          <header>
            <h2>Create Super Admin</h2>
            <p>
              Choose your own username and password. This page is only available while the
              installation has no user accounts.
            </p>
          </header>

          {error && <p className="form-error">{error}</p>}

          <label className="field">
            <span>Full name</span>
            <input value={form.fullName} onChange={update('fullName')} required minLength={3} />
          </label>

          <label className="field">
            <span>Username</span>
            <input
              autoComplete="username"
              value={form.username}
              onChange={update('username')}
              placeholder="e.g. campus.admin"
              required
              minLength={3}
              maxLength={64}
            />
          </label>

          <label className="field">
            <span>Email</span>
            <input
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={update('email')}
              placeholder="admin@university.edu"
              required
            />
          </label>

          <label className="field">
            <span>Phone (optional)</span>
            <input value={form.phone} onChange={update('phone')} autoComplete="tel" />
          </label>

          <label className="field">
            <span>Password</span>
            <input
              type="password"
              autoComplete="new-password"
              value={form.password}
              onChange={update('password')}
              required
              minLength={8}
            />
            <small>At least 8 characters, with at least one letter and one digit.</small>
          </label>

          <label className="field">
            <span>Confirm password</span>
            <input
              type="password"
              autoComplete="new-password"
              value={form.confirmPassword}
              onChange={update('confirmPassword')}
              required
              minLength={8}
            />
          </label>

          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy ? 'Creating administrator…' : 'Create Super Admin'}
          </button>

          <p className="auth-alt">
            Already set up? <Link to="/login">Sign in</Link>
          </p>
        </form>
      </section>
    </div>
  )
}
