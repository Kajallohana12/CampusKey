import {Pressable, StyleSheet, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {colors} from '../theme';

/**
 * Institutional top bar used by secondary screens.
 * Designed with authentic university branding (crest, executive typography).
 */
export default function ScreenHeader({title, subtitle = 'UNIVERSITY', onBack, right}) {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.bar}>
        <View style={styles.sideLeft}>
          {onBack ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              hitSlop={12}
              onPress={onBack}
              style={({pressed}) => [styles.backBtn, pressed && styles.pressed]}>
              <Text style={styles.backChevron}>‹</Text>
              <Text style={styles.backText}>Hub</Text>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.centerContainer}>
          <View style={styles.brandingRow}>
            <View style={styles.miniCrest}>
              <Text style={styles.miniCrestText}>U</Text>
            </View>
            <Text numberOfLines={1} style={styles.institutionSubtitle}>
              {subtitle.toUpperCase()}
            </Text>
          </View>
          <Text numberOfLines={1} style={styles.title}>
            {title}
          </Text>
        </View>

        <View style={styles.sideRight}>{right}</View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    backgroundColor: '#071E4A',
  },
  bar: {
    minHeight: 62,
    paddingHorizontal: 16,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  sideLeft: {
    width: 76,
    alignItems: 'flex-start',
  },
  sideRight: {
    width: 76,
    alignItems: 'flex-end',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    gap: 3,
  },
  backChevron: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    marginTop: -2,
  },
  backText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 2,
  },
  miniCrest: {
    backgroundColor: '#F59E0B',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
  },
  miniCrestText: {
    color: '#071E4A',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  institutionSubtitle: {
    color: '#93C5FD',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.2,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});
