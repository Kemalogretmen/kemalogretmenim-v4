import { internalUrl, safeExternalUrl } from './urlPolicy';

export type ActivityDestination =
  | { kind: 'native'; pathname: '/login' | '/register' | '/reading' | '/exams' | '/(app)/today' | '/(app)/explore' | '/(app)/home' | '/(app)/profile' | '/(app)/agenda'; params?: Record<string, string> }
  | { kind: 'document' | 'external'; url: string }
  | { kind: 'invalid' };

const routes = {
  '/': '/(app)/today', '/giris': '/login', '/kayit': '/register',
  '/ogrenci-paneli': '/(app)/home', '/veli-paneli': '/(app)/home', '/ogretmen-paneli': '/(app)/home',
  '/profil': '/(app)/profile',
} as const;

function normalizePath(path: string) {
  return path.replace(/\/$/, '').replace(/\/index(?:\.html)?$/, '').replace(/\.html$/, '') || '/';
}

export function activityFlow(url: string) {
  const path = new URL(url).pathname;
  if (/^\/sinav_sitesi(?:\/|$)/.test(path)) return 'exams';
  if (/^\/hizli-okuma(?:\/|$)/.test(path)) return 'reading';
  if (/^\/ogretmen-ajandasi(?:\/|$)/.test(path)) return 'agenda';
  if (['/ogretmen/beyaztahta', '/akilli-tahtam'].includes(normalizePath(path))) return 'whiteboard';
  return 'content';
}

export function resolveActivity(raw: string, origin: string, within?: ReturnType<typeof activityFlow>): ActivityDestination {
  const internal = internalUrl(raw, origin);
  if (!internal) {
    const url = safeExternalUrl(raw);
    return url ? { kind: 'external', url } : { kind: 'invalid' };
  }

  const url = new URL(internal);
  let path = normalizePath(url.pathname);
  const share = /^\/(sinav|okuma)\/([\w-]{6,128})$/.exec(url.pathname.replace(/\/$/, ''));
  if (share) {
    const exam = share[1] === 'sinav';
    url.pathname = exam ? '/sinav_sitesi/index.html' : '/hizli-okuma/index.html';
    url.search = new URLSearchParams({ [exam ? 'examId' : 'metinId']: share[2] }).toString();
    path = normalizePath(url.pathname);
  }

  if (path === '/akilli-tahtam' || path === '/ogretmen/beyaztahta') url.pathname = '/ogretmen/beyaztahta.html';
  if (/\.apk$/i.test(path)) return { kind: 'external', url: url.href };
  if (Object.hasOwn(routes, path)) return { kind: 'native', pathname: routes[path as keyof typeof routes] };
  if (path === '/oyun' || path === '/oyun/oyunlar' || path === '/ogretmen-araclari') {
    return { kind: 'native', pathname: '/(app)/explore', params: { category: path === '/ogretmen-araclari' ? 'tools' : 'games', saved: '0' } };
  }
  if (path === '/ogretmen-ajandasi') {
    if (!url.search && within !== 'agenda') return { kind: 'native', pathname: '/(app)/agenda' };
    if (url.search) url.pathname = '/ogretmen-ajandasi/index.html';
  }

  const reading = path === '/hizli-okuma';
  const exams = path === '/sinav_sitesi';
  const entry = reading ? 'reading' : exams ? 'exams' : null;
  // Once a web activity has started, its pages share a WebView and sessionStorage.
  if (entry && within !== entry && !url.hash && Array.from(url.searchParams.keys()).every(key => key === 'grade')) {
    const grade = url.searchParams.get('grade');
    return { kind: 'native', pathname: reading ? '/reading' : '/exams', ...(/^[1-8]$/.test(grade || '') ? { params: { grade: grade! } } : {}) };
  }
  if (within !== 'exams' && path === '/sinav_sitesi/sinav' && url.searchParams.has('examId') && !url.searchParams.has('adminKarne')) {
    url.pathname = '/sinav_sitesi/index.html';
  }
  return { kind: 'document', url: url.href };
}
