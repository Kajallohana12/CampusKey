# CampusKey UI/UX Design Standards & Rules

## 1. Visual Language & Color Palette (mobile/src/theme.js & web/src/index.css)
- Primary Executive Navy: #0A2A66 (Header NavySoft: #103A82, Active Segment: #071E4A)
- Vibrant Brand Royal Blue: #1D5FE0 (Active Pressed: #1749B8, Soft Pill: #EDF3FE)
- Page Slate Background: #F5F8FD (Subtle off-white background)
- Surface / Cards: Pure White #FFFFFF with 1px border #E3EAF4 / #E2E8F0 and borderRadius: 14-16
- Headline & Primary Text: #0B1B33 (Slate Charcoal, font weight 800 or 700)
- Secondary / Subtitle Text: #5B6B85 / #64748B
- Mandatory Return Deadline / Warning Container:
  - Background: #FFF6E0 (Soft Amber)
  - Border: #F59E0B
  - Text: #8A5A00 / #92400E (Deep Amber)
- Verified Success Badge:
  - Background: #E7F6EF
  - Text: #146C4E

## 2. Universal University Branding Rule
- The entire system (mobile student app, web admin, and automated email templates) uses clean, universal institutional **UNIVERSITY** branding.
- Top bar subtitle: `UNIVERSITY`
- Top-left crest: `U`
- Drawer title: `UNIVERSITY · Smart Campus Identity Portal`
- Zero hardcoded "SZABIST" strings in student-facing mobile screens, web admin, or email headers. All institutional branding reads strictly "UNIVERSITY".

## 3. Academic FYP Engineering Showcase Standard
- Prominently rendered across Web Sidebar (`Layout.jsx`), Web Dashboard Footer (`DashboardPage.jsx`), Mobile Home Feed (`HomeScreen.js`), and Auth Pages (`LoginPage.jsx`):
  - Developer: **Kajal Lohana (Reg: 2380111)**
  - Degree & Faculty: **BS Computer Science · Faculty of Computing & Engineering**
  - Institution: **University**
  - Architecture: **ASP.NET Core 8 · SQL Server 2025 · React 19 · React Native 0.88 · Biometric Face AI**

## 4. Digital University ID Card Physical Smart Aesthetics (`MyCardScreen.js`)
- Digital ID card features physical smart-card cues:
  - Realistic golden EMV Contact Chip graphic (`[===]`).
  - Contactless badge: `📡 NFC / QR SMART PASS`.
  - Dynamic animated holographic security sweep ribbon.
  - Official university gold/azure header.
  - Verified student photo container with initials.
  - Rotating HMAC-SHA256 QR code with live circular countdown timer (`⏱ Refreshes in 48s`).
  - 1-tap Full-Screen QR presentation mode for security scanners.
  - Card Serial Number (`CK-2026-TM6VQG8W`) and expiration date.

## 5. Web Administration & Command Center (`web/`)
- Sidebar features the official university crest (`U`), inline streamlined SVG route icons, live pulsing emerald status indicator (`System Operational · SQL Server 2025 · API :5253`), and student FYP showcase badge.
- Dashboard features an executive welcome hero banner, floating icon KPI cards with trend badges, a Quick Actions & Smart Portals hub, and a connected security audit timeline.

## 3. Mobile Navigation & Clean Home Screen Standard
1. Single Menu Trigger Strictly on Top-Left (☰):
   - The hamburger trigger lives strictly on the header left of HomeScreen.js.
   - Never duplicate menu triggers or hamburger buttons in card bodies.
2. University Drawer (UniversityDrawer.js):
   - Contains student credentials (avatar, full name, registration number, program, batch, department).
   - Contains quick action links and recent campus activity timeline.
   - Contains Sign Out button anchored at the bottom.
3. Clutter-Free Executive Front Page (HomeScreen.js):
   - Front page features 3 clean, balanced quick actions: Digital ID, Borrow & Lend, Face Passkey.
   - Live campus status badge and quick stats summary.
4. LogBox Dev Banners Suppressed:
   - mobile/index.js contains LogBox.ignoreAllLogs(true); and muted console.warn to ensure black Fusebox banners (Open debugger to view warnings) never appear on screen.

## 4. Borrow & Lend Screen Standards (BorrowScreen.js)
1. The 20 Verified Essentials:
   - Interleaved cross-campus mix so All (20) displays varied tools on initial view.
   - Category filter tabs: All (20), Electronics (7), Stationery (5), Accessories (4), Daily Essentials (2), Lab & Books (2).
   - Dynamic header subtitle updating with category item counts.
   - Category filtering on open requests feed with a clean empty state and Show All Requests button.
2. Fixed Bottom Action Buttons in Sheets:
   - Lender offer modal anchors action buttons (Send lending offer, Cancel) fixed at the bottom.
   - Inner content scrolls via <ScrollView style={{flexShrink: 1}}>.
3. Physical Condition Photos & Enlargement:
   - Offer item photos render with borderRadius: 10-12 and clean border.
   - Interactive 🔍 Tap to enlarge full-screen image inspection modal with darkened backdrop (rgba(0,0,0,0.92)) and explicit ✕ Close Preview button.
4. Mandatory Return Deadline Warning:
   - Mandatory return banner renders in amber #FFF6E0 with deep amber text #8A5A00 and clock icon: ⏰ YOU MUST RETURN BACK BY: [Date/Time].
