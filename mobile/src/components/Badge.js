import {StyleSheet, Text, View} from 'react-native';
import {colors} from '../theme';

const palette = {
  Active: {backgroundColor: colors.successBg, color: colors.success},
  Approved: {backgroundColor: colors.successBg, color: colors.success},
  Accepted: {backgroundColor: colors.successBg, color: colors.success},
  Completed: {backgroundColor: colors.successBg, color: colors.success},
  Returned: {backgroundColor: colors.successBg, color: colors.success},
  Pending: {backgroundColor: colors.warningBg, color: colors.warning},
  Open: {backgroundColor: colors.blueSoft, color: colors.blueDark},
  Claimed: {backgroundColor: '#EAEEFE', color: '#33459C'},
  Rejected: {backgroundColor: colors.dangerBg, color: colors.danger},
  Revoked: {backgroundColor: colors.dangerBg, color: colors.danger},
  Expired: {backgroundColor: colors.dangerBg, color: colors.danger},
  Declined: {backgroundColor: colors.dangerBg, color: colors.danger},
  Cancelled: {backgroundColor: colors.dangerBg, color: colors.danger},
  Overdue: {backgroundColor: colors.dangerBg, color: colors.danger},
};

export default function Badge({status, style}) {
  const tone = palette[status] ?? {
    backgroundColor: colors.bg,
    color: colors.muted,
  };

  return (
    <View style={[styles.badge, {backgroundColor: tone.backgroundColor}, style]}>
      <Text style={[styles.text, {color: tone.color}]}>
        {String(status).replace(/([a-z])([A-Z])/g, '$1 $2')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  text: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
});
