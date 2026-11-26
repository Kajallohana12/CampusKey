import {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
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
import {launchCamera, launchImageLibrary} from 'react-native-image-picker';
import {api} from '../api/client';
import Badge from '../components/Badge';
import Field from '../components/Field';
import PrimaryButton from '../components/PrimaryButton';
import QrScanner from '../components/QrScanner';
import ScreenHeader from '../components/ScreenHeader';
import {colors} from '../theme';

const TABS = [
  {id: 'open', label: 'Open Requests'},
  {id: 'mine', label: 'My Requests'},
  {id: 'offers', label: 'My Offers'},
  {id: 'handovers', label: 'Active Loans'},
];

const DUE_OPTIONS = [1, 3, 7, 14];
const emptyForm = {title: '', category: '', description: '', presetKey: null};

// Common university/library items students frequently request (20 high-demand essentials)
// Ordered across diverse campus categories so "All (20)" shows a balanced assortment
const CAMPUS_PRESETS = [
  {
    key: 'calculator',
    title: 'Scientific Calculator (Casio FX-991EX)',
    category: 'Electronics',
    icon: '🔢',
    badge: 'Library & Exam',
    description: 'Casio FX-991EX or similar scientific calculator needed for math/engineering study session.',
    sampleImage: 'https://images.unsplash.com/photo-1594980596870-8aa52a78d8cd?w=600&q=80',
  },
  {
    key: 'highlighters',
    title: 'Highlighters & Sticky Index Tabs',
    category: 'Stationery',
    icon: '🖊️',
    badge: 'Exam Revision',
    description: 'Fluorescent/pastel highlighter pack and sticky page markers for library textbook reading.',
    sampleImage: 'https://images.unsplash.com/photo-1583485088034-697b5bc54ccd?w=600&q=80',
  },
  {
    key: 'mouse',
    title: 'Wireless Optical Mouse & USB Dongle',
    category: 'Accessories',
    icon: '🖱️',
    badge: 'Computer Lab',
    description: 'Wireless optical mouse for drafting CAD sheets, coding, or long assignment work at library desks.',
    sampleImage: 'https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?w=600&q=80',
  },
  {
    key: 'textbook',
    title: 'Course Textbook / Reference Book',
    category: 'Books',
    icon: '📚',
    badge: 'Library Study',
    description: 'Course reference manual or textbook for study & assignment prep in Central Library.',
    sampleImage: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600&q=80',
  },
  {
    key: 'bottle',
    title: 'Insulated Stainless Steel Water Bottle',
    category: 'Daily Essentials',
    icon: '💧',
    badge: 'All-Day Study',
    description: 'Vacuum insulated thermal water bottle for hydration during marathon library study hours.',
    sampleImage: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=600&q=80',
  },
  {
    key: 'charger',
    title: 'Laptop Charger (Type-C / 65W)',
    category: 'Electronics',
    icon: '🔌',
    badge: 'Battery Low',
    description: 'Laptop battery running low in library. Need a 65W USB-C or laptop charger for 2-3 hours.',
    sampleImage: 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=600&q=80',
  },
  {
    key: 'stapler',
    title: 'Heavy-Duty Stapler & 2-Hole Punch',
    category: 'Stationery',
    icon: '📎',
    badge: 'Assignment Deadline',
    description: 'Stapler with staples and punch machine to bind printed lab report right before submission deadline.',
    sampleImage: 'https://images.unsplash.com/photo-1586075010923-2dd4570fb338?w=600&q=80',
  },
  {
    key: 'dongle',
    title: 'USB-C Hub / HDMI Display Adapter',
    category: 'Accessories',
    icon: '💻',
    badge: 'Presentation',
    description: 'HDMI display adapter or multi-port USB-C dongle for class seminar presentation.',
    sampleImage: 'https://images.unsplash.com/photo-1625948515291-696130d46b99?w=600&q=80',
  },
  {
    key: 'labcoat',
    title: 'White Lab Coat & Safety Goggles',
    category: 'Lab Kit',
    icon: '🥼',
    badge: 'Practical Lab',
    description: 'Standard cotton white lab coat (size M/L) and safety glasses for practical lab session.',
    sampleImage: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=600&q=80',
  },
  {
    key: 'umbrella',
    title: 'Compact Windproof Campus Umbrella',
    category: 'Daily Essentials',
    icon: '☂️',
    badge: 'Campus Commute',
    description: 'Foldable rain umbrella for walking between departments, library, and campus transport.',
    sampleImage: 'https://images.unsplash.com/photo-1534349762230-e0cadf78f5da?w=600&q=80',
  },
  {
    key: 'flashdrive',
    title: 'USB 3.0 Flash Drive (32GB / Fast)',
    category: 'Electronics',
    icon: '💾',
    badge: 'Print Shop & Lab',
    description: 'USB 3.0 thumb drive needed urgently to transfer report to library computer or campus print shop.',
    sampleImage: 'https://images.unsplash.com/photo-1627843563095-f6e94676cfe0?w=600&q=80',
  },
  {
    key: 'clipboard',
    title: 'Hardboard Exam Writing Clipboard',
    category: 'Stationery',
    icon: '📋',
    badge: 'Midterm & Final Exam',
    description: 'Sturdy exam writing clipboard for hall seating without attached armrest desks.',
    sampleImage: 'https://images.unsplash.com/photo-1586282391129-76a6df230234?w=600&q=80',
  },
  {
    key: 'headphones',
    title: 'Noise-Cancelling Headphones',
    category: 'Accessories',
    icon: '🎧',
    badge: 'Silent Zone',
    description: 'Over-ear headphones or ear protection for deep focus reading in library quiet zone.',
    sampleImage: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&q=80',
  },
  {
    key: 'powerbank',
    title: 'Power Bank & Fast Charging Cable',
    category: 'Electronics',
    icon: '🔋',
    badge: 'Campus Study',
    description: 'Portable power bank with fast-charging USB-C or Lightning cable for quiet desk study.',
    sampleImage: 'https://images.unsplash.com/photo-1609592807664-80b675567b43?w=600&q=80',
  },
  {
    key: 'geometry',
    title: 'Engineering Geometry / Drafting Set',
    category: 'Stationery',
    icon: '📐',
    badge: 'Technical Drawing',
    description: 'Compass, protractor, set squares, and scale ruler for technical drawing sheets.',
    sampleImage: 'https://images.unsplash.com/photo-1585776245991-cf89dd7fc73a?w=600&q=80',
  },
  {
    key: 'glasses',
    title: 'Anti-Glare Blue Light Screen Glasses',
    category: 'Accessories',
    icon: '👓',
    badge: 'Coding & Research',
    description: 'Computer glasses to protect eyes from strain during late night screen research and coding in library.',
    sampleImage: 'https://images.unsplash.com/photo-1591076482161-42ce6da69f67?w=600&q=80',
  },
  {
    key: 'powerstrip',
    title: 'Power Strip & Extension Board',
    category: 'Electronics',
    icon: '⚡',
    badge: 'Group Study Table',
    description: 'Multi-outlet extension board with surge protection for group project table in library.',
    sampleImage: 'https://images.unsplash.com/photo-1517420704952-d9f39e95b43e?w=600&q=80',
  },
  {
    key: 'notebook',
    title: 'Spiral Lecture Notebook & Sticky Tabs',
    category: 'Stationery',
    icon: '📒',
    badge: 'Lecture Notes',
    description: 'A4 spiral lecture notebook with numbered pages for classroom notes and library research.',
    sampleImage: 'https://images.unsplash.com/photo-1517842645767-c639042777db?w=600&q=80',
  },
  {
    key: 'presenter',
    title: 'Wireless Presentation Clicker & Laser Pointer',
    category: 'Electronics',
    icon: '📽️',
    badge: 'FYP / Thesis Defense',
    description: '2.4GHz wireless slide changer with red laser pointer for auditorium seminar or FYP defense.',
    sampleImage: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=600&q=80',
  },
  {
    key: 'stylus',
    title: 'Active Touch Screen Stylus Pen',
    category: 'Electronics',
    icon: '✏️',
    badge: 'Digital Note-Taking',
    description: 'Palm rejection rechargeable stylus for digital PDF annotation, math problem solving, and sketches.',
    sampleImage: 'https://images.unsplash.com/photo-1628863353691-0071c8c1874c?w=600&q=80',
  },
];

const PRESET_CATEGORIES = [
  'All',
  'Electronics',
  'Stationery',
  'Accessories',
  'Daily Essentials',
  'Lab & Books',
];

const GIVING_TIME_OPTIONS = [
  {id: 'now', label: '⚡ Right now'},
  {id: '15m', label: 'In 15 mins'},
  {id: '30m', label: 'In 30 mins'},
  {id: 'after_class', label: 'After class (2:00 PM)'},
];

const RETURN_TIME_OPTIONS = [
  {id: '1h', label: '1 hour', getDueDate: () => new Date(Date.now() + 1 * 3600000)},
  {id: '2h', label: '2 hours', getDueDate: () => new Date(Date.now() + 2 * 3600000)},
  {id: '3h', label: '3 hours', getDueDate: () => new Date(Date.now() + 3 * 3600000)},
  {
    id: '5pm',
    label: 'Today 5 PM',
    getDueDate: () => {
      const d = new Date();
      d.setHours(17, 0, 0, 0);
      if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
      return d;
    },
  },
  {
    id: '7pm',
    label: 'Library Close (7 PM)',
    getDueDate: () => {
      const d = new Date();
      d.setHours(19, 0, 0, 0);
      if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
      return d;
    },
  },
  {
    id: 'tomorrow_9am',
    label: 'Tomorrow 9 AM',
    getDueDate: () => {
      const d = new Date();
      d.setDate(d.getDate() + 1);
      d.setHours(9, 0, 0, 0);
      return d;
    },
  },
  {
    id: 'tomorrow_5pm',
    label: 'Tomorrow 5 PM',
    getDueDate: () => {
      const d = new Date();
      d.setDate(d.getDate() + 1);
      d.setHours(17, 0, 0, 0);
      return d;
    },
  },
];

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function dueLabel(days) {
  return new Date(Date.now() + days * 86400000).toLocaleDateString(
    undefined,
    {day: '2-digit', month: 'short'},
  );
}

export default function BorrowScreen({user, onBack}) {
  const [tab, setTab] = useState('open');
  const [openPosts, setOpenPosts] = useState([]);
  const [myPosts, setMyPosts] = useState([]);
  const [myOffers, setMyOffers] = useState([]);
  const [handovers, setHandovers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState('');

  // Offer modal state (Lender adding photo & return time)
  const [offerTarget, setOfferTarget] = useState(null);
  const [offerMessage, setOfferMessage] = useState('');
  const [offerPhoto, setOfferPhoto] = useState(null);
  const [offerGivingTime, setOfferGivingTime] = useState('now');
  const [offerReturnOption, setOfferReturnOption] = useState('2h');
  const [offerPhotoBusy, setOfferPhotoBusy] = useState(false);

  // Enlarged photo preview modal
  const [previewPhoto, setPreviewPhoto] = useState(null);

  // Preset category filter
  const [presetCategory, setPresetCategory] = useState('All');

  // Handover state
  const [handoverTarget, setHandoverTarget] = useState(null);
  const [handoverDays, setHandoverDays] = useState(7);
  const [handoverNotes, setHandoverNotes] = useState('');
  const [scannedToken, setScannedToken] = useState('');
  const [manualToken, setManualToken] = useState('');
  const [handoverError, setHandoverError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [open, mine, offers, loans] = await Promise.all([
        api.listBorrowPosts(),
        api.listMyBorrowPosts(),
        api.listMyBorrowOffers(),
        api.listBorrowHandovers(),
      ]);
      setOpenPosts(Array.isArray(open) ? open : []);
      setMyPosts(Array.isArray(mine) ? mine : []);
      setMyOffers(Array.isArray(offers) ? offers : []);
      setHandovers(Array.isArray(loans) ? loans : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const acceptedOffers = myOffers.filter(
    offer => offer.offerStatus === 'Accepted' && !offer.hasHandover,
  ).length;

  const currentPresets =
    presetCategory === 'All'
      ? CAMPUS_PRESETS
      : presetCategory === 'Lab & Books'
      ? CAMPUS_PRESETS.filter(
          p => p.category === 'Lab Kit' || p.category === 'Books',
        )
      : CAMPUS_PRESETS.filter(p => p.category === presetCategory);

  const filteredOpenPosts = openPosts.filter(post => {
    if (presetCategory === 'All') return true;
    if (presetCategory === 'Lab & Books') {
      return post.category === 'Lab Kit' || post.category === 'Books';
    }
    return post.category === presetCategory;
  });

  function update(field) {
    return value => setForm(current => ({...current, [field]: value}));
  }

  function applyPreset(preset) {
    setForm({
      title: preset.title,
      category: preset.category,
      description: preset.description,
      presetKey: preset.key,
    });
    setTab('mine');
  }

  async function createPost() {
    if (creating) return;

    const title = form.title.trim();
    if (title.length < 3) {
      setError('Describe what you need in at least 3 characters.');
      return;
    }

    setCreating(true);
    setError('');
    try {
      await api.createBorrowPost({
        title,
        category: form.category.trim() || null,
        description: form.description.trim() || null,
        presetKey: form.presetKey || null,
      });
      setForm(emptyForm);
      Alert.alert(
        'Request posted',
        'Other students can now see what you need, upload photos of their item, and specify their return deadline.',
      );
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  }

  function openOffer(post) {
    setOfferTarget(post);
    setOfferMessage('');
    setOfferPhoto(null);
    setOfferGivingTime('now');
    setOfferReturnOption('2h');
  }

  async function handleTakePhoto() {
    setOfferPhotoBusy(true);
    try {
      const res = await launchCamera({
        mediaType: 'photo',
        quality: 0.8,
        maxWidth: 1024,
        maxHeight: 1024,
        includeBase64: true,
        saveToPhotos: false,
      });
      if (res.didCancel) return;
      if (res.errorCode) {
        Alert.alert('Camera', res.errorMessage || 'Camera is unavailable');
        return;
      }
      const asset = res.assets?.[0];
      if (asset) {
        const photo = asset.base64
          ? `data:${asset.type || 'image/jpeg'};base64,${asset.base64}`
          : asset.uri;
        setOfferPhoto(photo);
      }
    } catch (err) {
      Alert.alert('Camera Error', err.message);
    } finally {
      setOfferPhotoBusy(false);
    }
  }

  async function handlePickPhoto() {
    setOfferPhotoBusy(true);
    try {
      const res = await launchImageLibrary({
        mediaType: 'photo',
        quality: 0.8,
        maxWidth: 1024,
        maxHeight: 1024,
        includeBase64: true,
      });
      if (res.didCancel) return;
      if (res.errorCode) {
        Alert.alert('Gallery', res.errorMessage || 'Gallery is unavailable');
        return;
      }
      const asset = res.assets?.[0];
      if (asset) {
        const photo = asset.base64
          ? `data:${asset.type || 'image/jpeg'};base64,${asset.base64}`
          : asset.uri;
        setOfferPhoto(photo);
      }
    } catch (err) {
      Alert.alert('Gallery Error', err.message);
    } finally {
      setOfferPhotoBusy(false);
    }
  }

  function handleUseSamplePhoto(specificImage) {
    if (typeof specificImage === 'string') {
      setOfferPhoto(specificImage);
      return;
    }
    const matched =
      CAMPUS_PRESETS.find(
        p =>
          offerTarget?.presetKey === p.key ||
          offerTarget?.title?.toLowerCase().includes(p.key) ||
          offerTarget?.title?.toLowerCase().includes(p.category.toLowerCase()),
      ) || CAMPUS_PRESETS[0];
    setOfferPhoto(matched.sampleImage);
  }

  // Calculate current return deadline Date
  function getReturnDueDate() {
    const opt =
      RETURN_TIME_OPTIONS.find(o => o.id === offerReturnOption) ||
      RETURN_TIME_OPTIONS[1];
    return opt.getDueDate();
  }

  async function sendOffer() {
    if (!offerTarget || busy) return;
    setBusy(offerTarget.id);
    setError('');
    try {
      const returnDueDate = getReturnDueDate();

      let availableFromDate = new Date();
      if (offerGivingTime === '15m')
        availableFromDate = new Date(Date.now() + 15 * 60000);
      else if (offerGivingTime === '30m')
        availableFromDate = new Date(Date.now() + 30 * 60000);
      else if (offerGivingTime === 'after_class') {
        availableFromDate = new Date();
        availableFromDate.setHours(14, 0, 0, 0);
      }

      await api.createBorrowOffer(offerTarget.id, {
        message: offerMessage.trim() || null,
        itemPhoto: offerPhoto || null,
        availableFromUtc: availableFromDate.toISOString(),
        returnDueUtc: returnDueDate.toISOString(),
      });

      setOfferTarget(null);
      setOfferMessage('');
      setOfferPhoto(null);
      Alert.alert(
        'Offer sent successfully!',
        `${offerTarget.ownerName} can now review your item photo and return deadline (${formatDate(
          returnDueDate,
        )}).`,
      );
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }

  function confirmAccept(post, offer) {
    const returnTimeText = offer.returnDueUtc
      ? `\n\n⏰ Mandatory Return: ${formatDate(offer.returnDueUtc)}`
      : '';
    Alert.alert(
      `Accept ${offer.lenderName}’s offer?`,
      `Other pending offers will be declined.${returnTimeText}\n\nMeet the lender and let them scan your card QR at handover.`,
      [
        {text: 'Cancel', style: 'cancel'},
        {text: 'Accept Offer', onPress: () => acceptOffer(offer)},
      ],
    );
  }

  async function acceptOffer(offer) {
    setBusy(offer.id);
    setError('');
    try {
      await api.acceptBorrowOffer(offer.id);
      Alert.alert(
        'Offer accepted!',
        'Meet the lender and open "My digital card" so they can scan your rotating QR code at handover.',
      );
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }

  function confirmDecline(offer) {
    Alert.alert('Decline this offer?', `${offer.lenderName} will be notified.`, [
      {text: 'Cancel', style: 'cancel'},
      {
        text: 'Decline',
        style: 'destructive',
        onPress: () => declineOffer(offer),
      },
    ]);
  }

  async function declineOffer(offer) {
    setBusy(offer.id);
    setError('');
    try {
      await api.declineBorrowOffer(offer.id);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }

  function openHandover(offer) {
    setHandoverTarget(offer);
    setHandoverDays(7);
    setHandoverNotes('');
    setScannedToken('');
    setManualToken('');
    setHandoverError('');
  }

  async function submitHandover() {
    if (!handoverTarget || busy) return;

    const token = scannedToken || manualToken.trim();
    if (!token) {
      setHandoverError(
        'Scan the borrower’s card QR, or paste a current token manually.',
      );
      return;
    }

    setBusy(handoverTarget.id);
    setHandoverError('');
    try {
      const dueAt = new Date(Date.now() + handoverDays * 86400000);
      await api.createBorrowHandover({
        offerId: handoverTarget.id,
        qrToken: token,
        dueAtUtc: dueAt.toISOString(),
        notes: handoverNotes.trim() || null,
      });
      setHandoverTarget(null);
      setTab('handovers');
      Alert.alert(
        'Handover recorded',
        'The borrower’s identity was verified through their card QR. Both students can now see the active loan.',
      );
      await load();
    } catch (err) {
      setHandoverError(err.message);
    } finally {
      setBusy('');
    }
  }

  if (handoverTarget) {
    return (
      <View style={styles.screen}>
        <ScreenHeader
          title="Record handover"
          onBack={() => setHandoverTarget(null)}
        />
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <View style={styles.introCard}>
            <Badge status="Accepted" />
            <Text style={styles.introTitle}>{handoverTarget.postTitle}</Text>
            <Text style={styles.muted}>
              Borrower: {handoverTarget.ownerName}
              {handoverTarget.ownerRegNo
                ? ` · ${handoverTarget.ownerRegNo}`
                : ''}
            </Text>
            <Text style={styles.muted}>
              Scan the borrower’s current card QR to verify their identity. The
              code changes every 60 seconds.
            </Text>
          </View>

          <View style={styles.card}>
            <QrScanner
              onScan={token => {
                setScannedToken(token);
                setHandoverError('');
              }}
              hint="Hold the borrower’s rotating card QR inside the frame."
            />

            {scannedToken ? (
              <Text style={styles.successNotice}>
                QR captured. It will be verified and logged when you record the
                handover.
              </Text>
            ) : null}

            <View style={styles.manualBlock}>
              <Text style={styles.fieldLabel}>
                Camera unavailable? Paste the current QR token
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
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Return by</Text>
            <View style={styles.choiceRow}>
              {DUE_OPTIONS.map(days => {
                const active = handoverDays === days;
                return (
                  <Pressable
                    key={days}
                    accessibilityRole="radio"
                    accessibilityState={{selected: active}}
                    onPress={() => setHandoverDays(days)}
                    style={({pressed}) => [
                      styles.choice,
                      active && styles.choiceActive,
                      pressed && styles.pressed,
                    ]}>
                    <Text
                      style={[
                        styles.choiceLabel,
                        active && styles.choiceLabelActive,
                      ]}>
                      {days} {days === 1 ? 'day' : 'days'}
                    </Text>
                    <Text
                      style={[
                        styles.choiceHint,
                        active && styles.choiceHintActive,
                      ]}>
                      {dueLabel(days)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.fieldLabel}>Handover notes (optional)</Text>
            <TextInput
              maxLength={2000}
              multiline
              onChangeText={setHandoverNotes}
              placeholder="Item condition, accessories included, pickup point…"
              placeholderTextColor={colors.muted}
              style={styles.textArea}
              value={handoverNotes}
            />
          </View>

          {handoverError ? (
            <Text style={styles.error}>{handoverError}</Text>
          ) : null}

          <PrimaryButton
            title="Record handover"
            busy={busy === handoverTarget.id}
            disabled={!scannedToken && !manualToken.trim()}
            onPress={submitHandover}
          />
          <PrimaryButton
            title="Cancel"
            variant="ghost"
            disabled={busy === handoverTarget.id}
            onPress={() => setHandoverTarget(null)}
          />
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Resource Exchange"
        subtitle="University Central Library"
        onBack={onBack}
        right={
          <Pressable
            accessibilityRole="button"
            disabled={loading}
            hitSlop={10}
            onPress={load}
            style={({pressed}) => [
              styles.headerRefreshPill,
              pressed && styles.pressed,
            ]}>
            <Text style={[styles.headerRefreshText, loading && styles.refreshDisabled]}>
              ↻ Sync
            </Text>
          </Pressable>
        }
      />

      <View style={styles.tabs}>
        {TABS.map(item => {
          const active = item.id === tab;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="tab"
              accessibilityState={{selected: active}}
              onPress={() => setTab(item.id)}
              style={[styles.tab, active && styles.tabActive]}>
              <Text style={[styles.tabText, active && styles.tabTextActive]}>
                {item.label}
                {item.id === 'offers' && acceptedOffers > 0
                  ? ` (${acceptedOffers})`
                  : ''}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        {error ? <Text style={styles.error}>{error}</Text> : null}

        {/* CAMPUS ESSENTIALS CAROUSEL - Always accessible on Open & Mine tabs */}
        {(tab === 'open' || tab === 'mine') && (
          <View style={styles.presetsSection}>
            <View style={styles.presetsHeader}>
              <View style={{flex: 1, marginRight: 8}}>
                <Text style={styles.presetsEyebrow}>
                  {presetCategory === 'All'
                    ? 'Library & Campus Essentials'
                    : `${presetCategory} Category`}
                </Text>
                <Text style={styles.presetsTitle}>
                  {presetCategory === 'All'
                    ? 'Quick Request Common Items'
                    : `${presetCategory} (${currentPresets.length} items)`}
                </Text>
              </View>
              <Text style={styles.presetsHint}>
                {presetCategory === 'All'
                  ? '20 essentials'
                  : `${currentPresets.length} items`}
              </Text>
            </View>

            {/* Category Filter Pills */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryPillsScroll}>
              {PRESET_CATEGORIES.map(cat => {
                const active = presetCategory === cat;
                const count =
                  cat === 'All'
                    ? CAMPUS_PRESETS.length
                    : cat === 'Lab & Books'
                    ? CAMPUS_PRESETS.filter(
                        p => p.category === 'Lab Kit' || p.category === 'Books',
                      ).length
                    : CAMPUS_PRESETS.filter(p => p.category === cat).length;
                return (
                  <Pressable
                    key={cat}
                    onPress={() => setPresetCategory(cat)}
                    style={[
                      styles.categoryPill,
                      active && styles.categoryPillActive,
                    ]}>
                    <Text
                      style={[
                        styles.categoryPillText,
                        active && styles.categoryPillTextActive,
                      ]}>
                      {cat} ({count})
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.presetsScroll}>
              {currentPresets.map(preset => (
                <Pressable
                  key={preset.key}
                  onPress={() => applyPreset(preset)}
                  style={({pressed}) => [
                    styles.presetCard,
                    pressed && styles.pressed,
                    form.presetKey === preset.key && styles.presetCardSelected,
                  ]}>
                  <Image
                    source={{uri: preset.sampleImage}}
                    style={styles.presetImage}
                    resizeMode="cover"
                  />
                  <View style={styles.presetContent}>
                    <View style={styles.presetBadgeRow}>
                      <Text style={styles.presetIcon}>{preset.icon}</Text>
                      <View style={styles.presetBadge}>
                        <Text style={styles.presetBadgeText}>{preset.badge}</Text>
                      </View>
                    </View>
                    <Text numberOfLines={2} style={styles.presetItemTitle}>
                      {preset.title}
                    </Text>
                    <Text style={styles.presetCategory}>{preset.category}</Text>
                    <View style={styles.presetActionPill}>
                      <Text style={styles.presetActionText}>Request this →</Text>
                    </View>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}

        {loading ? (
          <View style={styles.empty}>
            <ActivityIndicator color={colors.blue} />
            <Text style={styles.muted}>Loading borrowing activity…</Text>
          </View>
        ) : tab === 'open' ? (
          <>
            {filteredOpenPosts.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>
                  {presetCategory === 'All'
                    ? 'No open requests right now'
                    : `No open ${presetCategory} requests`}
                </Text>
                <Text style={styles.muted}>
                  {presetCategory === 'All'
                    ? 'When another student in the library or campus needs an item, their request appears here. You can also use the essentials above to create one!'
                    : `No active requests for "${presetCategory}" currently. Tap "All (20)" above to see all campus requests, or request an item using the essentials.`}
                </Text>
                {presetCategory !== 'All' ? (
                  <Pressable
                    onPress={() => setPresetCategory('All')}
                    style={styles.resetFilterBtn}>
                    <Text style={styles.resetFilterBtnText}>
                      Show All Requests ({openPosts.length})
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : (
              filteredOpenPosts.map(post => {
                const matchedPreset = CAMPUS_PRESETS.find(
                  p => p.key === post.presetKey,
                );
                const isMyPost = post.ownerUserId === user.id;

                return (
                  <View key={post.id} style={styles.card}>
                    <View style={styles.cardTop}>
                      <View style={styles.flex}>
                        <View style={styles.tagRow}>
                          <Badge status={post.status} />
                          {matchedPreset ? (
                            <View style={styles.presetMiniTag}>
                              <Text style={styles.presetMiniIcon}>
                                {matchedPreset.icon}
                              </Text>
                              <Text style={styles.presetMiniLabel}>
                                {matchedPreset.badge}
                              </Text>
                            </View>
                          ) : null}
                          {post.category ? (
                            <View style={styles.categoryChip}>
                              <Text style={styles.categoryText}>{post.category}</Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={styles.itemTitle}>{post.title}</Text>
                      </View>
                      <Text style={styles.meta}>
                        {formatDate(post.createdAtUtc)}
                      </Text>
                    </View>

                    {post.description ? (
                      <Text style={styles.description}>{post.description}</Text>
                    ) : null}

                    {/* Requester Dossier Row */}
                    <View style={styles.requesterDossierRow}>
                      <View style={styles.requesterAvatar}>
                        <Text style={styles.requesterAvatarText}>
                          {(post.ownerName || 'S').charAt(0).toUpperCase()}
                        </Text>
                      </View>
                      <View style={styles.flex}>
                        <Text style={styles.requesterName}>{post.ownerName}</Text>
                        <View style={styles.requesterMetaRow}>
                          <Text style={styles.requesterReg}>
                            Reg: {post.ownerRegNo || '2380111'}
                          </Text>
                          <Text style={styles.requesterDot}>·</Text>
                          <Text style={styles.requesterDept}>
                            {post.ownerDepartment ?? 'Computer Science'}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.offerCountBadge}>
                        <Text style={styles.offerCountText}>
                          {post.offerCount}{' '}
                          {post.offerCount === 1 ? 'offer' : 'offers'}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.actions}>
                      {isMyPost ? (
                        <View style={styles.myRequestBadge}>
                          <Text style={styles.myRequestBadgeText}>
                            👤 Your Active Campus Request
                          </Text>
                        </View>
                      ) : post.myOffer ? (
                        <View style={styles.myOfferStatusRow}>
                          <Text style={styles.myOfferNotice}>
                            ✓ Offer Submitted
                          </Text>
                          <Badge status={post.myOffer.status} />
                        </View>
                      ) : (
                        <PrimaryButton
                          title="🤝 Offer to lend (Attach Photo)"
                          onPress={() => openOffer(post)}
                          style={styles.flex}
                        />
                      )}
                    </View>
                  </View>
                );
              })
            )}
          </>
        ) : tab === 'mine' ? (
          <>
            <View style={styles.card}>
              <Text style={styles.eyebrow}>New borrow request</Text>
              <Text style={styles.sectionTitle}>What item do you need?</Text>
              <Text style={styles.muted}>
                Post your request. Other students can attach real pictures of
                their item and set when you need to return it back to them.
              </Text>

              {form.presetKey ? (
                <View style={styles.presetActiveNotice}>
                  <Text style={styles.presetActiveText}>
                    Selected Essential: {form.title}
                  </Text>
                  <Pressable
                    onPress={() =>
                      setForm(emptyForm)
                    }>
                    <Text style={styles.presetClearText}>Clear</Text>
                  </Pressable>
                </View>
              ) : null}

              <Field
                label="Item Name"
                value={form.title}
                onChangeText={update('title')}
                maxLength={160}
                placeholder="e.g. Casio FX-991EX Scientific Calculator"
              />
              <Field
                label="Category (optional)"
                value={form.category}
                onChangeText={update('category')}
                maxLength={64}
                placeholder="Electronics, Lab Kit, Books, Stationery…"
              />
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Details & Location (optional)</Text>
                <TextInput
                  maxLength={2000}
                  multiline
                  onChangeText={update('description')}
                  placeholder="e.g. Central Library 2nd floor silent study area. Needed for 2 hours."
                  placeholderTextColor={colors.muted}
                  style={styles.textArea}
                  value={form.description}
                />
              </View>

              <PrimaryButton
                title="Post borrow request"
                busy={creating}
                onPress={createPost}
              />
            </View>

            {myPosts.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>No borrow requests yet</Text>
                <Text style={styles.muted}>
                  Use the quick essentials above or the form to request an item
                  on campus.
                </Text>
              </View>
            ) : (
              myPosts.map(post => {
                const offers = post.offers ?? [];
                const pendingOffers = offers.filter(
                  offer => offer.status === 'Pending',
                );

                return (
                  <View key={post.id} style={styles.card}>
                    <View style={styles.cardTop}>
                      <View style={styles.flex}>
                        <Badge status={post.status} />
                        <Text style={styles.itemTitle}>{post.title}</Text>
                      </View>
                      <Text style={styles.meta}>
                        {formatDate(post.createdAtUtc)}
                      </Text>
                    </View>
                    {post.description ? (
                      <Text style={styles.description}>{post.description}</Text>
                    ) : null}
                    {post.category ? (
                      <View style={styles.categoryChip}>
                        <Text style={styles.categoryText}>{post.category}</Text>
                      </View>
                    ) : null}

                    {/* OFFERS RECEIVED FOR THIS REQUEST */}
                    <View style={styles.offersBox}>
                      <Text style={styles.offersTitle}>
                        Offers Received ({post.offerCount})
                      </Text>
                      {offers.length === 0 ? (
                        <Text style={styles.meta}>
                          No offers yet. You will be notified when a student
                          offers to lend their item.
                        </Text>
                      ) : (
                        offers.map(offer => (
                          <View key={offer.id} style={styles.offerCardWithPhoto}>
                            {/* LENDER'S ITEM PHOTO */}
                            {offer.itemPhoto ? (
                              <Pressable
                                onPress={() => setPreviewPhoto(offer.itemPhoto)}
                                style={styles.offerPhotoContainer}>
                                <Image
                                  source={{uri: offer.itemPhoto}}
                                  style={styles.offerPhoto}
                                  resizeMode="cover"
                                />
                                <View style={styles.photoInspectBadge}>
                                  <Text style={styles.photoInspectText}>
                                    🔍 Tap to enlarge
                                  </Text>
                                </View>
                              </Pressable>
                            ) : null}

                            <View style={styles.offerDetailsCol}>
                              <View style={styles.offerHeaderRow}>
                                <View style={styles.flex}>
                                  <Text style={styles.offerName}>
                                    {offer.lenderName}
                                  </Text>
                                  <Text style={styles.meta}>
                                    {offer.lenderRegNo ?? 'Student'} ·{' '}
                                    {formatDate(offer.createdAtUtc)}
                                  </Text>
                                </View>
                                <Badge status={offer.status} />
                              </View>

                              {/* LENDING WINDOW & RETURN DEADLINE */}
                              <View style={styles.lendingScheduleBox}>
                                <View style={styles.scheduleRow}>
                                  <Text style={styles.scheduleIcon}>⏱️</Text>
                                  <View style={styles.flex}>
                                    <Text style={styles.scheduleSmallLabel}>
                                      Giving time:
                                    </Text>
                                    <Text style={styles.scheduleValue}>
                                      {offer.availableFromUtc
                                        ? formatDate(offer.availableFromUtc)
                                        : 'Available immediately'}
                                    </Text>
                                  </View>
                                </View>

                                {offer.returnDueUtc ? (
                                  <View
                                    style={[
                                      styles.scheduleRow,
                                      styles.deadlineHighlightRow,
                                    ]}>
                                    <Text style={styles.deadlineIcon}>⏰</Text>
                                    <View style={styles.flex}>
                                      <Text style={styles.deadlineAlertLabel}>
                                        YOU MUST RETURN BACK BY:
                                      </Text>
                                      <Text style={styles.deadlineAlertValue}>
                                        {formatDate(offer.returnDueUtc)}
                                      </Text>
                                    </View>
                                  </View>
                                ) : null}
                              </View>

                              {offer.message ? (
                                <Text style={styles.offerMessage}>
                                  “{offer.message}”
                                </Text>
                              ) : null}

                              {/* ACTION BUTTONS */}
                              {post.status === 'Open' &&
                              offer.status === 'Pending' ? (
                                <View style={styles.offerActionsRow}>
                                  <PrimaryButton
                                    title="Accept & Meet Lender"
                                    busy={busy === offer.id}
                                    onPress={() => confirmAccept(post, offer)}
                                    style={styles.flex}
                                  />
                                  <PrimaryButton
                                    title="Decline"
                                    variant="ghost"
                                    disabled={busy === offer.id}
                                    onPress={() => confirmDecline(offer)}
                                    style={styles.smallButton}
                                  />
                                </View>
                              ) : null}
                            </View>
                          </View>
                        ))
                      )}
                    </View>

                    {post.status === 'Claimed' ? (
                      <Text style={styles.hint}>
                        Offer accepted! Open "My digital card" when you meet the
                        lender so they can scan your rotating QR code.
                      </Text>
                    ) : null}
                    {post.status === 'Completed' ? (
                      <Text style={styles.hint}>
                        Handover verified & active. Make sure to return before
                        the specified return deadline!
                      </Text>
                    ) : null}
                    {post.status === 'Open' && pendingOffers.length > 0 ? (
                      <Text style={styles.hint}>
                        Accept one offer to lock in the item and proceed to
                        handover.
                      </Text>
                    ) : null}
                  </View>
                );
              })
            )}
          </>
        ) : tab === 'offers' ? (
          <>
            {myOffers.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>
                  You have not offered anything yet
                </Text>
                <Text style={styles.muted}>
                  Browse open requests in the library or campus and offer an item
                  with your photo and return time deadline.
                </Text>
              </View>
            ) : (
              myOffers.map(offer => (
                <View key={offer.id} style={styles.card}>
                  <View style={styles.cardTop}>
                    <View style={styles.flex}>
                      <Badge status={offer.offerStatus} />
                      <Text style={styles.itemTitle}>{offer.postTitle}</Text>
                    </View>
                    <Text style={styles.meta}>
                      {formatDate(offer.createdAtUtc)}
                    </Text>
                  </View>

                  <View style={styles.metaRow}>
                    <Text style={styles.meta}>
                      Borrower: {offer.ownerName}
                      {offer.ownerRegNo ? ` · ${offer.ownerRegNo}` : ''}
                    </Text>
                    <Text style={styles.meta}>
                      {offer.ownerDepartment ?? '—'}
                    </Text>
                    <Badge status={offer.postStatus} />
                  </View>

                  {/* LENDER'S OWN UPLOADED PHOTO */}
                  {offer.itemPhoto ? (
                    <View style={styles.myOfferPhotoContainer}>
                      <Image
                        source={{uri: offer.itemPhoto}}
                        style={styles.myOfferPhoto}
                        resizeMode="cover"
                      />
                      <View style={styles.flex}>
                        <Text style={styles.myOfferPhotoLabel}>
                          Photo of your item uploaded
                        </Text>
                        {offer.returnDueUtc ? (
                          <Text style={styles.myOfferReturnNotice}>
                            ⏰ Return Deadline: {formatDate(offer.returnDueUtc)}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                  ) : null}

                  {offer.message ? (
                    <Text style={styles.description}>{offer.message}</Text>
                  ) : null}

                  {offer.offerStatus === 'Accepted' && !offer.hasHandover ? (
                    <PrimaryButton
                      title="Scan borrower card & record handover"
                      onPress={() => openHandover(offer)}
                    />
                  ) : null}

                  {offer.hasHandover ? (
                    <Text style={styles.hint}>
                      Handover {String(offer.handoverStatus ?? '').toLowerCase()} —
                      due {formatDate(offer.dueAtUtc)}
                    </Text>
                  ) : null}
                  {offer.offerStatus === 'Pending' ? (
                    <Text style={styles.meta}>
                      Waiting for the borrower to review your photo & return time.
                    </Text>
                  ) : null}
                  {offer.offerStatus === 'Declined' ? (
                    <Text style={styles.meta}>
                      The borrower chose another offer.
                    </Text>
                  ) : null}
                </View>
              ))
            )}
          </>
        ) : (
          <>
            {handovers.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>No handovers yet</Text>
                <Text style={styles.muted}>
                  A handover appears after a lender scans the borrower’s QR and
                  records the item handover.
                </Text>
              </View>
            ) : (
              handovers.map(loan => (
                <View key={loan.id} style={styles.card}>
                  <View style={styles.cardTop}>
                    <View style={styles.flex}>
                      <Badge status={loan.status} />
                      <Text style={styles.itemTitle}>{loan.postTitle}</Text>
                    </View>
                    <Text style={styles.meta}>
                      {formatDate(loan.handedOverAtUtc)}
                    </Text>
                  </View>

                  <View style={styles.metaRow}>
                    <Text style={styles.meta}>Lender: {loan.lenderName}</Text>
                    <Text style={styles.meta}>
                      Borrower: {loan.borrowerName}
                      {loan.borrowerRegNo ? ` · ${loan.borrowerRegNo}` : ''}
                    </Text>
                    <Text style={styles.meta}>
                      {loan.borrowerDepartment ?? '—'}
                    </Text>
                  </View>

                  <View style={styles.dueRow}>
                    <View style={styles.flex}>
                      <Text style={styles.dueLabel}>Due back</Text>
                      <Text style={styles.dueValue}>
                        {formatDate(loan.dueAtUtc)}
                      </Text>
                    </View>
                    {loan.returnedAtUtc ? (
                      <View style={styles.flex}>
                        <Text style={styles.dueLabel}>Returned</Text>
                        <Text style={styles.dueValue}>
                          {formatDate(loan.returnedAtUtc)}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  {loan.handoverNotes ? (
                    <Text style={styles.description}>{loan.handoverNotes}</Text>
                  ) : null}
                  <Text style={styles.hint}>
                    QR verification completed at handover.
                  </Text>
                </View>
              ))
            )}
          </>
        )}

        <Text style={styles.footerNote}>
          CampusKey Borrow & Lend — Verified university item sharing with photo
          verification and QR security.
        </Text>
      </ScrollView>

      {/* LENDER OFFER MODAL (WITH PHOTO UPLOAD & RETURN TIME DEADLINE) */}
      {offerTarget ? (
        <Modal
          animationType="slide"
          onRequestClose={() => setOfferTarget(null)}
          transparent
          visible>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.backdrop}>
            <View style={styles.offerModalScrollCard}>
              <ScrollView
                style={{flexShrink: 1}}
                contentContainerStyle={{paddingBottom: 16}}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}>
                <View style={styles.modalHeaderBox}>
                  <Text style={styles.modalEyebrow}>Lending Offer</Text>
                  <Text style={styles.modalTitle}>
                    Lend: {offerTarget.title}
                  </Text>
                  <Text style={styles.muted}>
                    Requested by {offerTarget.ownerName}. Attach a photo of your
                    actual item and set the return deadline.
                  </Text>
                </View>

                {/* 1. PHOTO UPLOAD SECTION */}
                <View style={styles.modalSectionCard}>
                  <Text style={styles.modalSectionHeading}>
                    📸 1. Photo of Your Item (Physical Condition)
                  </Text>
                  <Text style={styles.modalSectionSubtitle}>
                    Upload a picture so {offerTarget.ownerName} can verify its
                    model and real condition.
                  </Text>

                  {offerPhoto ? (
                    <View style={styles.attachedPhotoContainer}>
                      <Image
                        source={{uri: offerPhoto}}
                        style={styles.attachedPhotoPreview}
                        resizeMode="cover"
                      />
                      <Pressable
                        onPress={() => setOfferPhoto(null)}
                        style={styles.removePhotoButton}>
                        <Text style={styles.removePhotoText}>✕ Remove</Text>
                      </Pressable>
                    </View>
                  ) : (
                    <>
                      <View style={styles.photoButtonRow}>
                        <Pressable
                          disabled={offerPhotoBusy}
                          onPress={handleTakePhoto}
                          style={({pressed}) => [
                            styles.photoActionButton,
                            pressed && styles.pressed,
                          ]}>
                          <Text style={styles.photoActionIcon}>📷</Text>
                          <Text style={styles.photoActionLabel}>Take Photo</Text>
                        </Pressable>

                        <Pressable
                          disabled={offerPhotoBusy}
                          onPress={handlePickPhoto}
                          style={({pressed}) => [
                            styles.photoActionButton,
                            pressed && styles.pressed,
                          ]}>
                          <Text style={styles.photoActionIcon}>🖼️</Text>
                          <Text style={styles.photoActionLabel}>Gallery</Text>
                        </Pressable>

                        <Pressable
                          disabled={offerPhotoBusy}
                          onPress={handleUseSamplePhoto}
                          style={({pressed}) => [
                            styles.photoActionButton,
                            styles.presetPhotoButton,
                            pressed && styles.pressed,
                          ]}>
                          <Text style={styles.photoActionIcon}>⚡</Text>
                          <Text style={styles.presetPhotoLabel}>Auto Preset</Text>
                        </Pressable>
                      </View>

                      {/* QUICK PRESET THUMBNAILS FOR LENDER */}
                      <View style={styles.quickPresetRowWrapper}>
                        <Text style={styles.quickPresetHeading}>
                          Or tap any campus item photo to attach:
                        </Text>
                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          contentContainerStyle={styles.quickPresetScroll}>
                          {CAMPUS_PRESETS.map(preset => (
                            <Pressable
                              key={preset.key}
                              onPress={() =>
                                handleUseSamplePhoto(preset.sampleImage)
                              }
                              style={styles.quickPresetItem}>
                              <Image
                                source={{uri: preset.sampleImage}}
                                style={styles.quickPresetThumb}
                                resizeMode="cover"
                              />
                              <Text
                                numberOfLines={1}
                                style={styles.quickPresetTitle}>
                                {preset.icon} {preset.title.split('(')[0].trim()}
                              </Text>
                            </Pressable>
                          ))}
                        </ScrollView>
                      </View>
                    </>
                  )}

                  {offerPhotoBusy ? (
                    <ActivityIndicator
                      color={colors.blue}
                      style={styles.busyIndicator}
                    />
                  ) : null}
                </View>

                {/* 2. GIVING TIME (AVAILABLE FROM) */}
                <View style={styles.modalSectionCard}>
                  <Text style={styles.modalSectionHeading}>
                    ⏱️ 2. Giving Time (When can you provide it?)
                  </Text>
                  <View style={styles.pillsWrapRow}>
                    {GIVING_TIME_OPTIONS.map(opt => {
                      const active = offerGivingTime === opt.id;
                      return (
                        <Pressable
                          key={opt.id}
                          onPress={() => setOfferGivingTime(opt.id)}
                          style={[
                            styles.optionPill,
                            active && styles.optionPillActive,
                          ]}>
                          <Text
                            style={[
                              styles.optionPillText,
                              active && styles.optionPillTextActive,
                            ]}>
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {/* 3. RETURN DEADLINE (WHEN MUST BORROWER RETURN) */}
                <View style={styles.modalSectionCard}>
                  <Text style={styles.modalSectionHeading}>
                    ⏰ 3. Return Deadline (You have to return me back in this time)
                  </Text>
                  <Text style={styles.modalSectionSubtitle}>
                    Choose the maximum time the borrower can keep your item:
                  </Text>

                  <View style={styles.pillsWrapRow}>
                    {RETURN_TIME_OPTIONS.map(opt => {
                      const active = offerReturnOption === opt.id;
                      return (
                        <Pressable
                          key={opt.id}
                          onPress={() => setOfferReturnOption(opt.id)}
                          style={[
                            styles.optionPill,
                            active && styles.optionPillActive,
                          ]}>
                          <Text
                            style={[
                              styles.optionPillText,
                              active && styles.optionPillTextActive,
                            ]}>
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  {/* PROMINENT CALCULATED RETURN DEADLINE BANNER */}
                  <View style={styles.calculatedDeadlineBanner}>
                    <Text style={styles.calculatedDeadlineTitle}>
                      MANDATORY RETURN DEADLINE:
                    </Text>
                    <Text style={styles.calculatedDeadlineValue}>
                      {formatDate(getReturnDueDate())}
                    </Text>
                    <Text style={styles.calculatedDeadlineNotice}>
                      The borrower will be notified of this exact deadline.
                    </Text>
                  </View>
                </View>

                {/* 4. MEETING LOCATION / NOTE */}
                <View style={styles.modalSectionCard}>
                  <Text style={styles.modalSectionHeading}>
                    📍 4. Meeting Spot & Note (Optional)
                  </Text>
                  <TextInput
                    maxLength={1000}
                    multiline
                    onChangeText={setOfferMessage}
                    placeholder="e.g. I am in Central Library 2nd floor, desk 14. Item is in perfect working condition."
                    placeholderTextColor={colors.muted}
                    style={styles.textArea}
                    value={offerMessage}
                  />
                </View>
              </ScrollView>

              {/* SUBMIT BUTTONS (ANCHORED AT BOTTOM) */}
              <View style={styles.modalActionButtons}>
                <PrimaryButton
                  title="Send lending offer"
                  busy={busy === offerTarget.id}
                  onPress={sendOffer}
                />
                <PrimaryButton
                  title="Cancel"
                  variant="ghost"
                  disabled={busy === offerTarget.id}
                  onPress={() => setOfferTarget(null)}
                />
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>
      ) : null}

      {/* FULL PHOTO ENLARGE PREVIEW MODAL */}
      {previewPhoto ? (
        <Modal
          animationType="fade"
          onRequestClose={() => setPreviewPhoto(null)}
          transparent
          visible>
          <Pressable
            onPress={() => setPreviewPhoto(null)}
            style={styles.previewBackdrop}>
            <View style={styles.previewCard}>
              <Image
                source={{uri: previewPhoto}}
                style={styles.enlargedPhoto}
                resizeMode="contain"
              />
              <Pressable
                onPress={() => setPreviewPhoto(null)}
                style={styles.closePreviewBtn}>
                <Text style={styles.closePreviewText}>✕ Close Preview</Text>
              </Pressable>
            </View>
          </Pressable>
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
  flex: {
    flex: 1,
  },
  refresh: {
    color: colors.sky,
    fontSize: 13,
    fontWeight: '700',
  },
  headerRefreshPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  headerRefreshText: {
    color: '#FFFFFF',
    fontSize: 12,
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
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: '#ffffff',
  },
  tabActive: {
    backgroundColor: colors.navy,
    borderColor: colors.navy,
  },
  tabText: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '700',
  },
  tabTextActive: {
    color: '#ffffff',
  },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  error: {
    backgroundColor: colors.dangerBg,
    color: colors.danger,
    borderRadius: 10,
    padding: 11,
    fontSize: 13,
    lineHeight: 19,
  },
  successNotice: {
    backgroundColor: colors.successBg,
    color: colors.success,
    borderRadius: 9,
    padding: 10,
    fontSize: 12,
    lineHeight: 17,
  },
  muted: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: 36,
    gap: 10,
  },
  emptyCard: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  resetFilterBtn: {
    backgroundColor: colors.navySoft,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    marginTop: 6,
  },
  resetFilterBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    padding: 15,
    gap: 10,
  },
  introCard: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 16,
    padding: 15,
    gap: 7,
  },
  introTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
    lineHeight: 23,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  itemTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 21,
    marginTop: 6,
  },
  description: {
    color: '#334155',
    fontSize: 13,
    lineHeight: 19,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 9,
  },
  meta: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
  },
  categoryChip: {
    backgroundColor: colors.bg,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  categoryText: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '700',
  },
  requesterDossierRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#EEF2F6',
  },
  requesterAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#1D5FE0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  requesterAvatarText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },
  requesterName: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '800',
  },
  requesterMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 1,
  },
  requesterReg: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '600',
  },
  requesterDot: {
    color: '#94A3B8',
    fontSize: 11,
  },
  requesterDept: {
    color: colors.blue,
    fontSize: 11,
    fontWeight: '700',
  },
  offerCountBadge: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  offerCountText: {
    color: colors.blue,
    fontSize: 11,
    fontWeight: '800',
  },
  myRequestBadge: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  myRequestBadgeText: {
    color: colors.blue,
    fontSize: 12,
    fontWeight: '800',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  myOfferStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  myOfferNotice: {
    color: colors.blue,
    fontSize: 12,
    fontWeight: '700',
  },
  eyebrow: {
    color: colors.blue,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '600',
  },
  textArea: {
    minHeight: 80,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 11,
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: colors.text,
    textAlignVertical: 'top',
  },
  monoInput: {
    fontFamily: 'monospace',
    fontSize: 11,
    minHeight: 64,
  },
  manualBlock: {
    gap: 6,
  },

  /* CAMPUS PRESETS SECTION */
  presetsSection: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: 14,
    gap: 10,
  },
  presetsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingHorizontal: 14,
  },
  presetsEyebrow: {
    color: colors.blue,
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  presetsTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
  },
  presetsHint: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '600',
  },
  categoryPillsScroll: {
    paddingHorizontal: 14,
    gap: 6,
    paddingBottom: 2,
  },
  categoryPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  categoryPillActive: {
    backgroundColor: colors.blue,
    borderColor: colors.blue,
  },
  categoryPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.muted,
  },
  categoryPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  presetsScroll: {
    paddingHorizontal: 14,
    gap: 10,
  },
  presetCard: {
    width: 170,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: colors.line,
    overflow: 'hidden',
  },
  presetCardSelected: {
    borderColor: colors.blue,
    backgroundColor: '#EFF6FF',
    borderWidth: 2,
  },
  presetImage: {
    width: '100%',
    height: 90,
    backgroundColor: '#E2E8F0',
  },
  presetContent: {
    padding: 10,
    gap: 5,
  },
  presetBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  presetIcon: {
    fontSize: 16,
  },
  presetBadge: {
    backgroundColor: '#E0E7FF',
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  presetBadgeText: {
    color: '#3730A3',
    fontSize: 9,
    fontWeight: '800',
  },
  presetItemTitle: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 16,
  },
  presetCategory: {
    color: colors.muted,
    fontSize: 10,
  },
  presetActionPill: {
    backgroundColor: colors.navySoft,
    borderRadius: 8,
    paddingVertical: 4,
    alignItems: 'center',
    marginTop: 3,
  },
  presetActionText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
  },
  presetMiniTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
  },
  presetMiniIcon: {
    fontSize: 11,
  },
  presetMiniLabel: {
    color: colors.blue,
    fontSize: 10,
    fontWeight: '700',
  },
  presetActiveNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  presetActiveText: {
    color: colors.blueDark,
    fontSize: 12,
    fontWeight: '700',
  },
  presetClearText: {
    color: colors.danger,
    fontSize: 12,
    fontWeight: '800',
  },

  /* OFFERS IN MY REQUESTS */
  offersBox: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 10,
    gap: 10,
  },
  offersTitle: {
    color: colors.navy,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  offerCardWithPhoto: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
    gap: 10,
  },
  offerPhotoContainer: {
    width: '100%',
    height: 150,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#E2E8F0',
    position: 'relative',
  },
  offerPhoto: {
    width: '100%',
    height: '100%',
  },
  photoInspectBadge: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  photoInspectText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  offerDetailsCol: {
    gap: 8,
  },
  offerHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  offerName: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
  },
  lendingScheduleBox: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    padding: 10,
    gap: 7,
  },
  scheduleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  scheduleIcon: {
    fontSize: 16,
  },
  scheduleSmallLabel: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  scheduleValue: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
  },
  deadlineHighlightRow: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 8,
    padding: 8,
  },
  deadlineIcon: {
    fontSize: 18,
  },
  deadlineAlertLabel: {
    color: '#B45309',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  deadlineAlertValue: {
    color: '#92400E',
    fontSize: 13,
    fontWeight: '800',
  },
  offerMessage: {
    color: '#334155',
    fontSize: 12,
    lineHeight: 18,
    fontStyle: 'italic',
  },
  offerActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  smallButton: {
    minHeight: 38,
    paddingHorizontal: 12,
  },

  /* MY OFFERS TAB */
  myOfferPhotoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 8,
    borderWidth: 1,
    borderColor: colors.line,
  },
  myOfferPhoto: {
    width: 60,
    height: 60,
    borderRadius: 8,
    backgroundColor: '#CBD5E1',
  },
  myOfferPhotoLabel: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
  },
  myOfferReturnNotice: {
    color: '#B45309',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },

  hint: {
    backgroundColor: '#f8fafc',
    borderLeftWidth: 3,
    borderLeftColor: colors.blue,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
  },
  dueRow: {
    flexDirection: 'row',
    gap: 16,
    backgroundColor: colors.bg,
    borderRadius: 10,
    padding: 11,
  },
  dueLabel: {
    color: colors.muted,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  dueValue: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  footerNote: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
    marginTop: 4,
  },
  choiceRow: {
    flexDirection: 'row',
    gap: 7,
  },
  choice: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#ffffff',
  },
  choiceActive: {
    borderColor: colors.blue,
    backgroundColor: '#eff6ff',
  },
  choiceLabel: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '700',
  },
  choiceLabelActive: {
    color: colors.blue,
  },
  choiceHint: {
    color: colors.muted,
    fontSize: 9,
  },
  choiceHintActive: {
    color: colors.blue,
  },

  /* MODAL STYLES */
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    justifyContent: 'flex-end',
  },
  offerModalScrollCard: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    maxHeight: '92%',
    padding: 18,
  },
  busyIndicator: {
    marginTop: 8,
  },
  modalHeaderBox: {
    gap: 4,
    marginBottom: 12,
  },
  modalEyebrow: {
    color: colors.blue,
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  modalTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
    lineHeight: 23,
  },
  modalSectionCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
    gap: 8,
    marginBottom: 12,
  },
  modalSectionHeading: {
    color: colors.navy,
    fontSize: 13,
    fontWeight: '800',
  },
  modalSectionSubtitle: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
  },
  attachedPhotoContainer: {
    position: 'relative',
    height: 160,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
  },
  attachedPhotoPreview: {
    width: '100%',
    height: '100%',
  },
  removePhotoButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.88)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  removePhotoText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  photoButtonRow: {
    flexDirection: 'row',
    gap: 8,
  },
  photoActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: colors.blue,
    borderRadius: 10,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
  },
  photoActionIcon: {
    fontSize: 15,
  },
  photoActionLabel: {
    color: colors.blue,
    fontSize: 12,
    fontWeight: '700',
  },
  presetPhotoButton: {
    borderColor: '#4338CA',
    backgroundColor: '#EEF2FF',
  },
  presetPhotoLabel: {
    color: '#4338CA',
    fontSize: 12,
    fontWeight: '700',
  },
  quickPresetRowWrapper: {
    marginTop: 8,
    gap: 6,
  },
  quickPresetHeading: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  quickPresetScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  quickPresetItem: {
    width: 84,
    alignItems: 'center',
    gap: 4,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.line,
    paddingBottom: 4,
  },
  quickPresetThumb: {
    width: '100%',
    height: 52,
    backgroundColor: '#E2E8F0',
  },
  quickPresetTitle: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.text,
    paddingHorizontal: 3,
    textAlign: 'center',
  },
  pillsWrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  optionPill: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
    backgroundColor: '#FFFFFF',
  },
  optionPillActive: {
    borderColor: colors.blue,
    backgroundColor: colors.blue,
  },
  optionPillText: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '600',
  },
  optionPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  calculatedDeadlineBanner: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 10,
    padding: 10,
    gap: 2,
    marginTop: 6,
  },
  calculatedDeadlineTitle: {
    color: '#92400E',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  calculatedDeadlineValue: {
    color: '#78350F',
    fontSize: 15,
    fontWeight: '900',
  },
  calculatedDeadlineNotice: {
    color: '#92400E',
    fontSize: 10,
  },
  modalActionButtons: {
    gap: 8,
    marginTop: 4,
    marginBottom: 20,
  },

  /* PHOTO PREVIEW ENLARGE MODAL */
  previewBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  previewCard: {
    width: '100%',
    alignItems: 'center',
    gap: 14,
  },
  enlargedPhoto: {
    width: '100%',
    height: 380,
    borderRadius: 12,
  },
  closePreviewBtn: {
    backgroundColor: 'rgba(255,255,255,0.22)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  closePreviewText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
