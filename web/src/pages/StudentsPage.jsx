import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthContext'

const emptyForm = {
  fullName: '',
  regNo: '',
  departmentId: '',
  email: '',
  phone: '',
  program: '',
  batch: '',
  semester: '',
}

function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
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

export default function StudentsPage() {
  const { user } = useAuth()
  const isSuperAdmin = user.role === 'SuperAdmin'

  const [departments, setDepartments] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [created, setCreated] = useState(null)
  const [copied, setCopied] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setRows(await api.listStudents())
    } catch (err) {
      setError(err.message)
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    api
      .departments()
      .then((list) => {
        setDepartments(list)
        setForm((current) => ({
          ...current,
          departmentId: isSuperAdmin
            ? current.departmentId || list[0]?.id || ''
            : user.departmentId ?? '',
        }))
      })
      .catch((err) => setError(err.message))
  }, [isSuperAdmin, user.departmentId])

  function update(field) {
    return (event) => setForm((current) => ({ ...current, [field]: event.target.value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setBusy(true)

    try {
      const result = await api.createStudent({
        fullName: form.fullName,
        regNo: form.regNo,
        departmentId: isSuperAdmin ? form.departmentId : null,
        email: form.email || null,
        phone: form.phone || null,
        program: form.program || null,
        batch: form.batch || null,
        semester: form.semester ? Number(form.semester) : null,
      })
      setCreated(result)
      setCopied(false)
      setForm((current) => ({ ...emptyForm, departmentId: current.departmentId }))
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function copyCredentials() {
    if (!created) return
    try {
      await navigator.clipboard.writeText(
        `CampusKey username: ${created.username}\nTemporary password: ${created.temporaryPassword}`,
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
          <p className="eyebrow">Direct enrolment</p>
          <h1>Student accounts</h1>
          <p className="muted">
            Create an account when a student is admitted without the public form. The student
            receives a one-time temporary password by email when an address is supplied, then must
            change it at first sign-in. Department Admins can only create students in their own
            department.
          </p>
        </div>
        <button type="button" className="btn btn-ghost" onClick={load} disabled={loading}>
          Refresh
        </button>
      </header>

      {error && <p className="form-error">{error}</p>}

      <section className="card form-card">
        <header>
          <h2>Create student account</h2>
          <p className="muted">
            Registration numbers are used as the username and cannot be changed later. If an email
            address is supplied, the temporary password is emailed to the student; otherwise share
            the credentials shown after creation.
          </p>
        </header>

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
            <select
              value={form.departmentId}
              onChange={update('departmentId')}
              disabled={!isSuperAdmin}
              required
            >
              {departments.length === 0 && <option value="">Loading…</option>}
              {departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name} ({department.code})
                </option>
              ))}
            </select>
            {!isSuperAdmin && (
              <small>Locked to your department.</small>
            )}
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

          <label className="field">
            <span>Semester</span>
            <input
              type="number"
              min={1}
              max={16}
              value={form.semester}
              onChange={update('semester')}
              placeholder="e.g. 1"
            />
          </label>

          <label className="field">
            <span>Email (used for credentials)</span>
            <input type="email" value={form.email} onChange={update('email')} />
          </label>

          <label className="field">
            <span>Phone</span>
            <input value={form.phone} onChange={update('phone')} />
          </label>

          <div className="span-2 form-actions">
            <button
              className="btn btn-primary"
              type="submit"
              disabled={busy || !form.departmentId}
            >
              {busy ? 'Creating…' : 'Create student account'}
            </button>
          </div>
        </form>
      </section>

      <section className="card table-card">
        {loading ? (
          <p className="muted table-empty">Loading students…</p>
        ) : rows.length === 0 ? (
          <p className="muted table-empty">No student accounts in scope yet.</p>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Registration</th>
                  <th>Name</th>
                  <th>Department</th>
                  <th>Program / batch</th>
                  <th>Semester</th>
                  <th>Created</th>
                  <th>Password</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((student) => (
                  <tr key={student.id}>
                    <td className="mono">{student.username}</td>
                    <td>
                      <strong>{student.fullName}</strong>
                      <div className="muted small">{student.email ?? 'No email'}</div>
                    </td>
                    <td>{student.departmentName ?? '—'}</td>
                    <td>
                      {student.program ?? '—'}
                      <div className="muted small">{student.batch ?? '—'}</div>
                    </td>
                    <td>{student.semester ?? '—'}</td>
                    <td>{formatDate(student.createdAtUtc)}</td>
                    <td>
                      {student.mustChangePassword ? (
                        <span className="badge badge-pending">Temporary</span>
                      ) : (
                        <span className="badge badge-approved">Active</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {created && (
        <Modal title="Student account created" onClose={() => setCreated(null)}>
          <p className="muted">
            {created.emailSent
              ? `Credentials were emailed to ${created.student.email}. The temporary password is shown only once and must be changed at first sign-in.`
              : created.student.email
                ? `Email delivery failed. Share these credentials with ${created.student.fullName} manually; the temporary password is shown only once.`
                : `No email address was provided. Share these credentials with ${created.student.fullName} manually; the temporary password is shown only once.`}
          </p>
          <div className="credential-box">
            <div>
              <span>Username</span>
              <code>{created.username}</code>
            </div>
            <div>
              <span>Temporary password</span>
              <code>{created.temporaryPassword}</code>
            </div>
          </div>
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setCreated(null)}>
              Close
            </button>
            <button type="button" className="btn btn-primary" onClick={copyCredentials}>
              {copied ? 'Copied' : 'Copy credentials'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
