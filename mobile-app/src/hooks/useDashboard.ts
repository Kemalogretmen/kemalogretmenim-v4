import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { fetchDashboard, type DashboardData } from '@/services/api';
import { useAuth } from '@/context/AuthContext';

type DashboardState = { owner: string; data: DashboardData | null; loading: boolean; error: string };

export function useDashboard() {
  const { profile } = useAuth();
  const [state, setState] = useState<DashboardState | null>(null);
  const generation = useRef(0);
  const owner = profile ? `${profile.id}:${profile.role}` : '';

  const refresh = useCallback(async () => {
    if (!profile) return;
    const request = ++generation.current;
    const previous = (value: DashboardState | null) => value?.owner === owner ? value.data : null;
    setState(value => ({ owner, data: previous(value), loading: true, error: '' }));
    try {
      const data = await fetchDashboard(profile);
      if (request === generation.current) setState({ owner, data, loading: false, error: '' });
    } catch {
      if (request === generation.current) setState(value => ({ owner, data: previous(value), loading: false, error: 'Panel bilgileri yüklenemedi. Bağlantını kontrol edip yeniden dene.' }));
    }
  }, [owner, profile]);

  useFocusEffect(useCallback(() => {
    void refresh();
    return () => { generation.current++; };
  }, [refresh]));

  return { data: state?.owner === owner ? state.data : null, loading: owner ? state?.owner !== owner || state.loading : false, error: state?.owner === owner ? state.error : '', refresh };
}
