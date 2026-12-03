import * as Linking from 'expo-linking';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';

import { LoadingState, Screen } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { teacherNeedsDocument } from '@/lib/auth-guards';
import { Action, Notice } from '@/platform/components';

export default function AuthCallbackScreen() {
  const url = Linking.useLinkingURL();
  const { loading, profile, userId, error, recoveringPassword, handleAuthCallbackUrl } = useAuth();
  const [status, setStatus] = useState<'waiting' | 'done' | 'failed'>('waiting');

  useEffect(() => {
    if (!url) {
      const timeout = setTimeout(() => setStatus('failed'), 3000);
      return () => clearTimeout(timeout);
    }
    let active = true;
    void handleAuthCallbackUrl(url).then(verified => { if (active) setStatus(verified ? 'done' : 'failed'); });
    return () => { active = false; };
  }, [url, handleAuthCallbackUrl]);

  if (status === 'done' && !loading && userId) {
    if (recoveringPassword) return <Redirect href="/reset-password" />;
    return <Redirect href={teacherNeedsDocument(profile) ? '/(app)/profile' : '/(app)/home'} />;
  }
  return <Screen compact>
    {status === 'failed' ? <>
      <Notice text={error || 'Bu bağlantı doğrulanamadı. Giriş ekranından tekrar dene.'} />
      <Action label="Giriş ekranına dön" onPress={() => router.replace('/login')} />
    </> : <LoadingState />}
  </Screen>;
}
