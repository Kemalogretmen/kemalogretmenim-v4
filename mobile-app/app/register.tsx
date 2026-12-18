import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/platform/defter';

import { Button, Card, Field, Header, Screen, SelectField } from '@/components/ui';
import { radius, spacing } from '@/constants/theme';
import { useMobileColors } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { authMessage } from '@/lib/auth-guards';
import {
  branchOptions,
  gradeOptions,
  loadCities,
  loadDistricts,
  loadSchools,
  manualSchoolOption,
  roleOptions,
  type Option,
  type SchoolOption,
  teacherBranchOptions,
} from '@/services/schoolOptions';
import type { UserRole } from '@/types/domain';

export default function RegisterScreen() {
  const colors = useMobileColors();
  const localStyles = createLocalStyles(colors);
  const { signUp } = useAuth();
  const [role, setRole] = useState<UserRole>('student');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [schoolId, setSchoolId] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [gradeLevel, setGradeLevel] = useState('');
  const [branch, setBranch] = useState('');
  const [cities, setCities] = useState<Option[]>([]);
  const [districts, setDistricts] = useState<Option[]>([]);
  const [schools, setSchools] = useState<SchoolOption[]>([]);
  const [busy, setBusy] = useState(false);

  const isParent = role === 'parent';
  const isManualSchool = schoolId === manualSchoolOption.value;

  useEffect(() => {
    loadCities().then(setCities).catch(() => setCities([]));
  }, []);

  useEffect(() => {
    let active = true;
    setDistrict('');
    setSchoolId('');
    setSchoolName('');
    setSchools([]);
    if (!city) {
      setDistricts([]);
      return;
    }
    setDistricts([]);
    loadDistricts(city).then(items => { if (active) setDistricts(items); }).catch(() => { if (active) setDistricts([]); });
    return () => { active = false; };
  }, [city]);

  useEffect(() => {
    let active = true;
    setSchoolId('');
    setSchoolName('');
    if (!city || !district || isParent) {
      setSchools([]);
      return;
    }
    setSchools([]);
    loadSchools(city, district).then(items => { if (active) setSchools(items); }).catch(() => { if (active) setSchools([manualSchoolOption]); });
    return () => { active = false; };
  }, [city, district, isParent]);

  function selectSchool(value: string) {
    setSchoolId(value);
    const selected = schools.find((item) => item.value === value);
    setSchoolName(selected && selected.value !== manualSchoolOption.value ? selected.name : '');
  }

  async function submit() {
    if (!email || !password || !firstName) {
      Alert.alert('Eksik bilgi', 'E-posta, şifre ve ad alanları zorunlu.');
      return;
    }
    if (!isParent && (!city || !district || !schoolName.trim())) {
      Alert.alert('Eksik bilgi', 'Şehir, ilçe ve okul bilgilerini seçmelisin.');
      return;
    }
    if (role === 'student' && !gradeLevel) {
      Alert.alert('Eksik bilgi', 'Öğrenci kaydı için sınıf seçmelisin.');
      return;
    }
    if (role === 'teacher' && !branch) {
      Alert.alert('Eksik bilgi', 'Öğretmen kaydı için branş seç.');
      return;
    }
    setBusy(true);
    try {
      const result = await signUp({
        email,
        password,
        role,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        city,
        district,
        schoolId: schoolId && !isManualSchool ? schoolId : null,
        schoolName,
        schoolMissing: isManualSchool,
        gradeLevel: gradeLevel ? Number(gradeLevel) : null,
        branch,
      });
      if (result === 'verify-email') {
        Alert.alert('E-postanı doğrula', role === 'teacher'
          ? 'E-postandaki bağlantıyı bu cihazda aç. Ardından öğretmen belgeni profilinden yükle.'
          : 'Kaydını tamamlamak için e-postandaki doğrulama bağlantısını bu cihazda aç.');
        router.replace('/login');
      } else router.replace(role === 'teacher' ? '/(app)/profile' : '/(app)/home');
    } catch (caught) {
      Alert.alert('Kayıt yapılamadı', authMessage(caught, 'Bilgilerini ve bağlantını kontrol edip tekrar dene.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen compact>
      <Header title="Kayıt Ol" subtitle="Rolünü seç, bilgilerini doldur ve mobil panele geç." />
      <Card>
        <View style={localStyles.roleRow}>
          {roleOptions.map((item) => (
            <Pressable key={item.value} accessibilityRole="radio" accessibilityState={{ checked: role === item.value }} disabled={busy} onPress={() => { setRole(item.value as UserRole); setBranch(''); }} style={[localStyles.roleButton, role === item.value && localStyles.roleButtonActive]}>
              <Text style={[localStyles.roleText, role === item.value && localStyles.roleTextActive]}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
        <Field label="Ad" value={firstName} onChangeText={setFirstName} autoCapitalize="words" />
        <Field label="Soyad" value={lastName} onChangeText={setLastName} autoCapitalize="words" />
        <Field label="E-posta" value={email} onChangeText={setEmail} keyboardType="email-address" />
        <Field label="Şifre" value={password} onChangeText={setPassword} secureTextEntry />
        {role !== 'parent' ? (
          <>
            <SelectField label="Şehir" value={city} onChange={setCity} options={cities} placeholder="Şehir seçiniz" />
            <SelectField label="İlçe" value={district} onChange={setDistrict} options={districts} placeholder={city ? 'İlçe seçiniz' : 'Önce şehir seçiniz'} disabled={!city} />
            <SelectField label="Okul" value={schoolId} onChange={selectSchool} options={schools} placeholder={district ? 'Okul seçiniz' : 'Önce il ve ilçe seçiniz'} disabled={!district} />
            {isManualSchool ? <Field label="Okul adı" value={schoolName} onChangeText={setSchoolName} autoCapitalize="words" /> : null}
          </>
        ) : null}
        {role === 'student' ? (
          <>
            <SelectField label="Sınıf" value={gradeLevel} onChange={setGradeLevel} options={gradeOptions} />
            <SelectField label="Şube" value={branch} onChange={setBranch} options={branchOptions} placeholder="Şube seçiniz" />
          </>
        ) : null}
        {role === 'teacher' ? (
          <>
            <SelectField label="Branş / Sınıf" value={branch} onChange={setBranch} options={teacherBranchOptions} placeholder="Branş seçiniz" />
            <Text style={localStyles.helpText}>Öğretmen hesabının onaylanması için kayıt sonrasında profilinden öğretmen kimliğini veya çalışma belgeni yüklemen gerekir.</Text>
          </>
        ) : null}
        <Button title="Kayıt Ol" icon="person-add-outline" onPress={submit} disabled={busy} />
        <Button title="Girişe dön" variant="ghost" onPress={() => router.back()} />
      </Card>
    </Screen>
  );
}

const createLocalStyles = (colors: ReturnType<typeof useMobileColors>) => StyleSheet.create({
  roleRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  roleButton: {
    borderColor: colors.border,
    borderRadius: radius.sm,
    borderWidth: 1,
    flex: 1,
    padding: spacing.sm,
  },
  roleButtonActive: {
    backgroundColor: colors.purple,
    borderColor: colors.purple,
  },
  roleText: {
    color: colors.slate,
    fontWeight: '900',
    textAlign: 'center',
  },
  roleTextActive: {
    color: colors.white,
  },
  helpText: {
    color: colors.slate,
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 18,
  },
});
