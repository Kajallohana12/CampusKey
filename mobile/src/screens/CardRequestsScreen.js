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
import Badge from '../components/Badge';
import PrimaryButton from '../components/PrimaryButton';
import ScreenHeader from '../components/ScreenHeader';
import {colors} from '../theme';

const TABS = ['Pending', 'Approved', 'Rejected', 'All'];

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString();
}

export default function CardRequestsScreen({onBack}) {
  const [status, setStatus] = useState('Pending');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [reasonTarget, setReasonTarget] = useState(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await api.listCardRequests(
        status === 'All' ? null : status,
      );
      setRows(Array.isArray(list) ? list : []);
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

  function confirmApprove(request) {
    Alert.alert(
      'Issue digital card?',
      `Approve ${request.studentName} (${request.regNo}) and issue an active CampusKey card with a four-year validity?`,
      [
        {text: 'Cancel', style: 'cancel'},
        {text: 'Approve', onPress: () => approve(request)},
      ],
    );
  }

  async function approve(request) {
    setBusyId(request.id);
    setError('');
    try {
      const result = await api.approveCardRequest(request.id);
      Alert.alert(
        'Card issued',
        `Card ${result.card?.cardNumber ?? ''} is active. ${
          request.studentName
        } can now display the rotating QR on web and mobile.`,
      );
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  function openReason(request, mode) {
    setReasonTarget({request, mode});
    setReason('');
    setReasonError('');
  }

  function closeReason() {
    if (saving) return;
    setReasonTarget(null);
    setReason('');
    setReasonError('');
  }

  async function submitReason() {
    if (!reasonTarget || saving) return;

    const text = reason.trim();
    if (text.length < 5) {
      setReasonError('Enter a reason of at least 5 characters.');
      return;
    }

    const {request, mode} = reasonTarget;
    setSaving(true);
    setReasonError('');
    try {
      if (mode === 'reject') {
        await api.rejectCardRequest(request.id, text);
      } else {
        await api.revokeCard(request.card.id, text);
      }
      setReasonTarget(null);
      setReason('');
      Alert.alert(
        mode === 'reject' ? 'Request rejected' : 'Card revoked',
        mode === 'reject'
          ? `${request.studentName} can see the reason and apply again after resolving it.`
          : `${request.card.cardNumber} can no longer be used for QR verification.`,
      );
      await load();
    } catch (err) {
      setReasonError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Card requests"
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
        {TABS.map(tab => {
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
          Approving a request issues the card immediately. Department Admins see
          their own department; Super Admins see every department.
        </Text>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        {loading ? (
          <View style={styles.empty}>
            <ActivityIndicator color={colors.blue} />
            <Text style={styles.muted}>Loading card requests…</Text>
          </View>
        ) : rows.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.muted}>
              No {status === 'All' ? '' : status.toLowerCase()} card requests.
            </Text>
          </View>
        ) : (
          rows.map(request => (
            <View key={request.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={styles.identity}>
                  <Text style={styles.name}>{request.studentName}</Text>
                  <Text style={styles.regNo}>{request.regNo}</Text>
                </View>
                <View style={styles.badges}>
                  <Badge status={request.status} />
                  {request.card ? <Badge status={request.card.status} /> : null}
                </View>
              </View>

              <Text style={styles.meta}>
                {request.departmentName ?? 'No department'} · Requested{' '}
                {formatDate(request.requestedAtUtc)}
              </Text>

              {request.card ? (
                <View style={styles.cardNumberBox}>
                  <Text style={styles.cardNumberLabel}>Card number</Text>
                  <Text selectable style={styles.cardNumber}>
                    {request.card.cardNumber}
                  </Text>
                  <Text style={styles.meta}>
                    Valid through {formatDate(request.card.expiresAtUtc)}
                  </Text>
                </View>
              ) : null}

              {request.rejectionReason ? (
                <Text style={styles.rejection}>
                  {request.rejectionReason}
                </Text>
              ) : null}

              {request.status === 'Pending' ? (
                <View style={styles.actions}>
                  <PrimaryButton
                    title="Approve"
                    busy={busyId === request.id}
                    onPress={() => confirmApprove(request)}
                    style={styles.action}
                  />
                  <PrimaryButton
                    title="Reject"
                    variant="danger"
                    disabled={busyId === request.id}
                    onPress={() => openReason(request, 'reject')}
                    style={styles.action}
                  />
                </View>
              ) : null}

              {request.status === 'Approved' &&
              request.card?.status === 'Active' ? (
                <PrimaryButton
                  title="Revoke card"
                  variant="danger"
                  disabled={busyId === request.id}
                  onPress={() => openReason(request, 'revoke')}
                />
              ) : null}
            </View>
          ))
        )}
      </ScrollView>

      {reasonTarget ? (
        <Modal
          animationType="fade"
          onRequestClose={closeReason}
          transparent
          visible>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.backdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>
                {reasonTarget.mode === 'reject'
                  ? `Reject ${reasonTarget.request.studentName}?`
                  : `Revoke ${reasonTarget.request.card.cardNumber}?`}
              </Text>
              <Text style={styles.muted}>
                {reasonTarget.mode === 'reject'
                  ? 'The reason is visible to the student, who can apply again after resolving it.'
                  : 'The current QR stops working immediately. The student can apply for a replacement after the department resolves the issue.'}
              </Text>

              {reasonError ? (
                <Text style={styles.error}>{reasonError}</Text>
              ) : null}

              <TextInput
                autoFocus
                multiline
                maxLength={512}
                onChangeText={setReason}
                placeholder={
                  reasonTarget.mode === 'reject'
                    ? 'Reason for rejection'
                    : 'Reason for revoking the card'
                }
                placeholderTextColor={colors.muted}
                style={styles.reasonInput}
                value={reason}
              />

              <PrimaryButton
                title={
                  reasonTarget.mode === 'reject'
                    ? 'Reject request'
                    : 'Revoke card'
                }
                variant="danger"
                busy={saving}
                onPress={submitReason}
              />
              <PrimaryButton
                title="Cancel"
                variant="ghost"
                disabled={saving}
                onPress={closeReason}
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
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  tab: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
    backgroundColor: '#ffffff',
  },
  tabActive: {
    backgroundColor: colors.navy,
    borderColor: colors.navy,
  },
  tabText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
  },
  tabTextActive: {
    color: '#ffffff',
  },
  content: {
    padding: 20,
    paddingBottom: 40,
    gap: 14,
  },
  scope: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  error: {
    backgroundColor: colors.dangerBg,
    color: colors.danger,
    borderRadius: 10,
    padding: 11,
    fontSize: 13,
    lineHeight: 19,
  },
  muted: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: 36,
    gap: 10,
  },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    padding: 15,
    gap: 9,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  identity: {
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
  },
  badges: {
    alignItems: 'flex-end',
    gap: 4,
  },
  meta: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  cardNumberBox: {
    backgroundColor: colors.bg,
    borderRadius: 10,
    padding: 11,
    gap: 2,
  },
  cardNumberLabel: {
    color: colors.muted,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  cardNumber: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  rejection: {
    color: colors.danger,
    backgroundColor: colors.dangerBg,
    borderRadius: 9,
    padding: 10,
    fontSize: 12,
    lineHeight: 17,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  action: {
    flex: 1,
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
    fontSize: 19,
    fontWeight: '800',
  },
  reasonInput: {
    minHeight: 96,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 11,
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.text,
    textAlignVertical: 'top',
  },
});
