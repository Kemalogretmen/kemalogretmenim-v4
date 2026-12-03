import { router } from 'expo-router';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Alert, Platform } from 'react-native';
import { APP_CONFIG } from '@/constants/config';
import type { LearningModule } from './catalog';
import { resolveActivity, type ActivityDestination } from './activityRoutes';

export function followActivity(destination: ActivityDestination, title?: string) {
  if (destination.kind === 'native') {
    router.navigate({ pathname: destination.pathname, params: destination.params ?? {} });
    return;
  }
  if (destination.kind === 'document') {
    openWebActivity(destination.url, title);
    return;
  }
  if (destination.kind === 'invalid') {
    Alert.alert('Bağlantı açılamadı', 'Bu içerik için geçerli bir bağlantı bulunamadı.');
    return;
  }
  const target = new URL(destination.url);
  const work = Platform.OS !== 'web' && target.protocol === 'https:' && !/\.apk$/i.test(target.pathname)
    ? WebBrowser.openBrowserAsync(target.href)
    : Linking.openURL(target.href);
  void work.catch(() => Alert.alert('Bağlantı açılamadı', 'Bağlantıyı kontrol edip yeniden dene.'));
}

export function openModule(item: LearningModule, visit?: (id: string) => void) {
  visit?.(item.id);
  openActivity(item.path, item.title);
}

export function openActivity(path: string, title?: string) {
  followActivity(resolveActivity(path, APP_CONFIG.siteUrl), title);
}

export function openWebActivity(path: string, title?: string) {
  router.push({ pathname: '/webview', params: { path, ...(title ? { title } : {}) } });
}
