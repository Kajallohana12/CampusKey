import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client'
import Modal from '../components/Modal'

const staffRoles = [
  { value: 'DepartmentAdmin', label: 'Department Admin', department: true },
  { value: 'ExamAdmin', label: 'Exam Admin' },
  { value: 'Librarian', label: 'Librarian' },
  { value: 'LabAdmin', label: 'Lab Admin' },
  { value: 'SecurityGuard', label: 'Security Guard' },
  { value: 'Ssc', label: 'SSC Officer' },
  { value: 'SuperAdmin', label: 'Super Admin' },
]

const roleLabels = Object.fromEntries(staffRoles.map((role) => [role.value, role.label]))

const emptyForm = {
  fullName: '',
  username: '',
  email: '',
  phone: '',
  role: 'DepartmentAdmin',
  departmentId: '',
}

function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

export default function StaffPage() {
  const [departments, setDepartments] = useState([])
  const [rows, setRows] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [rowBusy, setRowBusy] = useState(null)
  const [created, setCreated] = useState(null)
  const [copied, setCopied] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setRows(await api.listStaff())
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
          departmentId: current.departmentId || list[0]?.id || '',
        }))
      })
      .catch((err) => setError(err.message))
  }, [])

  function update(field) {
    return (event) => {
      const value = event.target.value
      setForm((current) => {
        const next = { ...current, [field]: value }
        if (field === 'role' && value === 'DepartmentAdmin' && !next.departmentId) {
          next.departmentId = departments[0]?.id ?? ''
        }
        return next
      })
    }
  }

  const selectedRole = staffRoles.find((role) => role.value === form.role)
  const departmentRequired = Boolean(selectedRole?.department)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setBusy(true)

    try {
      const result = await api.createStaff({
        fullName: form.fullName,
        username: form.username,
        role: form.role,
        email: form.email || null,
        phone: form.phone || null,
        departmentId: form.departmentId || null,
      })
      setCreated(result)
      setCopied(false)
      setForm((current) => ({
        ...emptyForm,
        role: current.role,
        departmentId: current.departmentId,
      }))
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function toggleActive(staff) {
    const nextActive = !staff.isActive
    if (!nextActive && !window.confirm(`Disable ${staff.fullName}? They will be signed out immediately.`)) {
      return
    }

    setRowBusy(staff.id)
    setError('')

    try {
      const updated = await api.setStaffActive(staff.id, nextActive)
      setRows((current) => current.map((row) => (row.id === updated.id ? updated : row)))
    } catch (err) {
      setError(err.message)
    } finally {
      setRowBusy(null)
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
          <p className="eyebrow">Super Admin</p>
          <h1>Staff accounts</h1>
          <p className="muted">
            Create Department Admins, Exam Admins, Librarians, Lab Admins, Security Guards, SSC
            officers and additional Super Admins. Each account starts with a one-time temporary
            password and is emailed when an address is supplied.
          </p>
        </div>
        <button type="button" className="btn btn-ghost" onClick={load} disabled={loading}>
          Refresh
        </button>
      </header>

      {error && <p className="form-error">{error}</p>}

      <section className="card form-card">
        <header>
          <h2>Create staff account</h2>
          <p className="muted">
            Usernames cannot be changed later. The new staff member must choose a new password at
            first sign-in.
          </p>
        </header>

        <form onSubmit={handleSubmit} className="form-grid">
          <label className="field span-2">
            <span>Full name</span>
            <input value={form.fullName} onChange={update('fullName')} required minLength={3} />
          </label>

          <label className="field">
            <span>Username</span>
            <input
              value={form.username}
              onChange={update('username')}
              placeholder="e.g. dept.cs"
              required
              minLength={3}
              maxLength={64}
            />
          </label>

          <label className="field">
            <span>Role</span>
            <select value={form.role} onChange={update('role')} required>
              {staffRoles.map((role) => (
                <option key={role.value} value={role.value}>
                  {role.label}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Department {departmentRequired ? '' : '(optional)'}</span>
            <select
              value={form.departmentId}
              onChange={update('departmentId')}
              required={departmentRequired}
            >
              <option value="">{departmentRequired ? 'Select a department' : 'No department'}</option>
              {departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name} ({department.code})
                </option>
              ))}
            </select>
            {departmentRequired && <small>Required for Department Admins.</small>}
          </label>

          <label className="field">
            <span>Email (used for credentials)</span>
            <input
              type="email"
              value={form.email}
              onChange={update('email')}
              placeholder="name@university.edu"
            />
            <small>When supplied, the temporary password is emailed automatically.</small>
          </label>

          <label className="field">
            <span>Phone (optional)</span>
            <input value={form.phone} onChange={update('phone')} />
          </label>

          <div className="span-2 form-actions">
            <button
              className="btn btn-primary"
              type="submit"
              disabled={busy || (departmentRequired && !form.departmentId)}
            >
              {busy ? 'Creating…' : 'Create staff account'}
            </button>
          </div>
        </form>
      </section>

      <section className="card table-card">
        {loading ? (
          <p className="muted table-empty">Loading staff…</p>
        ) : rows.length === 0 ? (
          <p className="muted table-empty">No staff accounts yet.</p>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Username</th>
                  <th>Role</th>
                  <th>Department</th>
                  <th>Status</th>
                  <th>Password</th>
                  <th>Last sign-in</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((staff) => (
                  <tr key={staff.id}>
                    <td>
                      <strong>{staff.fullName}</strong>
                      <div className="muted small">{staff.email ?? 'No email'}</div>
                    </td>
                    <td className="mono">{staff.username}</td>
                    <td>{roleLabels[staff.role] ?? staff.role}</td>
                    <td>{staff.departmentName ?? '—'}</td>
                    <td>
                      {staff.isActive ? (
                        <span className="badge badge-approved">Active</span>
                      ) : (
                        <span className="badge badge-rejected">Disabled</span>
                      )}
                    </td>
                    <td>
                      {staff.mustChangePassword ? (
                        <span className="badge badge-pending">Temporary</span>
                      ) : (
                        <span className="badge">Changed</span>
                      )}
                    </td>
                    <td>{formatDate(staff.lastLoginAtUtc)}</td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className={staff.isActive ? 'btn btn-small btn-danger-ghost' : 'btn btn-small btn-ghost'}
                          onClick={() => toggleActive(staff)}
                          disabled={rowBusy === staff.id}
                        >
                          {rowBusy === staff.id ? 'Saving…' : staff.isActive ? 'Disable' : 'Enable'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {created && (
        <Modal title="Staff account created" onClose={() => setCreated(null)}>
          <p className="muted">
            {created.emailSent
              ? `Credentials were emailed to ${created.staff.email}. The temporary password is shown only once and must be changed at first sign-in.`
              : created.staff.email
                ? `Email delivery failed. Share these credentials with ${created.staff.fullName} manually; the temporary password is shown only once.`
                : `No email address was provided. Share these credentials with ${created.staff.fullName} manually; the temporary password is shown only once.`}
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
