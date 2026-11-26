import {useRef, useState} from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {api} from '../api/client';
import QrScanner from '../components/QrScanner';
import ScreenHeader from '../components/ScreenHeader';
import {colors} from '../theme';

const PURPOSES = [
  {value: 'Other', label: 'General check'},
  {value: 'LibraryIssue', label: 'Library issue'},
  {value: 'LibraryReturn', label: 'Library return'},
  {value: 'ParkingCheckIn', label: 'Parking in'},
  {value: 'ParkingCheckOut', label: 'Parking out'},
  {value: 'LabVerification', label: 'Lab'},
  {value: 'ExamVerification', label: 'Exam'},
];

function initials(name) {
  return (name ?? '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0].toUpperCase())
    .join('');
}

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export default function ScanIdScreen({onBack}) {
  const [purpose, setPurpose] = useState('Other');
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [manualToken, setManualToken] = useState('');
  const scrollRef = useRef(null);

  async function scan(token) {
    if (!token || busy) return;

    setBusy(true);
    setError('');
    try {
      const identity = await api.scanCard(token, purpose);
      setResult(identity);
      setHistory(current => [identity, ...current].slice(0, 6));
      setManualToken('');
      requestAnimationFrame(() =>
        scrollRef.current?.scrollToEnd({animated: true}),
      );
    } catch (err) {
      setError(
        err.code === 'QR_EXPIRED'
          ? 'That QR has expired. Ask the student to refresh their card — the code changes every 60 seconds.'
          : err.message,
      );
    } finally {
      setBusy(false);
    }
  }

  function scanNext() {
    setResult(null);
    setError('');
    setManualToken('');
  }

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Scan Student ID"
        subtitle="SECURITY & GATEWAY SCANNER"
        onBack={onBack}
      />

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        <Text style={styles.scope}>
          Verify a rotating CampusKey QR and resolve the holder&apos;s identity.
          Every scan is written to the audit trail with its purpose.
        </Text>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Scan purpose</Text>
          <View style={styles.purposeRow}>
            {PURPOSES.map(item => {
              const active = purpose === item.value;
              return (
                <Pressable
                  key={item.value}
                  accessibilityRole="radio"
                  accessibilityState={{selected: active}}
                  onPress={() => setPurpose(item.value)}
                  style={({pressed}) => [
                    styles.purpose,
                    active && styles.purposeActive,
                    pressed && styles.pressed,
                  ]}>
                  <Text
                    style={[
                      styles.purposeLabel,
                      active && styles.purposeLabelActive,
                    ]}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.muted}>
            Choose what the scan is for so the audit trail is useful in a later
            investigation.
          </Text>

          <QrScanner onScan={scan} disabled={busy} />

          {busy ? (
            <View style={styles.verifying}>
              <ActivityIndicator color={colors.blue} />
              <Text style={styles.muted}>Verifying QR…</Text>
            </View>
          ) : null}

          <View style={styles.manualBlock}>
            <Text style={styles.fieldLabel}>
              Camera unavailable? Paste a QR token
            </Text>
            <TextInput
              autoCapitalize="none"
              autoCorrect={false}
              multiline
              onChangeText={setManualToken}
              placeholder="CK1.…"
              placeholderTextColor={colors.muted}
              style={[styles.textArea, styles.monoInput]}
              value={manualToken}
            />
            <Pressable
              accessibilityRole="button"
              disabled={!manualToken.trim() || busy}
              onPress={() => scan(manualToken.trim())}
              style={({pressed}) => [
                styles.verifyButton,
                (!manualToken.trim() || busy) && styles.disabled,
                pressed && styles.pressed,
              ]}>
              <Text style={styles.verifyLabel}>Verify token</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.card}>
          {result ? (
            <>
              <View style={styles.resultHead}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>
                    {initials(result.studentName)}
                  </Text>
                </View>
                <View style={styles.flex}>
                  <Text style={styles.eyebrow}>Verified student</Text>
                  <Text style={styles.resultName}>{result.studentName}</Text>
                  <Text style={styles.resultReg}>{result.regNo}</Text>
                </View>
                <View style={styles.validBadge}>
                  <Text style={styles.validText}>Valid</Text>
                </View>
              </View>

              <View style={styles.details}>
                <Detail label="Card number" value={result.cardNumber} mono />
                <Detail
                  label="Department"
                  value={result.departmentName ?? '—'}
                />
                <Detail label="Program" value={result.program ?? '—'} />
                <Detail label="Batch" value={result.batch ?? '—'} />
                <Detail label="Purpose" value={result.purpose} />
                <Detail label="Scanned" value={formatDate(result.scannedAtUtc)} />
              </View>

              <Text style={styles.footnote}>
                The QR signature and 60-second window were verified by
                CampusKey. Scan log {result.scanLogId}.
              </Text>

              <Pressable
                accessibilityRole="button"
                onPress={scanNext}
                style={({pressed}) => [
                  styles.verifyButton,
                  styles.scanNext,
                  pressed && styles.pressed,
                ]}>
                <Text style={styles.verifyLabel}>Scan next student</Text>
              </Pressable>
            </>
          ) : (
            <View style={styles.waiting}>
              <Text style={styles.waitingIcon}>▣</Text>
              <Text style={styles.waitingTitle}>Waiting for a scan</Text>
              <Text style={styles.muted}>
                Start the camera and hold the student&apos;s card QR inside the
                frame. The result appears here with the student&apos;s name,
                registration number and department.
              </Text>
            </View>
          )}
        </View>

        {history.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>This session</Text>
            {history.map(entry => (
              <View key={entry.scanLogId} style={styles.historyRow}>
                <View style={styles.smallAvatar}>
                  <Text style={styles.smallAvatarText}>
                    {initials(entry.studentName)}
                  </Text>
                </View>
                <View style={styles.flex}>
                  <Text style={styles.historyName}>{entry.studentName}</Text>
                  <Text style={styles.meta}>
                    {entry.regNo} · {entry.purpose}
                  </Text>
                </View>
                <Text style={styles.meta}>
                  {new Date(entry.scannedAtUtc).toLocaleTimeString(undefined, {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

function Detail({label, value, mono = false}) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text
        selectable={mono}
        style={[styles.detailValue, mono && styles.monoValue]}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  flex: {
    flex: 1,
  },
  content: {
    padding: 18,
    paddingBottom: 40,
    gap: 13,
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
    fontSize: 12,
    lineHeight: 18,
  },
  pressed: {
    opacity: 0.65,
  },
  disabled: {
    opacity: 0.5,
  },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    padding: 15,
    gap: 11,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  purposeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  purpose: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#ffffff',
  },
  purposeActive: {
    backgroundColor: colors.navy,
    borderColor: colors.navy,
  },
  purposeLabel: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '700',
  },
  purposeLabelActive: {
    color: '#ffffff',
  },
  verifying: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  manualBlock: {
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 10,
  },
  fieldLabel: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '600',
  },
  textArea: {
    minHeight: 62,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    backgroundColor: '#ffffff',
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13,
    color: colors.text,
    textAlignVertical: 'top',
  },
  monoInput: {
    fontFamily: 'monospace',
    fontSize: 10,
  },
  verifyButton: {
    minHeight: 42,
    borderRadius: 10,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  verifyLabel: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  resultHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '800',
  },
  eyebrow: {
    color: colors.blue,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  resultName: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '800',
    lineHeight: 22,
  },
  resultReg: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '600',
  },
  validBadge: {
    backgroundColor: colors.successBg,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  validText: {
    color: colors.success,
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  details: {
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 4,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 7,
  },
  detailLabel: {
    color: colors.muted,
    fontSize: 12,
  },
  detailValue: {
    flex: 1,
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'right',
  },
  monoValue: {
    fontFamily: 'monospace',
    fontSize: 10,
  },
  footnote: {
    color: colors.muted,
    fontSize: 10,
    lineHeight: 15,
  },
  scanNext: {
    backgroundColor: colors.navy,
  },
  waiting: {
    alignItems: 'center',
    paddingVertical: 22,
    paddingHorizontal: 10,
    gap: 6,
  },
  waitingIcon: {
    color: colors.blue,
    fontSize: 34,
  },
  waitingTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    paddingBottom: 8,
  },
  smallAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.navySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallAvatarText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '800',
  },
  historyName: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
  },
  meta: {
    color: colors.muted,
    fontSize: 10,
    lineHeight: 15,
  },
});
