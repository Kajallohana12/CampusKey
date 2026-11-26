import {useCallback, useEffect, useState} from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {api} from '../api/client';
import Field from '../components/Field';
import PrimaryButton from '../components/PrimaryButton';
import ScreenHeader from '../components/ScreenHeader';
import {colors} from '../theme';

const emptyForm = {
  fullName: '',
  regNo: '',
  email: '',
  phone: '',
  program: '',
  batch: '',
  departmentId: '',
};

function DepartmentPicker({departments, value, onChange}) {
  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>Department</Text>
      {departments.length === 0 ? (
        <Text style={styles.hint}>No departments are available yet.</Text>
      ) : (
        <View style={styles.departmentGrid}>
          {departments.map((department) => {
            const selected = department.id === value;
            return (
              <Pressable
                key={department.id}
                accessibilityRole="radio"
                accessibilityState={{selected}}
                onPress={() => onChange(department.id)}
                style={({pressed}) => [
                  styles.department,
                  selected && styles.departmentSelected,
                  pressed && styles.pressed,
                ]}>
                <Text
                  style={[
                    styles.departmentCode,
                    selected && styles.departmentTextSelected,
                  ]}>
                  {department.code}
                </Text>
                <Text
                  numberOfLines={2}
                  style={[
                    styles.departmentName,
                    selected && styles.departmentTextSelected,
                  ]}>
                  {department.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

export default function ApplyScreen({onBack}) {
  const [departments, setDepartments] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [departmentError, setDepartmentError] = useState('');
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(null);

  const loadDepartments = useCallback(async () => {
    setDepartmentError('');
    try {
      const list = await api.departments();
      setDepartments(list);
      setForm((current) =>
        current.departmentId
          ? current
          : {...current, departmentId: list[0]?.id ?? ''},
      );
    } catch (err) {
      setDepartmentError(err.message);
    }
  }, []);

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

  function update(field) {
    return (value) => setForm((current) => ({...current, [field]: value}));
  }

  async function submit() {
    if (busy) return;

    const fullName = form.fullName.trim();
    const regNo = form.regNo.trim();
    const email = form.email.trim();

    if (fullName.length < 3) {
      setError('Enter your full name as it appears on your admission record.');
      return;
    }
    if (regNo.length < 3) {
      setError('Enter your registration number.');
      return;
    }
    if (!form.departmentId) {
      setError('Choose your department.');
      return;
    }
    if (!email || !email.includes('@')) {
      setError(
        'Enter the email address where your CampusKey credentials should be sent.',
      );
      return;
    }

    setError('');
    setBusy(true);

    try {
      const application = await api.submitAdmission({
        fullName,
        regNo,
        departmentId: form.departmentId,
        email,
        phone: form.phone.trim() || null,
        program: form.program.trim() || null,
        batch: form.batch.trim() || null,
      });
      setSubmitted(application);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.screen}>
      <ScreenHeader title="Admission application" onBack={onBack} />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          {submitted ? (
            <View style={styles.card}>
              <Text style={styles.eyebrow}>Application received</Text>
              <Text style={styles.title}>Thanks, {submitted.fullName}.</Text>
              <Text style={styles.body}>
                Your application for{' '}
                <Text style={styles.strong}>{submitted.departmentName}</Text> is
                now with the department administration.
              </Text>

              <View style={styles.referenceBox}>
                <Text style={styles.referenceLabel}>Reference</Text>
                <Text selectable style={styles.reference}>
                  {submitted.id}
                </Text>
              </View>

              <Text style={styles.body}>
                Status: <Text style={styles.strong}>{submitted.status}</Text>
              </Text>
              <Text style={styles.muted}>
                If approved, your registration number{' '}
                <Text style={styles.strong}>{submitted.regNo}</Text> becomes your
                username and your one-time temporary password will be emailed to{' '}
                <Text style={styles.strong}>{submitted.email}</Text>. You will
                choose a new password on first sign-in.
              </Text>

              <PrimaryButton
                title="Back to sign in"
                onPress={onBack}
                style={styles.submit}
              />
            </View>
          ) : (
            <>
              <View style={styles.intro}>
                <Text style={styles.eyebrow}>Public admission form</Text>
                <Text style={styles.title}>Apply for a CampusKey ID</Text>
                <Text style={styles.body}>
                  Enter your details exactly as they appear on your admission
                  record. The department administration will review the
                  application.
                </Text>
              </View>

              <View style={styles.card}>
                {error ? <Text style={styles.error}>{error}</Text> : null}
                {departmentError ? (
                  <>
                    <Text style={styles.error}>{departmentError}</Text>
                    <PrimaryButton
                      title="Retry departments"
                      variant="ghost"
                      onPress={loadDepartments}
                    />
                  </>
                ) : null}

                <Field
                  label="Full name"
                  value={form.fullName}
                  onChangeText={update('fullName')}
                  autoCapitalize="words"
                  autoComplete="name"
                  textContentType="name"
                />
                <Field
                  label="Registration number"
                  value={form.regNo}
                  onChangeText={update('regNo')}
                  placeholder="e.g. 2380111"
                  autoCapitalize="none"
                  autoCorrect={false}
                />

                <DepartmentPicker
                  departments={departments}
                  value={form.departmentId}
                  onChange={update('departmentId')}
                />

                <Field
                  label="Email (used for your credentials)"
                  value={form.email}
                  onChangeText={update('email')}
                  placeholder="you@gmail.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  textContentType="emailAddress"
                />
                <Field
                  label="Phone (optional)"
                  value={form.phone}
                  onChangeText={update('phone')}
                  keyboardType="phone-pad"
                  autoComplete="tel"
                  textContentType="telephoneNumber"
                />
                <Field
                  label="Program (optional)"
                  value={form.program}
                  onChangeText={update('program')}
                  placeholder="e.g. BS Computer Science"
                  autoCapitalize="words"
                />
                <Field
                  label="Batch (optional)"
                  value={form.batch}
                  onChangeText={update('batch')}
                  placeholder="e.g. 2026"
                  keyboardType="number-pad"
                />

                <PrimaryButton
                  title="Submit application"
                  busy={busy}
                  disabled={departments.length === 0}
                  onPress={submit}
                  style={styles.submit}
                />
                <Pressable onPress={onBack} style={styles.cancel}>
                  <Text style={styles.cancelText}>Cancel</Text>
                </Pressable>
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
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
    padding: 20,
    paddingBottom: 40,
    gap: 18,
  },
  intro: {
    gap: 8,
  },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 18,
    padding: 18,
    gap: 14,
  },
  eyebrow: {
    color: colors.blue,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  title: {
    color: colors.text,
    fontSize: 27,
    fontWeight: '800',
    lineHeight: 33,
  },
  body: {
    color: colors.text,
    fontSize: 14,
    lineHeight: 21,
  },
  muted: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 20,
  },
  strong: {
    fontWeight: '700',
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '600',
  },
  hint: {
    color: colors.muted,
    fontSize: 12,
  },
  departmentGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  department: {
    flexBasis: '47%',
    flexGrow: 1,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 11,
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 2,
  },
  departmentSelected: {
    borderColor: colors.blue,
    backgroundColor: '#eff6ff',
  },
  departmentCode: {
    color: colors.blue,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  departmentName: {
    color: colors.text,
    fontSize: 12,
    lineHeight: 16,
  },
  departmentTextSelected: {
    color: colors.navy,
  },
  pressed: {
    opacity: 0.7,
  },
  submit: {
    marginTop: 4,
  },
  cancel: {
    alignItems: 'center',
    paddingVertical: 5,
  },
  cancelText: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '600',
  },
  error: {
    backgroundColor: colors.dangerBg,
    color: colors.danger,
    borderRadius: 10,
    padding: 11,
    fontSize: 13,
    lineHeight: 19,
  },
  referenceBox: {
    backgroundColor: colors.bg,
    borderRadius: 12,
    padding: 13,
    gap: 4,
  },
  referenceLabel: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  reference: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
});
