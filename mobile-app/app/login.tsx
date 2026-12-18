import Constants from 'expo-constants';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Image, Keyboard, Platform, View } from 'react-native';
import { Text } from '@/platform/defter';

import { Field, Screen } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { authMessage, signInDestination, teacherNeedsDocument } from '@/lib/auth-guards';
import { Action, IconButton, Notice, Panel, Waiting } from '@/platform/components';
import { usePlatform } from '@/platform/PlatformContext';

export default function LoginScreen() {
  const params = useLocalSearchParams<{ next?: string; email?: string }>();
  const { palette } = usePlatform();
  const { signIn, signInWithGoogle, sendPasswordReset, userId, loading, profile } = useAuth();
  const [email, setEmail] = useState(() => typeof params.email === 'string' ? params.email : '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [recover, setRecover] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const googleAvailable = Platform.OS !== 'web' && Constants.executionEnvironment !== 'storeClient';
  const next = teacherNeedsDocument(profile) ? 'profile' : signInDestination(params.next);

  async function submit() {
    setError(''); setNotice('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setError('Geçerli bir e-posta adresi gir.'); return; }
    if (!recover && !password) { setError('Şifreni gir.'); return; }
    Keyboard.dismiss(); setBusy(true);
    try {
      if (recover) {
        await sendPasswordReset(email);
        setNotice('Bu adresle kayıtlı bir hesap varsa şifre yenileme bağlantısı gönderildi. Bağlantıyı bu cihazda aç.');
      } else await signIn(email, password);
    } catch (caught) {
      setError(authMessage(caught, recover ? 'Şifre yenileme isteği gönderilemedi. Tekrar dene.' : 'Giriş yapılamadı. Bağlantını kontrol edip tekrar dene.'));
    } finally { setBusy(false); }
  }

  async function google() {
    setError(''); setNotice(''); setBusy(true);
    try {
      const signedIn = await signInWithGoogle();
      if (!signedIn) setNotice('Google ile giriş iptal edildi.');
    } catch (caught) {
      setError(authMessage(caught, 'Google ile giriş tamamlanamadı. Tekrar dene.'));
    } finally { setBusy(false); }
  }

  if (userId && !recover && !busy) return loading ? <Waiting /> : <Redirect href={`/(app)/${next}`} />;

  return <Screen compact>
    <View style={{ alignItems: 'center', paddingVertical: 14, gap: 12 }}>
      <Image source={require('../assets/logo.png')} accessibilityIgnoresInvertColors style={{ width: 68, height: 68, borderRadius: 14 }} />
      <Text style={{ fontSize: 15, fontWeight: '700', color: palette.primary }}>Kemal Öğretmenim</Text>
      <Text accessibilityRole="header" style={{ color: palette.text, textAlign: 'center', fontSize: 27, fontWeight: '700' }}>{recover ? 'Şifreni yenile' : 'Hoş geldin'}</Text>
    </View>
    <Panel>
      <Field label="E-posta" value={email} onChangeText={setEmail} autoComplete="email" keyboardType="email-address" textContentType="emailAddress" autoCorrect={false} editable={!busy} returnKeyType={recover ? 'send' : 'next'} onSubmitEditing={recover ? () => void submit() : undefined} />
      {!recover && <View style={{ gap: 4 }}>
        <Field label="Şifre" value={password} onChangeText={setPassword} secureTextEntry={!showPassword} autoComplete="current-password" textContentType="password" editable={!busy} returnKeyType="go" onSubmitEditing={() => void submit()} style={{ paddingRight: 55 }} />
        <View style={{ position: 'absolute', right: 0, bottom: 2 }}><IconButton label={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'} icon={showPassword ? 'eye-off-outline' : 'eye-outline'} onPress={() => setShowPassword(visible => !visible)} /></View>
      </View>}
      {!!error && <Notice text={error} />}
      {!!notice && <Notice text={notice} />}
      <Action label={busy ? 'Bekleyin…' : recover ? 'Yenileme bağlantısı gönder' : 'Giriş yap'} icon={recover ? 'mail-outline' : 'log-in-outline'} onPress={() => void submit()} disabled={busy || loading} />
      {googleAvailable && !recover && <Action label="Google ile devam et" icon="logo-google" secondary onPress={() => void google()} disabled={busy || loading} />}
      <Action label={recover ? 'Girişe dön' : 'Şifremi unuttum'} secondary disabled={busy} onPress={() => { setRecover(value => !value); setNotice(''); setError(''); }} />
    </Panel>
    {!recover && <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
      <Action label="Hesap oluştur" secondary disabled={busy} onPress={() => router.push('/register')} />
      <Action label="Misafir olarak devam et" secondary disabled={busy} onPress={() => router.replace('/(app)/today')} />
    </View>}
  </Screen>;
}
