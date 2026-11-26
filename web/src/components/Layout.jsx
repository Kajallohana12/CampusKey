import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { FEATURES } from '../features'

const roleLabels = {
  Student: 'Student Scholar',
  DepartmentAdmin: 'Department Administrator',
  ExamAdmin: 'Examination Controller',
  Librarian: 'Chief Librarian',
  LabAdmin: 'Computing Lab Admin',
  SuperAdmin: 'System Super Administrator',
  SecurityGuard: 'Campus Security Officer',
  Ssc: 'Student Affairs Officer',
}

const roleBadges = {
  Student: { bg: '#EDF3FE', color: '#1D5FE0', text: 'STUDENT' },
  DepartmentAdmin: { bg: '#E7F6EF', color: '#146C4E', text: 'DEPT ADMIN' },
  SuperAdmin: { bg: '#FFF6E0', color: '#8A5A00', text: 'SUPER ADMIN' },
  SecurityGuard: { bg: '#F3E8FF', color: '#7E22CE', text: 'SECURITY' },
  Librarian: { bg: '#E0F2FE', color: '#0369A1', text: 'LIBRARY' },
  ExamAdmin: { bg: '#FFE4E6', color: '#BE123C', text: 'EXAM ADMIN' },
  LabAdmin: { bg: '#ECFDF5', color: '#047857', text: 'LAB ADMIN' },
  Ssc: { bg: '#FEF3C7', color: '#B45309', text: 'SSC' },
}

