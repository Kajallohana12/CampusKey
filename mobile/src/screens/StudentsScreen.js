import {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {api} from '../api/client';
import CredentialsModal from '../components/CredentialsModal';
import Field from '../components/Field';
import PrimaryButton from '../components/PrimaryButton';
import ScreenHeader from '../components/ScreenHeader';
import {colors} from '../theme';

const emptyForm = {
  fullName: '',
  regNo: '',
  departmentId: '',
  email: '',
  phone: '',
  program: '',
  batch: '',
  semester: '',
};

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString();
}

export default function StudentsScreen({user, onBack}) {
  const isSuperAdmin = user.role === 'SuperAdmin';
  const [departments, setDepartments] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setRows(await api.listStudents());
    } catch (err) {
      setError(err.message);
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    let active = true;

    api
      .departments()
      .then((list) => {
        if (!active) return;
        setDepartments(list);
        setForm((current) => ({
          ...current,
          departmentId: isSuperAdmin
            ? current.departmentId || list[0]?.id || ''
            : user.departmentId ?? '',
        }));
      })
      .catch((err) => {
        if (active) setError(err.message);
      });

    return () => {
      active = false;
    };
  }, [isSuperAdmin, user.departmentId]);

  function update(field) {
    return (value) => setForm((current) => ({...current, [field]: value}));
  }

  async function submit() {
    if (busy) return;

    const fullName = form.fullName.trim();
    const regNo = form.regNo.trim();
    const semester = form.semester.trim();

    if (fullName.length < 3) {
      setError('Enter the student’s full name.');
      return;
    }
    if (regNo.length < 3) {
      setError('Enter a registration number.');
      return;
    }
    if (!isSuperAdmin && !user.departmentId) {
      setError('Your account is not assigned to a department.');
      return;
    }
    if (!form.departmentId) {
      setError('Select a department.');
      return;
    }
    if (semester && (Number(semester) < 1 || Number(semester) > 16)) {
      setError('Semester must be between 1 and 16.');
      return;
    }

    setError('');
    setBusy(true);
    try {
      const result = await api.createStudent({
        fullName,
        regNo,
        departmentId: isSuperAdmin ? form.departmentId : null,
        email: form.email.trim() || null,
        phone: form.phone.trim() || null,
        program: form.program.trim() || null,
        batch: form.batch.trim() || null,
        semester: semester ? Number(semester) : null,
      });
      setCreated(result);
      setForm((current) => ({
        ...emptyForm,
        departmentId: current.departmentId,
      }));
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const ownDepartment = departments.find(
    (department) => department.id === user.departmentId,
  );

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Student accounts"
        onBack={onBack}
        right={
          <Pressable
            accessibilityRole="button"
            disabled={loading}
            hitSlop={10}
            onPress={load}
            style={({pressed}) => pressed && styles.pressed}>
            <Text style={[styles.refresh, loading && styles.refreshDisabled]}>
              Refresh
            </Text>
          </Pressable>
        }
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <Text style={styles.scope}>
            Create an account when a student is admitted without the public
            form. Department Admins are limited to their own department.
          </Text>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <View style={styles.card}>
            <Text style={styles.eyebrow}>Direct enrolment</Text>
            <Text style={styles.cardTitle}>Create student account</Text>
            <Text style={styles.muted}>
              The registration number becomes the username. Enter an email to
              send a one-time temporary password; otherwise share the
              credentials shown after creation. The student must change the
              password at first sign-in.
            </Text>

            <Field
              label="Full name"
              value={form.fullName}
              onChangeText={update('fullName')}
              autoCapitalize="words"
            />
            <Field
              label="Registration number"
              value={form.regNo}
              onChangeText={update('regNo')}
              placeholder="e.g. 2380111"
              autoCapitalize="none"
              autoCorrect={false}
            />

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Department</Text>
              {isSuperAdmin ? (
                departments.length === 0 ? (
                  <Text style={styles.muted}>No departments available.</Text>
                ) : (
                  <View style={styles.departmentGrid}>
                    {departments.map((department) => {
                      const selected = department.id === form.departmentId;
                      return (
                        <Pressable
                          key={department.id}
                          accessibilityRole="radio"
                          accessibilityState={{selected}}
                          onPress={() => update('departmentId')(department.id)}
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
                )
              ) : (
                <View style={styles.lockedDepartment}>
                  <Text style={styles.lockedValue}>
                    {ownDepartment?.name ?? 'Your department'}
                  </Text>
                  <Text style={styles.muted}>Locked to your department.</Text>
                </View>
              )}
            </View>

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
            <Field
              label="Semester (optional)"
              value={form.semester}
              onChangeText={update('semester')}
              placeholder="e.g. 1"
              keyboardType="number-pad"
            />
            <Field
              label="Email (for credentials, optional)"
              value={form.email}
              onChangeText={update('email')}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Field
              label="Phone (optional)"
              value={form.phone}
              onChangeText={update('phone')}
              keyboardType="phone-pad"
            />

            <PrimaryButton
              title="Create student account"
              busy={busy}
              disabled={!form.departmentId}
              onPress={submit}
              style={styles.submit}
            />
          </View>

          <Text style={styles.sectionTitle}>Students in scope</Text>
          {loading ? (
            <View style={styles.empty}>
              <ActivityIndicator color={colors.blue} />
              <Text style={styles.muted}>Loading students…</Text>
            </View>
          ) : rows.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.muted}>No student accounts in scope yet.</Text>
            </View>
          ) : (
            rows.map((student) => (
              <View key={student.id} style={styles.studentCard}>
                <View style={styles.studentTop}>
                  <View style={styles.studentIdentity}>
                    <Text style={styles.name}>{student.fullName}</Text>
                    <Text style={styles.regNo}>{student.username}</Text>
                  </View>
                  <View
                    style={[
                      styles.badge,
                      !student.mustChangePassword && styles.badgeActive,
                    ]}>
                    <Text
                      style={[
                        styles.badgeText,
                        !student.mustChangePassword && styles.badgeTextActive,
                      ]}>
                      {student.mustChangePassword ? 'Temporary' : 'Active'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.meta}>
                  {student.departmentName ?? 'No department'} ·{' '}
                  {student.program ?? 'No program'}
                  {student.batch ? ` · ${student.batch}` : ''}
                </Text>
                <Text style={styles.meta}>
                  {student.semester
                    ? `Semester ${student.semester} · `
                    : ''}
                  Created {formatDate(student.createdAtUtc)}
                </Text>
              </View>
            ))
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <CredentialsModal
        visible={Boolean(created)}
        fullName={created?.student.fullName}
        email={created?.student.email}
        emailSent={created?.emailSent}
        username={created?.username}
        temporaryPassword={created?.temporaryPassword}
        onClose={() => setCreated(null)}
      />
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
  refreshDisabled: {
    opacity: 0.45,
  },
  pressed: {
    opacity: 0.65,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
    gap: 16,
  },
  scope: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  error: {
    backgroundColor: colors.dangerBg,
    color: colors.danger,
    borderRadius: 10,
    padding: 11,
    fontSize: 13,
    lineHeight: 19,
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
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  cardTitle: {
    color: colors.text,
    fontSize: 21,
    fontWeight: '800',
  },
  muted: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '600',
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
  lockedDepartment: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 11,
    backgroundColor: '#f8fafc',
    padding: 12,
    gap: 2,
  },
  lockedValue: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  submit: {
    marginTop: 4,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
    marginTop: 4,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: 32,
    gap: 10,
  },
  studentCard: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    padding: 15,
    gap: 6,
  },
  studentTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  studentIdentity: {
    flex: 1,
    gap: 2,
  },
  name: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  regNo: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  badge: {
    backgroundColor: '#fef3c7',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  badgeActive: {
    backgroundColor: colors.successBg,
  },
  badgeText: {
    color: '#b45309',
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  badgeTextActive: {
    color: colors.success,
  },
  meta: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
  },
});
