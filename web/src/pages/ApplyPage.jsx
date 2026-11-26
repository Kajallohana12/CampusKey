import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'

const emptyForm = {
  fullName: '',
  regNo: '',
  email: '',
  phone: '',
  program: '',
  batch: '',
  departmentId: '',
}

export default function ApplyPage() {
  const [departments, setDepartments] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [submitted, setSubmitted] = useState(null)

  useEffect(() => {
    api
      .departments()
      .then((list) => {
        setDepartments(list)
        if (list.length > 0) {
          setForm((current) => ({ ...current, departmentId: list[0].id }))
        }
      })
      .catch((err) => setError(err.message))
  }, [])

  function update(field) {
    return (event) => setForm((current) => ({ ...current, [field]: event.target.value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setBusy(true)

    try {
      const application = await api.submitAdmission({
        ...form,
        email: form.email.trim(),
        phone: form.phone || null,
        program: form.program || null,
        batch: form.batch || null,
      })
      setSubmitted(application)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="public-page">
      <header className="public-header">
        <div className="brand">
          <span className="brand-mark">CK</span>
          <span>
            <strong>CampusKey</strong>
            <small>University</small>
          </span>
        </div>
        <Link className="btn btn-ghost" to="/login">
          Staff sign in
        </Link>
      </header>

      <main className="public-main">
        {submitted ? (
          <section className="card success-card">
            <p className="eyebrow">Application received</p>
            <h1>Thanks, {submitted.fullName}.</h1>
            <p>
              Your application for <strong>{submitted.departmentName}</strong> is now with the
              department administration. Reference:
            </p>
            <p className="reference">{submitted.id}</p>
            <p className="muted">
              Status: <span className="badge badge-pending">{submitted.status}</span>
            </p>
            <p>
              If approved, your registration number <strong>{submitted.regNo}</strong> becomes
              your username and your one-time temporary password will be emailed to{' '}
              <strong>{submitted.email}</strong>. You will be asked to choose a new password on
              first sign-in.
            </p>
            <Link className="btn btn-primary" to="/login">
              Go to sign in
            </Link>
          </section>
        ) : (
          <section className="card form-card">
            <header>
              <p className="eyebrow">Public admission form</p>
              <h1>Apply for a CampusKey ID</h1>
              <p className="muted">
                Enter your details exactly as they appear on your admission record. The
                department administration will review the application.
              </p>
            </header>

            {error && <p className="form-error">{error}</p>}

            <form onSubmit={handleSubmit} className="form-grid">
              <label className="field span-2">
                <span>Full name</span>
                <input value={form.fullName} onChange={update('fullName')} required minLength={3} />
              </label>

              <label className="field">
                <span>Registration number</span>
                <input
                  value={form.regNo}
                  onChange={update('regNo')}
                  placeholder="e.g. 2380111"
                  required
                  minLength={3}
                />
              </label>

              <label className="field">
                <span>Department</span>
                <select value={form.departmentId} onChange={update('departmentId')} required>
                  {departments.length === 0 && <option value="">Loading…</option>}
                  {departments.map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.name} ({department.code})
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Email (used for your credentials)</span>
                <input
                  type="email"
                  value={form.email}
                  onChange={update('email')}
                  autoComplete="email"
                  placeholder="you@gmail.com"
                  required
                />
              </label>

              <label className="field">
                <span>Phone</span>
                <input value={form.phone} onChange={update('phone')} />
              </label>

              <label className="field">
                <span>Program</span>
                <input
                  value={form.program}
                  onChange={update('program')}
                  placeholder="e.g. BS Computer Science"
                />
              </label>

              <label className="field">
                <span>Batch</span>
                <input value={form.batch} onChange={update('batch')} placeholder="e.g. 2026" />
              </label>

              <div className="span-2 form-actions">
                <Link className="btn btn-ghost" to="/login">
                  Cancel
                </Link>
                <button className="btn btn-primary" type="submit" disabled={busy || !departments.length}>
                  {busy ? 'Submitting…' : 'Submit application'}
                </button>
              </div>
            </form>
          </section>
        )}
      </main>
    </div>
  )
}