function initials(name) {
  return (name ?? '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
}

export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const canReviewAdmissions = ['DepartmentAdmin', 'SuperAdmin'].includes(user.role)
  const isStudent = user.role === 'Student'
  const canScan = ['SecurityGuard', 'SuperAdmin'].includes(user.role)
  const isSuperAdmin = user.role === 'SuperAdmin'

  async function handleSignOut() {
    await logout()
    navigate('/login', { replace: true })
  }

  const roleBadge = roleBadges[user.role] ?? { bg: '#EDF3FE', color: '#1D5FE0', text: user.role }

  return (
    <div className="shell">
      <aside className="sidebar">
        {/* Executive University Brand Header */}
        <div className="sidebar-brand-box">
          <div className="brand-crest-wrapper">
            <div className="brand-crest">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 2L3 6V12C3 17.5 6.8 22.2 12 23.5C17.2 22.2 21 17.5 21 12V6L12 2Z"
                  fill="url(#crestGrad)"
                  stroke="#3B82F6"
                  strokeWidth="1.2"
                />
                <path
                  d="M9 8.5V13.5C9 15.2 10.3 16.5 12 16.5C13.7 16.5 15 15.2 15 13.5V8.5"
                  stroke="#FFFFFF"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <defs>
                  <linearGradient id="crestGrad" x1="3" y1="2" x2="21" y2="23.5" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#0A2A66" />
                    <stop offset="0.5" stopColor="#1D5FE0" />
                    <stop offset="1" stopColor="#0284C7" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
            <div className="brand-meta">
              <span className="brand-uni-tag">UNIVERSITY</span>
              <strong className="brand-title">CampusKey</strong>
              <span className="brand-sub">Smart Campus Identity · DUID</span>
            </div>
          </div>
          <div className="brand-accent-line" />
        </div>

        {/* Navigation Links with Executive SVG Icons */}
        <nav className="nav">
          <div className="nav-section-title">MAIN NAVIGATION</div>

          <NavLink
            to="/"
            end
            className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
          >
            <svg className="nav-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="7" height="9" rx="1.5" />
              <rect x="14" y="3" width="7" height="5" rx="1.5" />
              <rect x="14" y="12" width="7" height="9" rx="1.5" />
              <rect x="3" y="16" width="7" height="5" rx="1.5" />
            </svg>
            <span>Dashboard</span>
          </NavLink>

          {canReviewAdmissions && (
            <>
              <div className="nav-section-title">ADMINISTRATION</div>

              <NavLink
                to="/admissions"
                className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
              >
                <svg className="nav-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
                  <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
                  <path d="M9 12h6" />
                  <path d="M9 16h6" />
                </svg>
                <span>Admissions</span>
              </NavLink>

              <NavLink
                to="/students"
                className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
              >
                <svg className="nav-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                  <path d="M6 12v5c3 3 9 3 12 0v-5" />
                </svg>
                <span>Students Directory</span>
              </NavLink>

              <NavLink
                to="/card-requests"
                className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
              >
                <svg className="nav-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="5" width="20" height="14" rx="2" />
                  <line x1="2" y1="10" x2="22" y2="10" />
                  <circle cx="6" cy="15" r="1" />
                </svg>
                <span>Card Requests</span>
              </NavLink>
            </>
          )}

          {isStudent && (
            <>
              <div className="nav-section-title">STUDENT SERVICES</div>

              <NavLink
                to="/my-card"
                className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
              >
                <svg className="nav-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="4" width="18" height="16" rx="2" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                  <circle cx="7" cy="15" r="1.5" />
                </svg>
                <span>Digital ID Card</span>
              </NavLink>

              {FEATURES.faceVerification && (
                <NavLink
                  to="/face"
                  className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
                >
                  <svg className="nav-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="10" r="4" />
                    <path d="M12 18c-3.3 0-6 1.3-6 3h12c0-1.7-2.7-3-6-3z" />
                    <path d="M4 4h3" />
                    <path d="M4 4v3" />
                    <path d="M20 4h-3" />
                    <path d="M20 4v3" />
                  </svg>
                  <span>Face Biometrics</span>
                </NavLink>
              )}

              {FEATURES.borrowingLending && (
                <NavLink
                  to="/borrow"
                  className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
                >
                  <svg className="nav-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                    <path d="M9 7h6" />
                    <path d="M9 11h4" />
                  </svg>
                  <span>Borrow &amp; Lend (20)</span>
                </NavLink>
              )}
            </>
          )}

          {canScan && FEATURES.scanId && (
            <NavLink
              to="/scan"
              className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
            >
              <svg className="nav-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 7V5a2 2 0 0 1 2-2h2" />
                <path d="M17 3h2a2 2 0 0 1 2 2v2" />
                <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
                <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
                <line x1="7" y1="12" x2="17" y2="12" />
              </svg>
              <span>Scan QR &amp; Pass</span>
            </NavLink>
          )}

          {isSuperAdmin && (
            <>
              <div className="nav-section-title">CAMPUS GOVERNANCE</div>

              <NavLink
                to="/departments"
                className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
              >
                <svg className="nav-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 21h18" />
                  <path d="M5 21V7l7-4 7 4v14" />
                  <path d="M9 10h1" />
                  <path d="M14 10h1" />
                  <path d="M9 14h1" />
                  <path d="M14 14h1" />
                </svg>
                <span>Departments</span>
              </NavLink>

              <NavLink
                to="/staff"
                className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
              >
                <svg className="nav-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
                <span>Staff Management</span>
              </NavLink>
            </>
          )}
        </nav>

        {/* Live System Operational Status Box */}
        <div className="sidebar-status-pill">
          <span className="status-indicator-dot" />
          <div className="status-text-block">
            <strong>System Operational</strong>
            <small>SQL Server 2025 · API :5253</small>
          </div>
        </div>

        {/* Academic FYP Engineering Showcase Badge */}
        <div className="sidebar-fyp-card">
          <div className="fyp-badge-header">
            <span className="fyp-badge-dot">🎓</span>
            <span className="fyp-badge-title">FYP ENGINEERING SHOWCASE</span>
          </div>
          <div className="fyp-author-name">Kajal Lohana</div>
          <div className="fyp-author-reg">Reg: 2380111 · BS Computer Science</div>
          <div className="fyp-dept">Faculty of Computing &amp; Engineering</div>
          <div className="fyp-uni">University</div>
        </div>

        {/* User Session Footer */}
        <div className="sidebar-footer">
          <div className="user-chip">
            <span className="avatar">{initials(user.fullName ?? user.username)}</span>
            <div className="user-meta">
              <strong>{user.fullName ?? user.username}</strong>
              <div className="user-role-badge" style={{ backgroundColor: roleBadge.bg, color: roleBadge.color }}>
                {roleBadge.text}
              </div>
            </div>
          </div>
          <button type="button" className="btn btn-ghost-light btn-signout" onClick={handleSignOut}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            Sign out
          </button>
        </div>
      </aside>

      <main className="main">
        <Outlet />
      </main>
    </div>
  )
}
