import {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {api} from '../api/client';
import CredentialsModal from '../components/CredentialsModal';
import PrimaryButton from '../components/PrimaryButton';
import ScreenHeader from '../components/ScreenHeader';
import {colors} from '../theme';

const TABS = ['Pending', 'Approved', 'Rejected', 'All'];

const badgePalette = {
  Pending: {backgroundColor: colors.warningBg, color: colors.warning},
  Approved: {backgroundColor: colors.successBg, color: colors.success},
  Rejected: {backgroundColor: colors.dangerBg, color: colors.danger},
};

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString();
}

function StatusBadge({status}) {
  const palette = badgePalette[status] ?? {
    backgroundColor: colors.bg,
    color: colors.muted,
  };

  return (
    <View style={[styles.badge, {backgroundColor: palette.backgroundColor}]}>
      <Text style={[styles.badgeText, {color: palette.color}]}>{status}</Text>
    </View>
  );
}

export default function AdmissionsScreen({onBack}) {
  const [status, setStatus] = useState('Pending');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [approval, setApproval] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [rejecting, setRejecting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await api.listAdmissions(
        status === 'All' ? null : status,
      );
      setRows(list);
    } catch (err) {
      setError(err.message);
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    load();
  }, [load]);

  function confirmApprove(application) {
    Alert.alert(
      'Approve application?',
      `Create a student account for ${application.fullName}? A one-time temporary password will be generated.`,
      [
        {text: 'Cancel', style: 'cancel'},
        {text: 'Approve', onPress: () => approve(application)},
      ],
    );
  }

  async function approve(application) {
    setBusyId(application.id);
    setError('');
    try {
      const result = await api.approveAdmission(application.id);
      setApproval(result);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  function openReject(application) {
    setRejectTarget(application);
    setRejectReason('');
    setRejectError('');
  }

  async function submitRejection() {
    if (!rejectTarget || rejecting) return;

    const reason = rejectReason.trim();
    if (reason.length < 5) {
      setRejectError('Give a reason of at least 5 characters.');
      return;
    }

    setRejecting(true);
    setRejectError('');
    try {
      await api.rejectAdmission(rejectTarget.id, reason);
      setRejectTarget(null);
      setRejectReason('');
      await load();
    } catch (err) {
      setRejectError(err.message);
    } finally {
      setRejecting(false);
    }
  }

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Admissions"
        onBack={onBack}
        right={
          <Pressable
            accessibilityRole="button"
            disabled={loading}
            hitSlop={10}
            onPress={load}
            style={({pressed}) => pressed && styles.pressed}>
            <Text style={[styles.refresh, loading && styles.refreshDisabled]}>
              Refresh
            </Text>
          </Pressable>
        }
      />

      <View style={styles.tabs}>
        {TABS.map((tab) => {
          const active = tab === status;
          return (
            <Pressable
              key={tab}
              accessibilityRole="tab"
              accessibilityState={{selected: active}}
              onPress={() => setStatus(tab)}
              style={[styles.tab, active && styles.tabActive]}>
              <Text style={[styles.tabText, active && styles.tabTextActive]}>
                {tab}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.scope}>
          Department Admins see their own department. Super Admins see every
          department.
        </Text>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        {loading ? (
          <View style={styles.empty}>
            <ActivityIndicator color={colors.blue} />
            <Text style={styles.muted}>Loading applications…</Text>
          </View>
        ) : rows.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.muted}>
              No {status === 'All' ? '' : status.toLowerCase()} applications.
            </Text>
          </View>
        ) : (
          rows.map((application) => (
            <View key={application.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={styles.cardIdentity}>
                  <Text style={styles.name}>{application.fullName}</Text>
                  <Text style={styles.regNo}>{application.regNo}</Text>
                </View>
                <StatusBadge status={application.status} />
              </View>

              <Text style={styles.meta}>
                {application.departmentName ?? 'No department'} ·{' '}
                {application.program ?? 'No program'}
                {application.batch ? ` · ${application.batch}` : ''}
              </Text>
              <Text style={styles.meta}>
                Submitted {formatDate(application.submittedAtUtc)}
              </Text>
              {application.email ? (
                <Text style={styles.meta}>{application.email}</Text>
              ) : null}
              {application.rejectionReason ? (
                <Text style={styles.rejection}>
                  {application.rejectionReason}
                </Text>
              ) : null}

              {application.status === 'Pending' ? (
                <View style={styles.actions}>
                  <PrimaryButton
                    title="Approve"
                    busy={busyId === application.id}
                    onPress={() => confirmApprove(application)}
                    style={styles.action}
                  />
                  <PrimaryButton
                    title="Reject"
                    variant="danger"
                    disabled={busyId === application.id}
                    onPress={() => openReject(application)}
                    style={styles.action}
                  />
                </View>
              ) : null}
            </View>
          ))
        )}
      </ScrollView>

      <CredentialsModal
        visible={Boolean(approval)}
        fullName={approval?.application.fullName}
        email={approval?.application.email}
        emailSent={approval?.emailSent}
        username={approval?.username}
        temporaryPassword={approval?.temporaryPassword}
        onClose={() => setApproval(null)}
      />

      {rejectTarget ? (
        <Modal
          animationType="fade"
          onRequestClose={() => setRejectTarget(null)}
          transparent
          visible>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.backdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>
                Reject {rejectTarget.fullName}?
              </Text>
              <Text style={styles.muted}>
                The reason is visible to the applicant.
              </Text>
              {rejectError ? (
                <Text style={styles.error}>{rejectError}</Text>
              ) : null}

              <TextInput
                autoFocus
                multiline
                maxLength={512}
                onChangeText={setRejectReason}
                placeholder="Reason for rejection"
                placeholderTextColor={colors.muted}
                style={styles.reasonInput}
                value={rejectReason}
              />

              <PrimaryButton
                title="Reject application"
                variant="danger"
                busy={rejecting}
                onPress={submitRejection}
              />
              <PrimaryButton
                title="Cancel"
                variant="ghost"
                disabled={rejecting}
                onPress={() => setRejectTarget(null)}
              />
            </View>
          </KeyboardAvoidingView>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  refresh: {
    color: colors.sky,
    fontSize: 13,
    fontWeight: '700',
  },
  refreshDisabled: {
    opacity: 0.45,
  },
  pressed: {
    opacity: 0.65,
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: colors.blue,
  },
  tabText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  tabTextActive: {
    color: colors.blue,
    fontWeight: '800',
  },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 12,
  },
  scope: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    padding: 15,
    gap: 7,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardIdentity: {
    flex: 1,
    gap: 2,
  },
  name: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  regNo: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  meta: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  rejection: {
    backgroundColor: colors.dangerBg,
    color: colors.danger,
    borderRadius: 8,
    padding: 9,
    fontSize: 12,
    lineHeight: 17,
  },
  badge: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  actions: {
    flexDirection: 'row',
    gap: 9,
    marginTop: 4,
  },
  action: {
    flex: 1,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: 48,
    gap: 10,
  },
  muted: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  error: {
    backgroundColor: colors.dangerBg,
    color: colors.danger,
    borderRadius: 10,
    padding: 11,
    fontSize: 13,
    lineHeight: 19,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.62)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 18,
    gap: 13,
  },
  modalTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
  },
  reasonInput: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 11,
    minHeight: 100,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.text,
    fontSize: 14,
    textAlignVertical: 'top',
  },
});
