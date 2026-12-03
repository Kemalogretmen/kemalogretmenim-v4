import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Field, Header, Screen } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { authMessage } from '@/lib/auth-guards';
import { Action, Notice, Panel, Waiting } from '@/platform/components';

export default function ResetPassword() {
  const { recoveringPassword, loading, resetPassword, signOut } = useAuth();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (password.length < 8 || password !== confirmation) {
      setMessage(password.length < 8 ? 'En az 8 karakterli bir şifre belirle.' : 'İki şifre aynı olmalı.');
      return;
    }
    setBusy(true); setMessage('');
    try { await resetPassword(password); router.replace('/(app)/home'); }
    catch (caught) { setMessage(authMessage(caught, 'Şifre yenilenemedi. Tekrar dene.')); }
    finally { setBusy(false); }
  }

  if (!recoveringPassword && !busy) return loading ? <Waiting /> : <Redirect href="/login" />;
  return <Screen compact>
    <Header title="Yeni şifreni belirle" />
    <Panel>
      <Field label="Yeni şifre" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" editable={!busy} />
      <Field label="Yeni şifreyi tekrarla" value={confirmation} onChangeText={setConfirmation} secureTextEntry autoComplete="new-password" editable={!busy} returnKeyType="go" onSubmitEditing={() => { if (!busy) void submit(); }} />
      {!!message && <Notice text={message} />}
      <Action label={busy ? 'Kaydediliyor…' : 'Şifreyi kaydet'} icon="checkmark-outline" onPress={() => void submit()} disabled={busy} />
      <Action label="Vazgeç ve çıkış yap" secondary disabled={busy} onPress={() => { void signOut().finally(() => router.replace('/login')); }} />
    </Panel>
  </Screen>;
}
