import {Modal, Share, StyleSheet, Text, View} from 'react-native';
import PrimaryButton from './PrimaryButton';
import {colors} from '../theme';

/**
 * One-time credential sheet shown after a student account is created. The
 * temporary password is never retrievable from the API again.
 */
export default function CredentialsModal({
  visible,
  fullName,
  email,
  emailSent = false,
  username,
  temporaryPassword,
  onClose,
}) {
  if (!visible) return null;

  const deliveryMessage = emailSent
    ? `Credentials were emailed to ${email}. The temporary password is shown only once and must be changed at first sign-in.`
    : email
      ? `Email delivery failed. Share these credentials with ${fullName} manually; the temporary password is shown only once.`
      : `No email address was provided. Share these credentials with ${fullName} manually; the temporary password is shown only once.`;

  async function share() {
    try {
      await Share.share({
        message: `CampusKey username: ${username}\nTemporary password: ${temporaryPassword}`,
      });
    } catch {
      // The credentials stay visible on screen if sharing is cancelled.
    }
  }

  return (
    <Modal
      animationType="fade"
      onRequestClose={onClose}
      transparent
      visible>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>Student account created</Text>
          <Text style={styles.muted}>{deliveryMessage}</Text>

          <View style={styles.credentialBox}>
            <View style={styles.credentialRow}>
              <Text style={styles.credentialLabel}>Username</Text>
              <Text selectable style={styles.credentialValue}>
                {username}
              </Text>
            </View>
            <View style={styles.credentialDivider} />
            <View style={styles.credentialRow}>
              <Text style={styles.credentialLabel}>Temporary password</Text>
              <Text selectable style={styles.credentialValue}>
                {temporaryPassword}
              </Text>
            </View>
          </View>

          <PrimaryButton title="Share credentials" onPress={share} />
          <PrimaryButton title="Close" variant="ghost" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.62)',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 18,
    gap: 13,
  },
  title: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
  },
  muted: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  credentialBox: {
    backgroundColor: colors.bg,
    borderRadius: 12,
    paddingHorizontal: 13,
  },
  credentialRow: {
    paddingVertical: 11,
    gap: 3,
  },
  credentialDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  credentialLabel: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  credentialValue: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
});
