import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

export default function ChangePasswordPage() {
  const { user, changePassword } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  function update(field) {
    return (event) => setForm((current) => ({ ...current, [field]: event.target.value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (form.newPassword !== form.confirm) {
      setError('The new password and confirmation do not match.')
      return
    }

    setBusy(true)
    try {
      await changePassword(form.currentPassword, form.newPassword)
      // The auth guard also redirects once `user` becomes null, so keep the
      // success notice in a one-shot flag rather than router state.
      sessionStorage.setItem('campuskey.passwordChanged', '1')
      navigate('/login', { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="centered-page">
      <form className="card auth-card" onSubmit={handleSubmit}>
        <header>
          <p className="eyebrow">First sign-in</p>
          <h2>Choose a new password</h2>
          <p className="muted">
            {user?.fullName ?? user?.username}, your temporary password must be replaced before
            you can use the panel.
          </p>
        </header>

        {error && <p className="form-error">{error}</p>}

        <label className="field">
          <span>Temporary password</span>
          <input
            type="password"
            autoComplete="current-password"
            value={form.currentPassword}
            onChange={update('currentPassword')}
            required
          />
        </label>

        <label className="field">
          <span>New password</span>
          <input
            type="password"
            autoComplete="new-password"
            value={form.newPassword}
            onChange={update('newPassword')}
            minLength={8}
            required
          />
          <small>At least 8 characters with at least one letter and one digit.</small>
        </label>

        <label className="field">
          <span>Confirm new password</span>
          <input
            type="password"
            autoComplete="new-password"
            value={form.confirm}
            onChange={update('confirm')}
            minLength={8}
            required
          />
        </label>

        <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
          {busy ? 'Updating…' : 'Update password'}
        </button>
      </form>
    </div>
  )
}
