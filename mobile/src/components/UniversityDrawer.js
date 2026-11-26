import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {colors} from '../theme';
import {FEATURES} from '../features';

const REVIEWER_ROLES = ['DepartmentAdmin', 'SuperAdmin'];
const SCANNER_ROLES = ['SecurityGuard', 'SuperAdmin'];

function initials(name) {
  if (!name) return 'U';
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

function timeAgo(value) {
  if (!value) return '';
  const minutes = Math.floor((Date.now() - new Date(value).getTime()) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export default function UniversityDrawer({
  visible,
  onClose,
  user,
  departmentName,
  activity = [],
  onSignOut,
  onNavigate,
  currentRoute = 'home',
}) {
  if (!user) return null;

  const isStudent = user.role === 'Student';
  const canReview = REVIEWER_ROLES.includes(user.role);
  const canScan = SCANNER_ROLES.includes(user.role);
  const displayName = user.fullName ?? user.username;
  const regNo = user.studentProfile?.regNo ?? user.username;
  const program =
    user.studentProfile?.program ??
    (isStudent ? 'BS Computer Science (BSCS)' : user.role);
  const semester = user.studentProfile?.semester
    ? `Semester ${user.studentProfile.semester}`
    : 'Semester VI';
  const batch = user.studentProfile?.batch
    ? `Batch ${user.studentProfile.batch}`
    : 'Batch 2023 - 2027';
  const dept =
    departmentName ??
    (isStudent ? 'Faculty of Computing & Engineering' : 'University Administration');

  function handleNavigate(route) {
    if (onNavigate) {
      onNavigate(route);
    }
    onClose();
  }

  function handleSignOutPress() {
    if (onSignOut) {
      onSignOut();
    }
    onClose();
  }

  return (
    <Modal
      animationType="fade"
      transparent
      visible={visible}
      onRequestClose={onClose}>
      <View style={styles.overlay}>
        {/* Backdrop to dismiss */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close navigation menu"
          onPress={onClose}
          style={styles.backdrop}
        />

        {/* Drawer Content */}
        <SafeAreaView style={styles.drawerSheet} edges={['top', 'bottom']}>
          {/* Institutional Crest Header */}
          <View style={styles.drawerHeader}>
            <View style={styles.uniBadgeRow}>
              <View style={styles.crestBadge}>
                <Text style={styles.crestText}>U</Text>
              </View>
              <View style={styles.headerTitleBlock}>
                <Text style={styles.uniTitle}>UNIVERSITY</Text>
                <Text style={styles.uniSubtitle}>Smart Campus Identity Portal</Text>
                <Text style={styles.uniFacultyBadge}>Computing &amp; Engineering Sciences</Text>
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close menu"
              hitSlop={12}
              onPress={onClose}
              style={({pressed}) => [styles.closeBtn, pressed && styles.pressed]}>
              <Text style={styles.closeBtnText}>✕</Text>
            </Pressable>
          </View>

          <ScrollView
            style={styles.drawerScroll}
            contentContainerStyle={styles.drawerContent}
            showsVerticalScrollIndicator={false}>
            {/* Student Dossier / Official ID Card */}
            <View style={styles.profileCard}>
              <View style={styles.profileCardTop}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{initials(displayName)}</Text>
                </View>
                <View style={styles.profileMeta}>
                  <Text style={styles.studentName} numberOfLines={1}>
                    {displayName}
                  </Text>
                  <Text style={styles.regBadge}>REG NO: {regNo}</Text>
                  <View style={styles.statusPill}>
                    <View style={styles.onlineDot} />
                    <Text style={styles.statusPillText}>
                      {isStudent ? 'REGULAR ENROLLED' : user.role.toUpperCase()}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Official Academic Information Grid */}
              <View style={styles.detailsGrid}>
                <View style={styles.detailItem}>
                  <Text style={styles.detailItemLabel}>PROGRAM &amp; DEGREE</Text>
                  <Text style={styles.detailItemValue} numberOfLines={1}>
                    {program}
                  </Text>
                </View>
                <View style={styles.detailItem}>
                  <Text style={styles.detailItemLabel}>DEPARTMENT / FACULTY</Text>
                  <Text style={styles.detailItemValue} numberOfLines={1}>
                    {dept}
                  </Text>
                </View>
                {isStudent ? (
                  <View style={styles.detailItemRow}>
                    <View style={[styles.detailItem, {flex: 1}]}>
                      <Text style={styles.detailItemLabel}>TERM / SEMESTER</Text>
                      <Text style={styles.detailItemValue}>{semester}</Text>
                    </View>
                    <View style={[styles.detailItem, {flex: 1}]}>
                      <Text style={styles.detailItemLabel}>ACADEMIC BATCH</Text>
                      <Text style={styles.detailItemValue}>{batch}</Text>
                    </View>
                  </View>
                ) : null}
                <View style={styles.detailItem}>
                  <Text style={styles.detailItemLabel}>INSTITUTIONAL EMAIL</Text>
                  <Text style={styles.detailItemValue} numberOfLines={1}>
                    {user.email ?? `${user.username}@university.edu`}
                  </Text>
                </View>
                <View style={styles.detailItemRow}>
                  <View style={[styles.detailItem, {flex: 1}]}>
                    <Text style={styles.detailItemLabel}>ACADEMIC STANDING</Text>
                    <Text style={[styles.detailItemValue, {color: colors.success}]}>
                      ● Good Standing
                    </Text>
                  </View>
                  <View style={[styles.detailItem, {flex: 1}]}>
                    <Text style={styles.detailItemLabel}>DIGITAL CARD</Text>
                    <Text style={[styles.detailItemValue, {color: colors.blue}]}>
                      ● Valid (2027)
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Recent Campus Activity (Moved from front page) */}
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.navSectionHeading}>RECENT CAMPUS ACTIVITY</Text>
              <View style={styles.livePulseDot} />
            </View>
            <View style={styles.activityBox}>
              {activity && activity.length > 0 ? (
                activity.slice(0, 5).map((entry, index) => (
                  <View
                    key={`${entry.createdAtUtc}-${index}`}
                    style={[
                      styles.activityRow,
                      index !== Math.min(activity.length, 5) - 1 &&
                        styles.activityDivider,
                    ]}>
                    <View style={styles.activityDot} />
                    <View style={styles.activityCopy}>
                      <Text style={styles.activityLabel} numberOfLines={1}>
                        {entry.label}
                      </Text>
                      <Text style={styles.activityMeta}>
                        {entry.actor ?? 'CampusKey'} ·{' '}
                        {timeAgo(entry.createdAtUtc)}
                      </Text>
                    </View>
                  </View>
                ))
              ) : (
                <Text style={styles.activityEmpty}>
                  No campus activity recorded yet.
                </Text>
              )}
            </View>

            {/* Campus Identity & Services */}
            <Text style={styles.navSectionHeading}>CAMPUS SERVICES</Text>

            <Pressable
              accessibilityRole="button"
              onPress={() => handleNavigate('home')}
              style={({pressed}) => [
                styles.navItem,
                currentRoute === 'home' && styles.navItemActive,
                pressed && styles.pressed,
              ]}>
              <View style={[styles.navIconBox, {backgroundColor: colors.blueSoft}]}>
                <Text style={styles.navItemIcon}>🏛️</Text>
              </View>
              <View style={styles.navItemCopy}>
                <Text
                  style={[
                    styles.navItemTitle,
                    currentRoute === 'home' && styles.navItemTitleActive,
                  ]}>
                  University Dashboard
                </Text>
                <Text style={styles.navItemSubtitle}>
                  Campus overview &amp; academic portal
                </Text>
              </View>
              <Text style={styles.navItemArrow}>›</Text>
            </Pressable>

            {isStudent ? (
              <>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => handleNavigate('my-card')}
                  style={({pressed}) => [
                    styles.navItem,
                    currentRoute === 'my-card' && styles.navItemActive,
                    pressed && styles.pressed,
                  ]}>
                  <View style={[styles.navIconBox, {backgroundColor: '#EDF3FE'}]}>
                    <Text style={styles.navItemIcon}>🪪</Text>
                  </View>
                  <View style={styles.navItemCopy}>
                    <Text
                      style={[
                        styles.navItemTitle,
                        currentRoute === 'my-card' && styles.navItemTitleActive,
                      ]}>
                      Digital Student ID Card
                    </Text>
                    <Text style={styles.navItemSubtitle}>
                      Rotating 60s cryptographic QR
                    </Text>
                  </View>
                  <View style={styles.liveChip}>
                    <Text style={styles.liveChipText}>ACTIVE</Text>
                  </View>
                </Pressable>

                {FEATURES.borrowingLending ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => handleNavigate('borrow')}
                    style={({pressed}) => [
                      styles.navItem,
                      currentRoute === 'borrow' && styles.navItemActive,
                      pressed && styles.pressed,
                    ]}>
                    <View style={[styles.navIconBox, {backgroundColor: '#FEF3C7'}]}>
                      <Text style={styles.navItemIcon}>🔄</Text>
                    </View>
                    <View style={styles.navItemCopy}>
                      <Text
                        style={[
                          styles.navItemTitle,
                          currentRoute === 'borrow' && styles.navItemTitleActive,
                        ]}>
                        Resource Exchange
                      </Text>
                      <Text style={styles.navItemSubtitle}>
                        20 university &amp; library essentials
                      </Text>
                    </View>
                    <Text style={styles.navItemArrow}>›</Text>
                  </Pressable>
                ) : null}

                {FEATURES.faceVerification ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => handleNavigate('face')}
                    style={({pressed}) => [
                      styles.navItem,
                      currentRoute === 'face' && styles.navItemActive,
                      pressed && styles.pressed,
                    ]}>
                    <View style={[styles.navIconBox, {backgroundColor: colors.successBg}]}>
                      <Text style={styles.navItemIcon}>🤳</Text>
                    </View>
                    <View style={styles.navItemCopy}>
                      <Text
                        style={[
                          styles.navItemTitle,
                          currentRoute === 'face' && styles.navItemTitleActive,
                        ]}>
                        Biometric Identity
                      </Text>
                      <Text style={styles.navItemSubtitle}>
                        Face passkey &amp; liveness check
                      </Text>
                    </View>
                    <Text style={styles.navItemArrow}>›</Text>
                  </Pressable>
                ) : null}
              </>
            ) : null}

            {canReview ? (
              <>
                <Text style={styles.navSectionHeading}>ACADEMIC ADMINISTRATION</Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => handleNavigate('admissions')}
                  style={({pressed}) => [
                    styles.navItem,
                    pressed && styles.pressed,
                  ]}>
                  <View style={[styles.navIconBox, {backgroundColor: '#EEF2FF'}]}>
                    <Text style={styles.navItemIcon}>📋</Text>
                  </View>
                  <View style={styles.navItemCopy}>
                    <Text style={styles.navItemTitle}>Admissions Review</Text>
                    <Text style={styles.navItemSubtitle}>
                      Student applications queue
                    </Text>
                  </View>
                  <Text style={styles.navItemArrow}>›</Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  onPress={() => handleNavigate('students')}
                  style={({pressed}) => [
                    styles.navItem,
                    pressed && styles.pressed,
                  ]}>
                  <View style={[styles.navIconBox, {backgroundColor: '#F0FDF4'}]}>
                    <Text style={styles.navItemIcon}>👥</Text>
                  </View>
                  <View style={styles.navItemCopy}>
                    <Text style={styles.navItemTitle}>Enrolled Students</Text>
                    <Text style={styles.navItemSubtitle}>
                      Direct admission &amp; roster
                    </Text>
                  </View>
                  <Text style={styles.navItemArrow}>›</Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  onPress={() => handleNavigate('card-requests')}
                  style={({pressed}) => [
                    styles.navItem,
                    pressed && styles.pressed,
                  ]}>
                  <View style={[styles.navIconBox, {backgroundColor: '#FEF9C3'}]}>
                    <Text style={styles.navItemIcon}>💳</Text>
                  </View>
                  <View style={styles.navItemCopy}>
                    <Text style={styles.navItemTitle}>Card Approvals</Text>
                    <Text style={styles.navItemSubtitle}>
                      Card lifecycle &amp; revocations
                    </Text>
                  </View>
                  <Text style={styles.navItemArrow}>›</Text>
                </Pressable>
              </>
            ) : null}

            {canScan && FEATURES.scanId ? (
              <>
                <Text style={styles.navSectionHeading}>CAMPUS SECURITY</Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => handleNavigate('scan')}
                  style={({pressed}) => [
                    styles.navItem,
                    pressed && styles.pressed,
                  ]}>
                  <View style={[styles.navIconBox, {backgroundColor: '#FDECEA'}]}>
                    <Text style={styles.navItemIcon}>🛡️</Text>
                  </View>
                  <View style={styles.navItemCopy}>
                    <Text style={styles.navItemTitle}>Gate QR Verification</Text>
                    <Text style={styles.navItemSubtitle}>
                      Security guard terminal
                    </Text>
                  </View>
                  <Text style={styles.navItemArrow}>›</Text>
                </Pressable>
              </>
            ) : null}

            {/* University Helpdesk & Support */}
            <Text style={styles.navSectionHeading}>CAMPUS HELPDESK &amp; DISPATCH</Text>
            <View style={styles.helpdeskCard}>
              <View style={styles.helpdeskRow}>
                <Text style={styles.helpdeskIcon}>🏛️</Text>
                <View style={{flex: 1}}>
                  <Text style={styles.helpdeskTitle}>Main Campus Registrar</Text>
                  <Text style={styles.helpdeskText}>
                    University Main Campus · Administration Block
                  </Text>
                </View>
              </View>
              <View style={styles.helpdeskDivider} />
              <View style={styles.helpdeskRow}>
                <Text style={styles.helpdeskIcon}>📞</Text>
                <View style={{flex: 1}}>
                  <Text style={styles.helpdeskTitle}>Campus Security &amp; IT Helpline</Text>
                  <Text style={styles.helpdeskText}>
                    +1 (800) 555-0199 · Ext 104 / 105
                  </Text>
                </View>
              </View>
            </View>
          </ScrollView>

          {/* Bottom Fixed Sign Out Section */}
          <View style={styles.drawerFooter}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Sign out of student account"
              onPress={handleSignOutPress}
              style={({pressed}) => [
                styles.signOutBtn,
                pressed && styles.signOutPressed,
              ]}>
              <Text style={styles.signOutBtnIcon}>🚪</Text>
              <Text style={styles.signOutBtnText}>Sign Out of CampusKey</Text>
            </Pressable>

            <View style={styles.footerNoteRow}>
              <Text style={styles.versionText}>
                CampusKey · University Edition · v1.4.0
              </Text>
              <Text style={styles.secureText}>🔒 TLS Encrypted</Text>
            </View>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(7, 30, 74, 0.7)',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  drawerSheet: {
    width: '86%',
    maxWidth: 375,
    height: '100%',
    backgroundColor: colors.bg,
    shadowColor: '#000',
    shadowOffset: {width: 6, height: 0},
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 24,
  },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.navy,
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.12)',
  },
  uniBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  crestBadge: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#F59E0B',
  },
  crestText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 18,
    letterSpacing: 0.5,
  },
  headerTitleBlock: {
    flex: 1,
    gap: 1,
  },
  uniTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  uniSubtitle: {
    color: colors.sky,
    fontSize: 11,
    fontWeight: '600',
  },
  uniFacultyBadge: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: 9,
    fontWeight: '500',
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  closeBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  drawerScroll: {
    flex: 1,
  },
  drawerContent: {
    padding: 16,
    gap: 12,
    paddingBottom: 20,
  },
  profileCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 14,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  profileCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.blue,
  },
  avatarText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 22,
  },
  profileMeta: {
    flex: 1,
    gap: 3,
  },
  studentName: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '900',
  },
  regBadge: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.successBg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    alignSelf: 'flex-start',
    marginTop: 2,
  },
  onlineDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.success,
  },
  statusPillText: {
    color: colors.success,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  detailsGrid: {
    backgroundColor: colors.bg,
    borderRadius: 12,
    padding: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: colors.lineSoft,
  },
  detailItem: {
    gap: 2,
  },
  detailItemRow: {
    flexDirection: 'row',
    gap: 12,
  },
  detailItemLabel: {
    color: colors.muted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  detailItemValue: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingHorizontal: 4,
  },
  navSectionHeading: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.9,
    marginBottom: 2,
  },
  livePulseDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#10B981',
  },
  activityBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 10,
  },
  activityDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.lineSoft,
  },
  activityDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    marginTop: 5,
    backgroundColor: colors.blue,
  },
  activityCopy: {
    flex: 1,
    gap: 2,
  },
  activityLabel: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 16,
  },
  activityMeta: {
    color: colors.muted,
    fontSize: 11,
  },
  activityEmpty: {
    color: colors.muted,
    fontSize: 12,
    paddingVertical: 14,
    textAlign: 'center',
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 12,
  },
  navItemActive: {
    borderColor: colors.blue,
    backgroundColor: colors.blueSoft,
  },
  navIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navItemIcon: {
    fontSize: 18,
  },
  navItemCopy: {
    flex: 1,
    gap: 2,
  },
  navItemTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
  },
  navItemTitleActive: {
    color: colors.blueDark,
    fontWeight: '900',
  },
  navItemSubtitle: {
    color: colors.muted,
    fontSize: 11,
  },
  navItemArrow: {
    color: colors.muted,
    fontSize: 18,
    fontWeight: '700',
  },
  liveChip: {
    backgroundColor: colors.successBg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  liveChipText: {
    color: colors.success,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  helpdeskCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 10,
  },
  helpdeskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  helpdeskIcon: {
    fontSize: 18,
  },
  helpdeskTitle: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '800',
  },
  helpdeskText: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 1,
  },
  helpdeskDivider: {
    height: 1,
    backgroundColor: colors.lineSoft,
  },
  drawerFooter: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    gap: 10,
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.dangerBg,
    borderRadius: 14,
    paddingVertical: 14,
    borderWidth: 1.5,
    borderColor: colors.danger,
  },
  signOutPressed: {
    opacity: 0.8,
  },
  signOutBtnIcon: {
    fontSize: 18,
  },
  signOutBtnText: {
    color: colors.danger,
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  footerNoteRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  versionText: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '500',
  },
  secureText: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.7,
  },
});
