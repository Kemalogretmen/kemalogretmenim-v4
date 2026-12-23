import { router } from 'expo-router';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { Text } from '@/platform/defter';
import { useAuth } from '@/context/AuthContext';
import { usePlatform } from '@/platform/PlatformContext';
import { Icon, IconButton, ModuleGrid, Notice, Page, Panel, Section, Waiting } from '@/platform/components';
import { modules } from '@/platform/catalog';
import { dateKey } from '@/platform/model';
import { openModule } from '@/platform/navigation';
import { useHomeFeed } from '@/platform/useHomeFeed';
import { HomeShowcase, LiveHomeFlow, useQuietMotion } from '@/platform/home-feed-components';
import { useAgenda } from '@/platform/useAgenda';
import { inkShadow } from '@/platform/defter';

export default function Today() {
  const { profile } = useAuth();
  const { palette, dark, state, ready, visit } = usePlatform();
  const feed = useHomeFeed();
  const agenda = useAgenda();
  const quiet = useQuietMotion();
  const { width } = useWindowDimensions();
  const firstName = profile?.first_name || profile?.full_name?.split(' ')[0];
  const recent = state.recent.map(row => modules.find(m => m.id === row.id)).filter((m): m is typeof modules[number] => !!m).slice(0, 4);
  const teacher = profile?.role === 'teacher';
  const todayPlans = teacher ? (agenda.snapshot?.calendarEvents || []).filter(p => p.date === dateKey()).map(p => ({ id: p.id, title: p.title, time: p.time || '', done: false })) : state.plans.filter(p => p.date === dateKey());
  const main = ['whiteboard', 'reading', 'exams', 'bilsem', 'aquarium', 'math'].map(id => modules.find(m => m.id === id)).filter((m): m is typeof modules[number] => !!m);
  // Hızlı başla: en çok kullanılan alanlar en üstte, tek dokunuşla açılır. Oyunlar ve sınıf dersleri Keşfet'te filtreli açılır.
  const tiles: { id: string; title: string; icon: string; accent: string; open: () => void }[] = [
    ...main.map(item => ({ id: item.id, title: item.title, icon: item.icon, accent: item.accent, open: () => openModule(item, visit) })),
    { id: 'games', title: 'Oyunlar', icon: 'game-controller-outline', accent: palette.yellow, open: () => router.navigate({ pathname: '/(app)/explore', params: { category: 'games', saved: '0' } }) },
    { id: 'lessons', title: 'Sınıf dersleri', icon: 'school-outline', accent: palette.primary, open: () => router.navigate({ pathname: '/(app)/explore', params: { category: 'lessons', saved: '0' } }) },
  ];
  const columns = width >= 1200 ? 4 : width >= 740 ? 3 : 2;
  return <Page note={firstName ? `Merhaba ${firstName}!` : 'Merhaba!'} title={firstName ? 'Bugün sınıfta ne var?' : 'Bugün ne keşfedelim?'} subtitle={new Date().toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' })}
    refresh={() => { feed.refresh(); if (teacher) void agenda.refresh(); }} refreshing={feed.refreshing}
    action={<IconButton label="Hesabımı aç" icon="person-circle-outline" onPress={() => router.navigate('/(app)/account')} />}>
    {/* Kemal'in isteği (23 Ara): vitrin ve son eklenenler en üstte, ardından hızlı başla kutuları. */}
    <HomeShowcase slides={feed.slides} running={feed.active} quiet={quiet} />
    <LiveHomeFlow items={feed.items} running={feed.active} quiet={quiet} />
    {teacher && <Pressable accessibilityRole="button" accessibilityLabel="Öğretmen ajandamı aç. Günün dersleri, öğrencilerim ve ders programım." onPress={() => router.navigate('/(app)/agenda')} style={({ pressed }) => [{ backgroundColor: palette.surface, borderWidth: 2, borderColor: palette.ink, borderRadius: 10, padding: 16, gap: 13, flexDirection: 'row', alignItems: 'center', opacity: pressed ? 0.7 : 1 }, inkShadow(dark, 4)]}><View style={{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 8, borderWidth: 1.5, borderStyle: 'dashed', borderColor: palette.line }}><Icon name="calendar-outline" size={25} /></View><View style={{ flex: 1, gap: 5 }}><Text style={{ color: palette.text, fontWeight: '700', fontSize: 18 }}>Öğretmen ajandam</Text><Text style={{ color: palette.muted, lineHeight: 19, fontSize: 12 }}>Günün dersleri, öğrencilerim ve ders programım</Text></View><Icon name="chevron-forward" size={19} /></Pressable>}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', margin: -5 }}>{tiles.map(tile => <View key={tile.id} style={{ width: `${100 / columns}%`, padding: 5 }}><Pressable accessibilityRole="button" accessibilityLabel={`${tile.title}, aç`} onPress={tile.open} style={({ pressed }) => [{ backgroundColor: palette.surface, borderWidth: 2, borderColor: palette.ink, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12, minHeight: 70, flexDirection: 'row', alignItems: 'center', gap: 10, overflow: 'hidden', transform: [{ translateY: pressed ? 2 : 0 }] }, !pressed && inkShadow(dark)]}><View style={{ position: 'absolute', top: 0, right: 10, width: 12, height: 18, backgroundColor: tile.accent || palette.red, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 }} /><Icon name={tile.icon} size={26} /><Text numberOfLines={2} style={{ flex: 1, color: palette.text, fontSize: 15, lineHeight: 19, fontWeight: '700' }}>{tile.title}</Text></Pressable></View>)}</View>
    {!ready ? <Waiting /> : null}
    {recent.length > 0 && <><Section title="Kaldığın yerden devam et" /><ModuleGrid items={recent} compact /></>}
    {feed.cached && !feed.error && !!feed.updatedAt && <Text style={{ color: palette.muted, fontSize: 12, lineHeight: 18 }}>İnternete bağlanınca yeni içerikler gelir. Şimdilik son kaydedilenler gösteriliyor.</Text>}
    {!!feed.error && <Notice text={feed.error} />}
    <Section title="Günün planı" action="Ajandayı aç" onPress={() => router.navigate('/(app)/agenda')} />
    <Panel>{todayPlans.length ? todayPlans.slice(0, 3).map(p => <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Icon name={p.done ? 'checkmark-circle' : 'ellipse-outline'} color={p.done ? palette.green : palette.muted} size={20} /><Text style={{ color: palette.muted, width: 44, fontSize: 13 }}>{p.time || '—'}</Text><Text style={{ flex: 1, color: palette.text, fontSize: 14, textDecorationLine: p.done ? 'line-through' : 'none' }}>{p.title}</Text></View>) : <><Icon name="calendar-outline" /><Text style={{ color: palette.text, fontSize: 16, fontWeight: '600' }}>{teacher ? 'Bugünün ajandasına göz at.' : 'Gününü kendine göre planla.'}</Text><Text style={{ color: palette.muted, fontSize: 14, lineHeight: 22 }}>{teacher ? 'Derslerini, öğrenme çıktılarını ve buluttaki hatırlatmalarını ajandanda görebilirsin.' : 'Küçük bir planla başla; öğretmen hesabınla sınıf ajandana da ulaşabilirsin.'}</Text></>}</Panel>
    {state.favorites.length > 0 && <><Section title="Kaydettiklerin" action="Tümünü gör" onPress={() => router.navigate({ pathname: '/(app)/explore', params: { saved: '1', category: 'all' } })} /><ModuleGrid items={modules.filter(m => state.favorites.includes(m.id)).slice(0, 4)} compact /></>}
  </Page>;
}
