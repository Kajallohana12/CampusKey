import {StyleSheet, Text, View} from 'react-native';
import {colors} from '../theme';

/**
 * CampusKey executive university insignia & wordmark.
 * `light` switches to the on-navy palette, `compact` hides the tagline.
 */
export default function Logo({light = false, compact = false}) {
  return (
    <View style={styles.row}>
      <View style={[styles.crestContainer, light && styles.crestContainerLight]}>
        <View style={[styles.crestShield, light && styles.crestShieldLight]}>
          <Text style={[styles.crestChar, light && styles.crestCharLight]}>U</Text>
        </View>
        <View style={styles.crestDot} />
      </View>
      <View style={styles.textContainer}>
        <View style={styles.brandRow}>
          <Text style={[styles.brandUni, light && styles.brandUniLight]}>UNIVERSITY</Text>
          <Text style={[styles.brandUniDot, light && styles.brandUniDotLight]}>·</Text>
          <Text style={[styles.brandUniSub, light && styles.brandUniSubLight]}>DUID</Text>
        </View>
        <Text style={[styles.name, light && styles.nameLight]}>CampusKey</Text>
        {!compact && (
          <Text style={[styles.tag, light && styles.tagLight]}>
            Smart Campus Digital Identity
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  crestContainer: {
    position: 'relative',
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.blue,
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
    borderWidth: 1.5,
    borderColor: 'rgba(29, 95, 224, 0.4)',
  },
  crestContainerLight: {
    backgroundColor: '#ffffff',
    borderColor: 'rgba(255, 255, 255, 0.6)',
    shadowColor: '#000000',
    shadowOpacity: 0.15,
  },
  crestShield: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  crestShieldLight: {},
  crestChar: {
    color: '#ffffff',
    fontWeight: '900',
    fontSize: 20,
    letterSpacing: 0.5,
  },
  crestCharLight: {
    color: colors.navy,
  },
  crestDot: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#38BDF8',
  },
  textContainer: {
    justifyContent: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  brandUni: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 1.2,
    color: '#D97706',
    textTransform: 'uppercase',
  },
  brandUniLight: {
    color: '#FCD34D',
  },
  brandUniDot: {
    fontSize: 9,
    fontWeight: '800',
    color: colors.muted,
  },
  brandUniDotLight: {
    color: 'rgba(255, 255, 255, 0.5)',
  },
  brandUniSub: {
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 1,
    color: colors.blue,
    textTransform: 'uppercase',
  },
  brandUniSubLight: {
    color: '#93C5FD',
  },
  name: {
    color: colors.navy,
    fontWeight: '850',
    fontSize: 18,
    lineHeight: 22,
    letterSpacing: -0.4,
  },
  nameLight: {
    color: '#ffffff',
  },
  tag: {
    color: colors.muted,
    fontSize: 10.5,
    fontWeight: '500',
    marginTop: 0.5,
  },
  tagLight: {
    color: 'rgba(226, 232, 240, 0.75)',
  },
});
