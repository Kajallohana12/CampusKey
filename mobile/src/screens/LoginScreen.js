import {useEffect, useState} from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {api} from '../api/client';
import Field from '../components/Field';
import Logo from '../components/Logo';
import PrimaryButton from '../components/PrimaryButton';
import {colors} from '../theme';

export default function LoginScreen({onLogin, onVerifyTwoFactor, onApply, notice}) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [twoFactor, setTwoFactor] = useState(null); // { token, maskedEmail }
  const [code, setCode] = useState('');
  const [resendNotice, setResendNotice] = useState('');
  const [resendBusy, setResendBusy] = useState(false);
  const [countdown, setCountdown] = useState(60);

  useEffect(() => {
    if (!twoFactor || countdown <= 0) return;
    const interval = setInterval(() => {
      setCountdown(c => (c > 0 ? c - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [twoFactor, countdown]);

  async function submit() {
    if (busy) return;

    setError('');
    setResendNotice('');
    setBusy(true);
    try {
      const res = await onLogin(username.trim(), password);
      if (res?.requiresTwoFactor) {
        setTwoFactor({ token: res.twoFactorToken, maskedEmail: res.maskedEmail });
        setCountdown(60);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function executeVerification(val) {
    if (busy) return;

    setError('');
    setResendNotice('');
    setBusy(true);
    try {
      await onVerifyTwoFactor(twoFactor.token, val.trim());
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function handleCodeChange(val) {
    const clean = val.replace(/\D/g, '').slice(0, 6);
    setCode(clean);
    if (clean.length === 6) {
      executeVerification(clean);
    }
  }

  async function resendCode() {
    if (resendBusy || countdown > 0) return;

    setError('');
    setResendBusy(true);
    try {
      const res = await api.resendTwoFactor(twoFactor.token);
      setResendNotice(res.message || 'Verification code resent.');
      setCountdown(60);
      setCode('');
    } catch (err) {
      setError(err.message);
    } finally {
      setResendBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <View style={styles.hero}>
            <Logo light />
            <View style={styles.heroCopy}>
              <View style={{flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2}}>
                <Text style={{fontSize: 9.5, fontWeight: '800', letterSpacing: 1.4, color: '#FCD34D', textTransform: 'uppercase'}}>
                  UNIVERSITY
                </Text>
                <Text style={{fontSize: 9.5, color: 'rgba(255,255,255,0.4)'}}>·</Text>
                <Text style={{fontSize: 9.5, fontWeight: '700', color: '#93C5FD', letterSpacing: 0.8}}>
                  DUID
                </Text>
              </View>
              <Text style={styles.title}>Smart Campus Identity</Text>
              <Text style={styles.subtitle}>
                Official digital ID, 60s rotating QR code, face passkey, and peer resource exchange.
              </Text>
            </View>
          </View>

          {twoFactor ? (
            <View style={[styles.card, {alignItems: 'center', paddingVertical: 26}]}>
              <View style={styles.badgeIcon}>
                <Text style={{fontSize: 28}}>🛡️</Text>
              </View>

              <View style={styles.liveTag}>
                <Text style={styles.liveTagText}>● TWO-FACTOR VERIFICATION</Text>
              </View>

              <Text style={styles.cardTitleCenter}>Enter Authorization Code</Text>
              <Text style={styles.subtitleCenter}>
                We sent a 6-digit one-time code to
              </Text>

              <View style={styles.emailChip}>
                <Text style={styles.emailChipText}>✉️ {twoFactor.maskedEmail}</Text>
              </View>

              {resendNotice ? <Text style={styles.notice}>{resendNotice}</Text> : null}
              {error ? <Text style={styles.error}>{error}</Text> : null}

              <View style={styles.otpInputContainer}>
                <TextInput
                  value={code}
                  onChangeText={handleCodeChange}
                  placeholder="------"
                  placeholderTextColor={colors.line}
                  keyboardType="number-pad"
                  maxLength={6}
                  autoFocus
                  style={styles.otpInput}
                />
              </View>

              <PrimaryButton
                title={busy ? "Verifying..." : "Verify & Sign In"}
                busy={busy}
                disabled={code.length < 6}
                onPress={() => executeVerification(code)}
                style={styles.submitFull}
              />

              <View style={styles.twoFactorBottomBar}>
                {countdown > 0 ? (
                  <Text style={styles.countdownText}>
                    Resend in <Text style={{fontWeight: '700'}}>{countdown}s</Text>
                  </Text>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    onPress={resendCode}
                    disabled={resendBusy}
                    style={({pressed}) => [styles.linkButton, pressed && styles.pressed]}>
                    <Text style={styles.resendActiveText}>
                      {resendBusy ? 'Sending…' : '↻ Resend Code'}
                    </Text>
                  </Pressable>
                )}

                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setTwoFactor(null);
                    setCode('');
                    setError('');
                    setResendNotice('');
                  }}
                  style={({pressed}) => [styles.linkButton, pressed && styles.pressed]}>
                  <Text style={styles.backLinkText}>← Back to Login</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Sign in</Text>

              {notice ? <Text style={styles.notice}>{notice}</Text> : null}
              {error ? <Text style={styles.error}>{error}</Text> : null}

              <Field
                label="Username"
                value={username}
                onChangeText={setUsername}
                placeholder="Registration number"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="username"
                textContentType="username"
              />

              <Field
                label="Password"
                value={password}
                onChangeText={setPassword}
                placeholder="Your password"
                secureTextEntry
                autoComplete="current-password"
                textContentType="password"
                onSubmitEditing={submit}
                returnKeyType="go"
              />

              <PrimaryButton
                title="Sign in"
                busy={busy}
                onPress={submit}
                style={styles.submit}
              />

              <Pressable
                accessibilityRole="button"
                onPress={onApply}
                style={({pressed}) => [
                  styles.applyLink,
                  pressed && styles.pressed,
                ]}>
                <Text style={styles.applyText}>
                  New student? Apply for admission
                </Text>
              </Pressable>

              <Text style={styles.footer}>
                CampusKey · Staff accounts can also use the
                web panels for full administration.
              </Text>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.navy,
  },
  flex: {
    flex: 1,
  },
  content: {
    padding: 20,
    paddingBottom: 32,
    gap: 26,
    flexGrow: 1,
  },
  hero: {
    gap: 24,
    paddingTop: 6,
  },
  heroCopy: {
    gap: 10,
  },
  eyebrow: {
    color: colors.sky,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  title: {
    color: '#ffffff',
    fontSize: 31,
    fontWeight: '800',
    lineHeight: 37,
  },
  subtitle: {
    color: 'rgba(226, 232, 240, 0.75)',
    fontSize: 15,
    lineHeight: 22,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 20,
    gap: 14,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 2,
  },
  cardTitleCenter: {
    color: colors.text,
    fontSize: 21,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 4,
  },
  subtitleCenter: {
    color: colors.muted,
    fontSize: 13,
    textAlign: 'center',
  },
  badgeIcon: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: colors.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  liveTag: {
    backgroundColor: colors.successBg,
    borderRadius: 20,
    paddingVertical: 3,
    paddingHorizontal: 10,
    marginBottom: 8,
  },
  liveTagText: {
    color: colors.success,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  emailChip: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 8,
    paddingVertical: 5,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  emailChipText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  otpInputContainer: {
    width: '100%',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  otpInput: {
    backgroundColor: colors.bg,
    borderWidth: 2,
    borderColor: colors.blue,
    borderRadius: 14,
    height: 62,
    fontSize: 32,
    fontWeight: '800',
    color: colors.navy,
    letterSpacing: 14,
    textAlign: 'center',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  submit: {
    marginTop: 4,
  },
  submitFull: {
    width: '100%',
    marginTop: 8,
  },
  twoFactorBottomBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    paddingTop: 16,
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  countdownText: {
    color: colors.muted,
    fontSize: 13,
  },
  resendActiveText: {
    color: colors.blue,
    fontSize: 13,
    fontWeight: '700',
  },
  backLinkText: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '500',
  },
  linkButton: {
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  applyLink: {
    alignItems: 'center',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  applyText: {
    color: colors.blue,
    fontSize: 13,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.65,
  },
  error: {
    backgroundColor: colors.dangerBg,
    color: colors.danger,
    borderRadius: 10,
    padding: 11,
    fontSize: 13,
    lineHeight: 19,
    width: '100%',
    textAlign: 'center',
  },
  notice: {
    backgroundColor: colors.successBg,
    color: colors.success,
    borderRadius: 10,
    padding: 11,
    fontSize: 13,
    lineHeight: 19,
    width: '100%',
    textAlign: 'center',
  },
  footer: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 2,
  },
});
