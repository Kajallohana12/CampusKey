import {ActivityIndicator, StyleSheet, View} from 'react-native';
import Logo from '../components/Logo';
import {colors} from '../theme';

export default function SplashScreen() {
  return (
    <View style={styles.screen}>
      <Logo light />
      <ActivityIndicator color={colors.sky} size="large" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 28,
  },
});
