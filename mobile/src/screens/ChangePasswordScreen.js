import {useState} from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import Field from '../components/Field';
import Logo from '../components/Logo';
import PrimaryButton from '../components/PrimaryButton';
import {colors} from '../theme';

const hasLetter = (value) => /[A-Za-z]/.test(value);
const hasDigit = (value) => /\d/.test(value);

export default function ChangePasswordScreen({
  user,
  onChangePassword,
  onSignOut,
}) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (busy) return;
    setError('');

    if (newPassword.length < 8 || !hasLetter(newPassword) || !hasDigit(newPassword)) {
      setError(
        'Use at least 8 characters with one letter and one digit.',
      );
      return;
    }

    if (newPassword !== confirm) {
      setError('The new password and confirmation do not match.');
      return;
    }

    setBusy(true);
    try {
      await onChangePassword(currentPassword, newPassword);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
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
              <Text style={styles.eyebrow}>First sign-in</Text>
              <Text style={styles.title}>Secure your account.</Text>
              <Text style={styles.subtitle}>
                {user.fullName ?? user.username}, your temporary password must
                be replaced before you can use CampusKey.
              </Text>
            </View>
          </View>

          <View style={styles.card}>
            {error ? <Text style={styles.error}>{error}</Text> : null}

            <Field
              label="Temporary password"
              value={currentPassword}
              onChangeText={setCurrentPassword}
              secureTextEntry
              autoComplete="current-password"
              textContentType="password"
            />

            <Field
              label="New password"
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
              autoComplete="new-password"
              textContentType="newPassword"
              hint="At least 8 characters, including a letter and a digit."
            />

            <Field
              label="Confirm new password"
              value={confirm}
              onChangeText={setConfirm}
              secureTextEntry
              autoComplete="new-password"
              textContentType="newPassword"
              onSubmitEditing={submit}
              returnKeyType="go"
            />

            <PrimaryButton
              title="Set new password"
              busy={busy}
              onPress={submit}
              style={styles.submit}
            />

            <Pressable onPress={onSignOut} style={styles.signOut}>
              <Text style={styles.signOutText}>Sign out instead</Text>
            </Pressable>
          </View>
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
    fontSize: 30,
    fontWeight: '800',
    lineHeight: 36,
  },
  subtitle: {
    color: 'rgba(226, 232, 240, 0.75)',
    fontSize: 15,
    lineHeight: 22,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 20,
    gap: 14,
  },
  submit: {
    marginTop: 4,
  },
  error: {
    backgroundColor: colors.dangerBg,
    color: colors.danger,
    borderRadius: 10,
    padding: 11,
    fontSize: 13,
    lineHeight: 19,
  },
  signOut: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  signOutText: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '600',
  },
});
