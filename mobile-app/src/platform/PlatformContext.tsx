import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, PropsWithChildren, useContext, useEffect, useRef, useState } from 'react';
import { useColorScheme } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { useAuth } from '@/context/AuthContext';
import { emptyLearningState, LearningState, normalizeLearningState, visitModule } from './model';

// Kareli Defter renkleri (sitedeki css/defter.css): kâğıt, mürekkep, defter mavisi, kırmızı kalem.
export const lightPalette = {
  background: '#FDFCF8', surface: '#FFFFFF', soft: '#E2EBF8', text: '#1D2B44', muted: '#4F5A70',
  line: '#C9D2DF', primary: '#2456A8', onPrimary: '#FFFFFF', green: '#2C7A55', glass: 'rgba(253,252,248,0.96)',
  red: '#D23F2A', yellow: '#F5C63C', ink: '#1D2B44',
};
const darkPalette: typeof lightPalette = {
  background: '#141A26', surface: '#1B2232', soft: '#22304A', text: '#EEF0E6', muted: '#B9C2B8',
  line: '#3A4458', primary: '#8FB7FF', onPrimary: '#141A26', green: '#7FD1A5', glass: 'rgba(27,34,50,0.96)',
  red: '#FF8C78', yellow: '#E9BD45', ink: '#EEF0E6',
};
type PlatformValue = {
  state: LearningState; ready: boolean; online: boolean; dark: boolean; palette: typeof lightPalette;
  update: (fn: (s: LearningState) => LearningState) => void;
  visit: (id: string) => void; favorite: (id: string) => void; storageError: string;
};
const Context = createContext<PlatformValue | null>(null);
export function PlatformProvider({ children }: PropsWithChildren) {
  const { userId } = useAuth();
  const system = useColorScheme();
  const [state, setState] = useState<LearningState>(emptyLearningState);
  const [loadedKey, setLoadedKey] = useState('');
  const [online, setOnline] = useState(true);
  const [storageError, setStorageError] = useState('');
  const scope = userId || 'guest';
  const activeScope = useRef(scope);
  const writeQueue = useRef(Promise.resolve());
  const key = `kemal.mobile.learning.v1.${scope}`;
  const ready = loadedKey === key;
  useEffect(() => {
    let active = true; activeScope.current = scope; setLoadedKey(''); setState(emptyLearningState); setStorageError('');
    AsyncStorage.getItem(key).then(raw => {
      if (!active) return;
      try { setState(normalizeLearningState(raw ? JSON.parse(raw) : null)); }
      catch { setStorageError('Cihaz tercihleri okunamadı.'); }
    }).catch(() => { if (active) setStorageError('Cihaz kayıtlarına erişilemiyor.'); })
      .finally(() => { if (active) setLoadedKey(key); });
    return () => { active = false; };
  }, [key, scope]);
  useEffect(() => NetInfo.addEventListener(s => setOnline(s.isConnected !== false && s.isInternetReachable !== false)), []);
  useEffect(() => {
    if (!ready || activeScope.current !== scope) return;
    const data = JSON.stringify(state);
    writeQueue.current = writeQueue.current.then(() => AsyncStorage.setItem(key, data)).catch(() => setStorageError('Cihaz hafızasına kaydedilemedi. Boş alanı kontrol et.'));
  }, [state, ready, key, scope]);
  const update = (fn: (s: LearningState) => LearningState) => { if (ready && activeScope.current === scope) setState(s => normalizeLearningState(fn(s))); };
  const dark = state.theme === 'dark' || (state.theme === 'system' && system === 'dark');
  return <Context.Provider value={{ state: ready ? state : emptyLearningState, ready, online, dark, palette: dark ? darkPalette : lightPalette, storageError, update,
    visit: id => update(s => visitModule(s, id)),
    favorite: id => update(s => ({ ...s, favorites: s.favorites.includes(id) ? s.favorites.filter(x => x !== id) : [...s.favorites, id] })),
  }}>{children}</Context.Provider>;
}
export function usePlatform() { const value = useContext(Context); if (!value) throw new Error('PlatformProvider eksik'); return value; }
