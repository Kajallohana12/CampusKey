import {ActivityIndicator, Pressable, StyleSheet, Text} from 'react-native';
import {colors} from '../theme';

export default function PrimaryButton({
  title,
  onPress,
  busy = false,
  disabled = false,
  variant = 'primary',
  style,
}) {
  const ghost = variant === 'ghost';
  const danger = variant === 'danger';
  const inactive = disabled || busy;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{disabled: inactive, busy}}
      onPress={onPress}
      disabled={inactive}
      style={({pressed}) => [
        styles.base,
        ghost ? styles.ghost : danger ? styles.danger : styles.primary,
        inactive && styles.inactive,
        pressed && !inactive && styles.pressed,
        style,
      ]}>
      {busy ? (
        <ActivityIndicator
          color={ghost ? colors.navy : '#ffffff'}
        />
      ) : (
        <Text
          style={[
            styles.label,
            ghost
              ? styles.labelGhost
              : danger
                ? styles.labelDanger
                : styles.labelPrimary,
          ]}>
          {title}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  primary: {
    backgroundColor: colors.blue,
  },
  ghost: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: colors.line,
  },
  danger: {
    backgroundColor: colors.danger,
  },
  inactive: {
    opacity: 0.55,
  },
  pressed: {
    opacity: 0.85,
  },
  label: {
    fontSize: 15,
    fontWeight: '700',
  },
  labelPrimary: {
    color: '#ffffff',
  },
  labelGhost: {
    color: colors.navy,
  },
  labelDanger: {
    color: '#ffffff',
  },
});
