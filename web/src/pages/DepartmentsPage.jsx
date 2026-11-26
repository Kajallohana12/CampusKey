import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client'

const emptyForm = { name: '', code: '' }

function normaliseCode(value) {
  return value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 16)
}

function suggestCode(name) {
  const words = name.trim().split(/[^A-Za-z0-9]+/).filter(Boolean)
  const initials = words.map((word) => word[0]).join('').toUpperCase()
  if (initials.length >= 2) return initials.slice(0, 6)

  const compact = name.toUpperCase().replace(/[^A-Z0-9]/g, '')
  return compact.slice(0, 4)
}

export default function DepartmentsPage() {
  const [rows, setRows] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [codeTouched, setCodeTouched] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setRows(await api.listAllDepartments())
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

  function updateName(event) {
    const name = event.target.value
    setForm((current) => ({
      name,
      code: codeTouched ? current.code : suggestCode(name),
    }))
  }

  function updateCode(event) {
    setCodeTouched(true)
    setForm((current) => ({ ...current, code: normaliseCode(event.target.value) }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setBusy(true)

    try {
      const created = await api.createDepartment({
        name: form.name.trim(),
        code: form.code.trim(),
      })
      setRows((current) =>
        [...current, created].sort((a, b) => a.name.localeCompare(b.name)),
      )
      setForm(emptyForm)
      setCodeTouched(false)
      setNotice(
        `“${created.name}” was created. It is now available in the admission, student and staff forms.`,
      )
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">Super Admin</p>
          <h1>Departments</h1>
          <p className="muted">
            Every department in the university. New departments become selectable immediately in
            admission applications, student enrolment and staff accounts.
          </p>
        </div>
        <button type="button" className="btn btn-ghost" onClick={load} disabled={loading}>
          Refresh
        </button>
      </header>

      {error && <p className="form-error">{error}</p>}
      {notice && <p className="notice">{notice}</p>}

      <section className="card form-card">
        <header>
          <h2>Add a department</h2>
          <p className="muted">
            Names and codes must be unique. The code is the short label shown next to the
            department name throughout CampusKey.
          </p>
        </header>

        <form onSubmit={handleSubmit} className="form-grid">
          <label className="field">
            <span>Department name</span>
            <input
              value={form.name}
              onChange={updateName}
              placeholder="e.g. Business Administration"
              required
              minLength={2}
              maxLength={128}
            />
          </label>

          <label className="field">
            <span>Department code</span>
            <input
              value={form.code}
              onChange={updateCode}
              placeholder="e.g. BBA"
              required
              minLength={2}
              maxLength={16}
              pattern="[A-Za-z0-9-]+"
              title="2–16 letters, digits or hyphens"
            />
            <small>Suggested from the name; edit it if your university uses another code.</small>
          </label>

          <div className="span-2 form-actions">
            <button
              className="btn btn-primary"
              type="submit"
              disabled={busy || form.name.trim().length < 2 || form.code.length < 2}
            >
              {busy ? 'Creating…' : 'Create department'}
            </button>
          </div>
        </form>
      </section>

      <p className="muted small">
        {loading
          ? 'Loading departments…'
          : `${rows.length} department${rows.length === 1 ? '' : 's'} configured`}
      </p>

      <section className="card table-card">
        {loading ? (
          <p className="muted table-empty">Loading departments…</p>
        ) : rows.length === 0 ? (
          <p className="muted table-empty">No departments yet. Create the first one above.</p>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Department</th>
                  <th>Code</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((department) => (
                  <tr key={department.id}>
                    <td>
                      <strong>{department.name}</strong>
                    </td>
                    <td className="mono">{department.code}</td>
                    <td>
                      {department.isActive ? (
                        <span className="badge badge-approved">Active</span>
                      ) : (
                        <span className="badge badge-rejected">Inactive</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
