import {useEffect, useState} from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {api} from '../api/client';
import UniversityDrawer from '../components/UniversityDrawer';
import {FEATURES, visibleActivity, visibleDashboardStats} from '../features';
import {colors} from '../theme';

const REVIEWER_ROLES = ['DepartmentAdmin', 'SuperAdmin'];
const SCANNER_ROLES = ['SecurityGuard', 'SuperAdmin'];
const REFRESH_MS = 10000;

function initials(name) {
  if (!name) return 'U';
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

function getTodayString() {
  const options = { weekday: 'short', month: 'short', day: 'numeric' };
  return `${new Date().toLocaleDateString(undefined, options)} · Fall 2026 Term`;
}

const universityServices = [
  {
    name: 'Examination & Admit Cards',
    desc: 'Official midterm/final seating plan & verified exam slips',
    code: 'EXAM-PORTAL',
    icon: '📝',
    badge: 'Fall 2026',
  },
  {
    name: 'University Central Library',
    desc: 'Book catalog, silent study booking & digital journals',
    code: 'LIB-CATALOG',
    icon: '📚',
    badge: 'OPAC Online',
  },
  {
    name: 'Computing & AI Labs',
    desc: 'Lab workstation access, static passwords & GPU servers',
    code: 'LAB-ACCESS',
    icon: '💻',
    badge: 'Lab Block A',
  },
  {
    name: 'Campus Parking & Security',
    desc: 'Vehicle barcode pass & automated gate check-in',
    code: 'GATE-PASS',
    icon: '🚗',
    badge: 'Main Gate',
  },
  {
    name: 'Student Support Centre (SSC)',
    desc: 'Sports equipment checkout, campus societies & welfare',
    code: 'SSC-AFFAIRS',
    icon: '🏆',
    badge: 'Student Affairs',
  },
];

function Detail({label, value, last = false}) {
  return (
    <View style={[styles.detailRow, !last && styles.detailDivider]}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

export default function HomeScreen({
  user,
  onSignOut,
  onOpenAdmissions,
  onOpenStudents,
  onOpenCardRequests,
  onOpenMyCard,
  onOpenFace,
  onOpenBorrow,
  onOpenScan,
}) {
  const isStudent = user.role === 'Student';
  const canReview = REVIEWER_ROLES.includes(user.role);
  const canScan = SCANNER_ROLES.includes(user.role);
  const displayName = user.fullName ?? user.username;
  const regNo = user.studentProfile?.regNo ?? user.username;
  const [departmentName, setDepartmentName] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [dashboardError, setDashboardError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    let active = true;

    api
      .departments()
      .then((list) => {
        if (!active) return;
        const department = list.find((item) => item.id === user.departmentId);
        setDepartmentName(department?.name ?? null);
      })
      .catch(() => {
        // Fallback when departments are offline
      });

    async function fetchDashboard() {
      try {
        const snapshot = await api.dashboard();
        if (!active) return;
        setDashboard(snapshot);
        setDashboardError('');
      } catch (err) {
        if (active) setDashboardError(err.message);
      }
    }

    fetchDashboard();
    const timer = setInterval(fetchDashboard, REFRESH_MS);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [user.departmentId]);

  async function refresh() {
    setRefreshing(true);
    try {
      setDashboard(await api.dashboard());
      setDashboardError('');
    } catch (err) {
      setDashboardError(err.message);
    } finally {
      setRefreshing(false);
    }
  }

  function handleDrawerNavigate(route) {
    if (route === 'my-card') onOpenMyCard();
    else if (route === 'borrow') onOpenBorrow();
    else if (route === 'face') onOpenFace();
    else if (route === 'admissions') onOpenAdmissions();
    else if (route === 'students') onOpenStudents();
    else if (route === 'card-requests') onOpenCardRequests();
    else if (route === 'scan') onOpenScan();
  }

  const pendingAdmissions = dashboard?.stats?.find(
    (stat) => stat.key === 'pending-admissions',
  )?.value;
  const stats = visibleDashboardStats(dashboard?.stats);
  const activity = visibleActivity(dashboard?.recentActivity);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Slide-out University Menu Drawer (Side menu on left side) */}
      <UniversityDrawer
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        user={user}
        departmentName={departmentName}
        activity={activity}
        onSignOut={onSignOut}
        onNavigate={handleDrawerNavigate}
        currentRoute="home"
      />

      {/* Official University Top App Bar: Menu ONLY on Left Side */}
      <View style={styles.header}>
        {/* Left: Professional Hamburger Menu Button (Sole menu trigger) */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open university menu"
          hitSlop={14}
          onPress={() => setMenuOpen(true)}
          style={({pressed}) => [styles.headerMenuBtn, pressed && styles.pressed]}>
          <View style={styles.hamburgerBar} />
          <View style={[styles.hamburgerBar, {width: 15}]} />
          <View style={styles.hamburgerBar} />
        </Pressable>

        {/* Center: University Brand & Crest */}
        <View style={styles.headerBrandCenter}>
          <View style={styles.headerCrestPill}>
            <Text style={styles.headerCrestLetter}>U</Text>
          </View>
          <View style={styles.headerBrandTextWrap}>
            <Text style={styles.headerUniName}>UNIVERSITY</Text>
            <Text style={styles.headerCampusName}>Smart Campus · Official Portal</Text>
          </View>
        </View>

        {/* Right: Verified Student Indicator Badge */}
        <View style={styles.headerRightBadge}>
          <View style={styles.headerAvatarBadge}>
            <Text style={styles.headerAvatarBadgeText}>{initials(displayName)}</Text>
          </View>
          <View style={styles.headerOnlineDot} />
        </View>
      </View>

      {/* Main Content Area */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={colors.blue}
            colors={[colors.blue]}
          />
        }>
        {/* Academic Term & Student Welcome Banner */}
        <View style={styles.termBannerRow}>
          <View style={styles.termBadgePill}>
            <Text style={styles.termBadgeText}>{getTodayString()}</Text>
          </View>
          <Text style={styles.facultyBadgeText}>Faculty of Computing &amp; Engineering</Text>
        </View>

        <View style={styles.greetingContainer}>
          <Text style={styles.greetingEyebrow}>STUDENT SMART CAMPUS HUB</Text>
          <View style={styles.greetingRow}>
            <Text style={styles.greetingTitle}>Welcome, {displayName}</Text>
            <View style={styles.verifiedCheckBadge}>
              <Text style={styles.verifiedCheckText}>✓</Text>
            </View>
          </View>
        </View>

        {dashboardError ? (
          <Text style={styles.dashboardError}>{dashboardError}</Text>
        ) : null}

        {/* Official Authentic Digital University Student ID Card */}
        <View style={styles.idCard}>
          {/* Background Security Watermark */}
          <View style={styles.cardWatermarkCircle} />

          {/* Top Card Header */}
          <View style={styles.cardTopBar}>
            <View style={styles.cardSealContainer}>
              <View style={styles.cardGoldEmblem}>
                <Text style={styles.cardGoldEmblemText}>U</Text>
              </View>
              <View>
                <Text style={styles.cardUniTitle}>UNIVERSITY</Text>
                <Text style={styles.cardSubTitle}>STUDENT IDENTITY CARD</Text>
              </View>
            </View>

            <View style={styles.cardStatusPill}>
              <View style={styles.cardStatusDot} />
              <Text style={styles.cardStatusText}>
                {isStudent ? 'ACTIVE DIGITAL ID' : 'STAFF AUTHORIZED'}
              </Text>
            </View>
          </View>

          {/* Student Dossier Body */}
          <View style={styles.cardMiddleRow}>
            {/* Student Photo Frame */}
            <View style={styles.studentPhotoFrame}>
              <Text style={styles.studentPhotoInitials}>{initials(displayName)}</Text>
              <View style={styles.studentPhotoBadge}>
                <Text style={styles.studentPhotoBadgeText}>VERIFIED</Text>
              </View>
            </View>

            {/* Student Identity Information */}
            <View style={styles.cardStudentInfo}>
              <Text style={styles.cardName}>{displayName.toUpperCase()}</Text>
              <View style={styles.cardFieldRow}>
                <Text style={styles.cardFieldLabel}>REG NO:</Text>
                <Text style={styles.cardFieldValue}>{regNo}</Text>
              </View>
              <View style={styles.cardFieldRow}>
                <Text style={styles.cardFieldLabel}>DEGREE:</Text>
                <Text style={styles.cardFieldValue} numberOfLines={1}>
                  BS Computer Science (BSCS)
                </Text>
              </View>
              <View style={styles.cardFieldRow}>
                <Text style={styles.cardFieldLabel}>VALIDITY:</Text>
                <Text style={[styles.cardFieldValue, {color: '#93C5FD'}]}>
                  2023 — 2027
                </Text>
              </View>
            </View>
          </View>

          {/* Holographic Security Micro-strip */}
          <View style={styles.securityStrip}>
            <View style={styles.securityStripPattern} />
            <Text style={styles.securityStripText}>
              DIGITAL CRYPTOGRAPHIC ID · ROTATING 60S HMAC SECURITY
            </Text>
          </View>

          {/* Bottom Card Controls */}
          <View style={styles.cardBottomRow}>
            <View>
              <Text style={styles.cardSerialLabel}>CARD SERIAL NO</Text>
              <Text style={styles.cardSerialValue}>CK-2026-TM6VQG8W</Text>
            </View>
            {isStudent ? (
              <Pressable
                accessibilityRole="button"
                onPress={onOpenMyCard}
                style={({pressed}) => [styles.viewCardBtn, pressed && styles.pressed]}>
                <Text style={styles.viewCardBtnText}>🪪 Open QR Pass ›</Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        {/* Official Campus Notice / Bulletin Banner */}
        <View style={styles.campusBulletinCard}>
          <Text style={styles.bulletinIcon}>📢</Text>
          <View style={styles.bulletinCopy}>
            <Text style={styles.bulletinTitle}>Campus Notice · Central Library &amp; Exchange</Text>
            <Text style={styles.bulletinText}>
              24/7 Silent Study Floor open for exam prep. Peer-to-peer resource borrowing is verified &amp; active.
            </Text>
          </View>
        </View>

        {/* 3 Core Smart Campus Quick Action Utilities */}
        <View style={styles.quickActionsContainer}>
          <Pressable
            accessibilityRole="button"
            onPress={isStudent ? onOpenMyCard : onOpenScan}
            style={({pressed}) => [styles.quickActionTile, pressed && styles.pressed]}>
            <View style={[styles.quickActionIconWrap, {backgroundColor: colors.blueSoft}]}>
              <Text style={styles.quickActionIcon}>{isStudent ? '🪪' : '🛡️'}</Text>
            </View>
            <Text style={styles.quickActionTitle}>{isStudent ? 'Digital ID' : 'Scan ID'}</Text>
            <Text style={styles.quickActionSubtitle}>Live Security QR</Text>
            <View style={[styles.tileBadge, {backgroundColor: colors.successBg}]}>
              <Text style={[styles.tileBadgeText, {color: colors.success}]}>● LIVE</Text>
            </View>
          </Pressable>

          {FEATURES.borrowingLending && isStudent ? (
            <Pressable
              accessibilityRole="button"
              onPress={onOpenBorrow}
              style={({pressed}) => [styles.quickActionTile, pressed && styles.pressed]}>
              <View style={[styles.quickActionIconWrap, {backgroundColor: '#FEF3C7'}]}>
                <Text style={styles.quickActionIcon}>🔄</Text>
              </View>
              <Text style={styles.quickActionTitle}>Borrow &amp; Lend</Text>
              <Text style={styles.quickActionSubtitle}>20 Essentials</Text>
              <View style={[styles.tileBadge, {backgroundColor: '#FEF3C7'}]}>
                <Text style={[styles.tileBadgeText, {color: colors.warning}]}>CAMPUS</Text>
              </View>
            </Pressable>
          ) : null}

          {FEATURES.faceVerification && isStudent ? (
            <Pressable
              accessibilityRole="button"
              onPress={onOpenFace}
              style={({pressed}) => [styles.quickActionTile, pressed && styles.pressed]}>
              <View style={[styles.quickActionIconWrap, {backgroundColor: colors.successBg}]}>
                <Text style={styles.quickActionIcon}>🤳</Text>
              </View>
              <Text style={styles.quickActionTitle}>Face Passkey</Text>
              <Text style={styles.quickActionSubtitle}>Gate Biometrics</Text>
              <View style={[styles.tileBadge, {backgroundColor: colors.blueSoft}]}>
                <Text style={[styles.tileBadgeText, {color: colors.blue}]}>SECURE</Text>
              </View>
            </Pressable>
          ) : null}
        </View>

        {/* Academic & Gate Access Overview (Stats Hub) */}
        <Text style={styles.sectionTitle}>ACADEMIC &amp; CAMPUS OVERVIEW</Text>
        <View style={styles.stats}>
          <View style={styles.statCard}>
            <View style={styles.statTopRow}>
              <Text style={styles.statLabel}>CAMPUS ACCESS</Text>
              <Text style={styles.statIconBadge}>🚪</Text>
            </View>
            <Text style={[styles.statValue, {color: colors.success}]}>Authorized</Text>
            <Text style={styles.statHint}>Main Gate &amp; Central Library</Text>
          </View>

          <View style={styles.statCard}>
            <View style={styles.statTopRow}>
              <Text style={styles.statLabel}>STUDENT STATUS</Text>
              <Text style={styles.statIconBadge}>🎓</Text>
            </View>
            <Text style={styles.statValue}>Enrolled</Text>
            <Text style={styles.statHint}>Semester VI · Good Standing</Text>
          </View>

          <View style={styles.statCard}>
            <View style={styles.statTopRow}>
              <Text style={styles.statLabel}>RESOURCE EXCHANGE</Text>
              <Text style={styles.statIconBadge}>🔄</Text>
            </View>
            <Text style={styles.statValue}>2 Requests</Text>
            <Text style={styles.statHint}>Open on Peer Exchange feed</Text>
          </View>

          <View style={styles.statCard}>
            <View style={styles.statTopRow}>
              <Text style={styles.statLabel}>LIBRARY &amp; LABS</Text>
              <Text style={styles.statIconBadge}>📚</Text>
            </View>
            <Text style={[styles.statValue, {color: colors.blue}]}>Active</Text>
            <Text style={styles.statHint}>Zero outstanding dues</Text>
          </View>
        </View>

        {/* Administration Actions (DeptAdmin / SuperAdmin) */}
        {canReview ? (
          <>
            <Text style={styles.sectionTitle}>ACADEMIC ADMINISTRATION</Text>
            <Pressable
              accessibilityRole="button"
              onPress={onOpenAdmissions}
              style={({pressed}) => [styles.adminCard, pressed && styles.pressed]}>
              <View style={styles.adminCopy}>
                <Text style={styles.adminEyebrow}>ADMISSIONS QUEUE</Text>
                <Text style={styles.adminTitle}>Student Admission Applications</Text>
                <Text style={styles.adminHint}>
                  {pendingAdmissions === undefined
                    ? 'Review new applicant dossiers'
                    : `${pendingAdmissions} pending application${
                        pendingAdmissions === '1' ? '' : 's'
                      }`}
                </Text>
              </View>
              <Text style={styles.adminArrow}>›</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={onOpenStudents}
              style={({pressed}) => [styles.adminCard, pressed && styles.pressed]}>
              <View style={styles.adminCopy}>
                <Text style={styles.adminEyebrow}>STUDENT REGISTRY</Text>
                <Text style={styles.adminTitle}>Enrolled Student Directory</Text>
                <Text style={styles.adminHint}>
                  View official departmental rosters &amp; credentials
                </Text>
              </View>
              <Text style={styles.adminArrow}>›</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={onOpenCardRequests}
              style={({pressed}) => [styles.adminCard, pressed && styles.pressed]}>
              <View style={styles.adminCopy}>
                <Text style={styles.adminEyebrow}>IDENTITY CONTROLS</Text>
                <Text style={styles.adminTitle}>Digital ID Card Lifecycle</Text>
                <Text style={styles.adminHint}>
                  Approve, issue and revoke digital ID credentials
                </Text>
              </View>
              <Text style={styles.adminArrow}>›</Text>
            </Pressable>
          </>
        ) : null}

        {/* Campus Security Actions (SecurityGuard / SuperAdmin) */}
        {canScan && FEATURES.scanId ? (
          <>
            <Text style={styles.sectionTitle}>CAMPUS GATE SECURITY</Text>
            <Pressable
              accessibilityRole="button"
              onPress={onOpenScan}
              style={({pressed}) => [styles.adminCard, pressed && styles.pressed]}>
              <View style={styles.adminCopy}>
                <Text style={styles.adminEyebrow}>GATE ACCESS TERMINAL</Text>
                <Text style={styles.adminTitle}>Scan Student Digital ID</Text>
                <Text style={styles.adminHint}>
                  Verify rotating HMAC QR signature and check clearance
                </Text>
              </View>
              <Text style={styles.adminArrow}>›</Text>
            </Pressable>
          </>
        ) : null}

        {/* Official University Academic & Campus Services Grid */}
        <Text style={styles.sectionTitle}>UNIVERSITY CAMPUS &amp; ACADEMIC SERVICES</Text>
        <View style={styles.uniServicesList}>
          {universityServices.map((service) => (
            <View key={service.code} style={styles.uniServiceCard}>
              <View style={styles.uniServiceLeft}>
                <View style={styles.uniServiceIconBox}>
                  <Text style={styles.uniServiceIcon}>{service.icon}</Text>
                </View>
                <View style={styles.uniServiceTextWrap}>
                  <Text style={styles.uniServiceName}>{service.name}</Text>
                  <Text style={styles.uniServiceDesc}>{service.desc}</Text>
                </View>
              </View>
              <View style={styles.uniServiceBadge}>
                <Text style={styles.uniServiceBadgeText}>{service.badge}</Text>
              </View>
            </View>
          ))}
        </View>

        {/* Detailed Official Student Profile Record */}
        <Text style={styles.sectionTitle}>OFFICIAL STUDENT PROFILE RECORD</Text>
        <View style={styles.accountCard}>
          <Detail label="Student Full Name" value={displayName} />
          <Detail label="University Registration No" value={regNo} />
          <Detail label="Degree Program" value="BS Computer Science (BSCS)" />
          <Detail
            label="Department / Faculty"
            value={departmentName ?? 'Faculty of Computing & Information Tech'}
          />
          <Detail label="Institutional Email" value={user.email ?? '—'} />
          <Detail label="Campus Location" value="University Main Campus" />
          <Detail label="Account System Role" value={user.role} last />
        </View>

        {/* Academic FYP Engineering Showcase Card for Evaluation Panel */}
        <View style={styles.fypShowcaseCard}>
          <View style={styles.fypShowcaseHeader}>
            <Text style={styles.fypShowcaseSeal}>🎓</Text>
            <View>
              <Text style={styles.fypShowcaseTag}>ACADEMIC FYP SHOWCASE</Text>
              <Text style={styles.fypShowcaseTitle}>CampusKey (DUID) Identity Platform</Text>
            </View>
          </View>
          <View style={styles.fypDivider} />
          <View style={styles.fypBodyRow}>
            <Text style={styles.fypAuthorLabel}>ENGINEERED BY:</Text>
            <Text style={styles.fypAuthorName}>Kajal Lohana (Reg: 2380111)</Text>
          </View>
          <View style={styles.fypBodyRow}>
            <Text style={styles.fypAuthorLabel}>PROGRAM:</Text>
            <Text style={styles.fypAuthorValue}>BS Computer Science · Faculty of Computing</Text>
          </View>
          <View style={styles.fypBodyRow}>
            <Text style={styles.fypAuthorLabel}>INSTITUTION:</Text>
            <Text style={styles.fypAuthorValue}>University</Text>
          </View>
          <View style={styles.fypTechPillRow}>
            <View style={styles.fypTechPill}><Text style={styles.fypTechPillText}>ASP.NET Core 8</Text></View>
            <View style={styles.fypTechPill}><Text style={styles.fypTechPillText}>SQL Server 2025</Text></View>
            <View style={styles.fypTechPill}><Text style={styles.fypTechPillText}>Face AI</Text></View>
            <View style={styles.fypTechPill}><Text style={styles.fypTechPillText}>React Native</Text></View>
          </View>
        </View>

        <Text style={styles.footer}>
          CampusKey · Digital University ID (DUID) System{'\n'}
          University · Smart Campus Digital Identity
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#071E4A',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#071E4A',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  headerMenuBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4.5,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  hamburgerBar: {
    width: 20,
    height: 2.2,
    backgroundColor: '#FFFFFF',
    borderRadius: 2,
  },
  headerBrandCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerCrestPill: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#F59E0B',
  },
  headerCrestLetter: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 15,
  },
  headerBrandTextWrap: {
    gap: 1,
  },
  headerUniName: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  headerCampusName: {
    color: colors.sky,
    fontSize: 10,
    fontWeight: '600',
  },
  headerRightBadge: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatarBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatarBadgeText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
  },
  headerOnlineDot: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: '#10B981',
    borderWidth: 1.5,
    borderColor: '#071E4A',
  },
  pressed: {
    opacity: 0.7,
  },
  scroll: {
    flex: 1,
    backgroundColor: '#F4F7FC',
  },
  content: {
    padding: 16,
    paddingBottom: 36,
    gap: 14,
  },
  termBannerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
  },
  termBadgePill: {
    backgroundColor: '#EDF3FE',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D4E2FC',
  },
  termBadgeText: {
    color: colors.blueDark,
    fontSize: 11,
    fontWeight: '800',
  },
  facultyBadgeText: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '600',
  },
  greetingContainer: {
    gap: 2,
  },
  greetingEyebrow: {
    color: colors.blue,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  greetingTitle: {
    color: '#071E4A',
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  verifiedCheckBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifiedCheckText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
  },
  dashboardError: {
    backgroundColor: colors.dangerBg,
    color: colors.danger,
    borderRadius: 10,
    padding: 11,
    fontSize: 13,
    lineHeight: 19,
  },
  idCard: {
    backgroundColor: '#0A2558',
    borderRadius: 20,
    padding: 18,
    minHeight: 220,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.18)',
    shadowColor: '#071E4A',
    shadowOffset: {width: 0, height: 8},
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 10,
    gap: 12,
  },
  cardWatermarkCircle: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    right: -80,
    top: -90,
    backgroundColor: 'rgba(29, 95, 224, 0.22)',
  },
  cardTopBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardSealContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardGoldEmblem: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#F59E0B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardGoldEmblemText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 12,
  },
  cardUniTitle: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  cardSubTitle: {
    color: colors.sky,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  cardStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(16, 185, 129, 0.22)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.4)',
  },
  cardStatusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  cardStatusText: {
    color: '#10B981',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  cardMiddleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  studentPhotoFrame: {
    width: 72,
    height: 84,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 2,
    borderColor: '#F59E0B',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  studentPhotoInitials: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '900',
  },
  studentPhotoBadge: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(10, 42, 102, 0.85)',
    paddingVertical: 2,
    alignItems: 'center',
  },
  studentPhotoBadgeText: {
    color: '#F59E0B',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  cardStudentInfo: {
    flex: 1,
    gap: 2,
  },
  cardName: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  cardFieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardFieldLabel: {
    color: colors.sky,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  cardFieldValue: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  securityStrip: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 6,
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  securityStripPattern: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },
  securityStripText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 8.5,
    fontWeight: '800',
    letterSpacing: 1.1,
    textAlign: 'center',
  },
  cardBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardSerialLabel: {
    color: colors.sky,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  cardSerialValue: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  viewCardBtn: {
    backgroundColor: '#F59E0B',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  viewCardBtnText: {
    color: '#071E4A',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  campusBulletinCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 1},
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  bulletinIcon: {
    fontSize: 18,
    marginTop: 1,
  },
  bulletinCopy: {
    flex: 1,
    gap: 2,
  },
  bulletinTitle: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '800',
  },
  bulletinText: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 15,
  },
  quickActionsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  quickActionTile: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 4,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  quickActionIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  quickActionIcon: {
    fontSize: 22,
  },
  quickActionTitle: {
    color: '#071E4A',
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
  },
  quickActionSubtitle: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '500',
    textAlign: 'center',
  },
  tileBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
    marginTop: 4,
  },
  tileBadgeText: {
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  sectionTitle: {
    color: '#071E4A',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.9,
    marginTop: 6,
  },
  stats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statCard: {
    flexBasis: '48%',
    flexGrow: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 13,
    gap: 4,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 1},
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  statTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statLabel: {
    color: colors.muted,
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  statIconBadge: {
    fontSize: 14,
  },
  statValue: {
    color: '#071E4A',
    fontSize: 18,
    fontWeight: '900',
  },
  statHint: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 14,
  },
  adminCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 14,
  },
  adminCopy: {
    flex: 1,
    gap: 2,
  },
  adminEyebrow: {
    color: colors.blue,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  adminTitle: {
    color: '#071E4A',
    fontSize: 15,
    fontWeight: '800',
  },
  adminHint: {
    color: colors.muted,
    fontSize: 11,
  },
  adminArrow: {
    color: colors.muted,
    fontSize: 22,
    fontWeight: '700',
  },
  uniServicesList: {
    gap: 8,
  },
  uniServiceCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 12,
    gap: 10,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 1},
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  uniServiceLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  uniServiceIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  uniServiceIcon: {
    fontSize: 18,
  },
  uniServiceTextWrap: {
    flex: 1,
    gap: 2,
  },
  uniServiceName: {
    color: '#071E4A',
    fontSize: 13,
    fontWeight: '800',
  },
  uniServiceDesc: {
    color: colors.muted,
    fontSize: 10.5,
    lineHeight: 14,
  },
  uniServiceBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    alignSelf: 'center',
  },
  uniServiceBadgeText: {
    color: colors.muted,
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  accountCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 14,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 12,
  },
  detailDivider: {
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  detailLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  detailValue: {
    color: '#071E4A',
    fontSize: 12.5,
    fontWeight: '700',
    flexShrink: 1,
    textAlign: 'right',
  },
  footer: {
    color: colors.muted,
    fontSize: 10.5,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 8,
    lineHeight: 15,
  },
  fypShowcaseCard: {
    backgroundColor: '#0A2A66',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    shadowColor: '#0A2A66',
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
    marginTop: 12,
  },
  fypShowcaseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  fypShowcaseSeal: {
    fontSize: 22,
  },
  fypShowcaseTag: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#FCD34D',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  fypShowcaseTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  fypDivider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    marginVertical: 10,
  },
  fypBodyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 3,
  },
  fypAuthorLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#93C5FD',
    letterSpacing: 0.5,
  },
  fypAuthorName: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  fypAuthorValue: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#E2E8F0',
  },
  fypTechPillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  fypTechPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 0.8,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  fypTechPillText: {
    fontSize: 8.5,
    fontWeight: '700',
    color: '#93C5FD',
    letterSpacing: 0.3,
  },
});
