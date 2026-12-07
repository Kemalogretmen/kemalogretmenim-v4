import AsyncStorage from '@react-native-async-storage/async-storage';

type Storage = Pick<typeof AsyncStorage, 'getAllKeys' | 'getItem' | 'setItem' | 'multiRemove'>;

export function createAgendaDeviceStorage(storage: Storage) {
  let owner: string | null = null;
  let epoch = 0;
  let writes: Promise<unknown> = Promise.resolve();
  const keyOwned = (key: string) => /^(kemal\.mobile\.(?:agenda\.|account\.)|kemalOgretmenAjandasi\.v1(?:\.|$)|ogretmen_plan_v2$)/.test(key);
  return {
    activate(userId: string | null) {
      if (owner !== userId) { owner = userId; epoch++; }
    },
    write(userId: string, key: string, value: string) {
      const token = epoch;
      const task = writes.catch(() => undefined).then(async () => {
        if (!userId || owner !== userId || token !== epoch || !key.startsWith(`kemal.mobile.agenda.v2.${userId}.`)) return false;
        await storage.setItem(key, value);
        return owner === userId && token === epoch;
      });
      writes = task;
      return task;
    },
    async hasPending(userId: string) {
      await writes.catch(() => undefined);
      const raw = await storage.getItem(`kemal.mobile.agenda.v2.${userId}.pending`);
      if (!raw) return false;
      try { const items = JSON.parse(raw); return !Array.isArray(items) || items.length > 0; }
      catch { return true; }
    },
    clear() {
      // Invalidate queued writes synchronously, then drain any already-running
      // native write before removing it. A late save cannot recreate the cache.
      owner = null; epoch++;
      const task = writes.catch(() => undefined).then(async () => {
        const keys = (await storage.getAllKeys()).filter(keyOwned);
        if (keys.length) await storage.multiRemove(keys);
        if ((await storage.getAllKeys()).some(keyOwned)) throw new Error('Ajandanın cihaz kopyası temizlenemedi. Yeniden çıkış yapmayı deneyin.');
      });
      writes = task;
      return task;
    },
  };
}

export const agendaDeviceStorage = createAgendaDeviceStorage(AsyncStorage);
