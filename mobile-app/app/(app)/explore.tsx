import { useLocalSearchParams } from 'expo-router';
import { ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Text } from '@/platform/defter';
import { categories, Category, filterModules, modules } from '@/platform/catalog';
import { openModule } from '@/platform/navigation';
import { inkShadow } from '@/platform/defter';
import { Icon, ModuleGrid, Page, Panel, SearchBox } from '@/platform/components';
import { usePlatform } from '@/platform/PlatformContext';

export default function Explore() {
  const params = useLocalSearchParams<{ category?: string; saved?: string }>();
  const { palette, dark, state, visit } = usePlatform();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category>('all');
  const [saved, setSaved] = useState(false);
  // Seçili filtre ekranın dışında kalmasın (ör. Bugün'den "Oyunlar" ile gelince).
  const chipRow = useRef<ComponentRef<typeof ScrollView>>(null);
  const chipX = useRef<Record<string, number>>({});
  useEffect(() => { const x = chipX.current[category]; if (x !== undefined) chipRow.current?.scrollTo({ x: Math.max(0, x - 18), animated: true }); }, [category]);
  useEffect(() => { if (categories.some(c => c.id === params.category)) setCategory(params.category as Category); if (params.saved) setSaved(params.saved === '1'); }, [params.category, params.saved]);
  // Sekiz ayrı sınıf kartı yerine tek satırlık sınıf seçici: liste kısalır, sınıf tek dokunuşla açılır.
  const showGrades = !saved && !query.trim() && (category === 'all' || category === 'lessons');
  const items = useMemo(() => filterModules(category, query, saved ? state.favorites : undefined).filter(m => !showGrades || !m.id.startsWith('grade-')), [category, query, saved, state.favorites, showGrades]);
  const grades = modules.filter(m => m.id.startsWith('grade-'));
  return <Page title="Keşfet" subtitle="Dersler, sınıf araçları ve oyunlar. Hepsi aynı yerde.">
    <SearchBox value={query} onChange={setQuery} />
    <ScrollView ref={chipRow} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{categories.map(c => <Pressable key={c.id} onLayout={e => { chipX.current[c.id] = e.nativeEvent.layout.x; if (c.id === category && c.id !== 'all') chipRow.current?.scrollTo({ x: Math.max(0, e.nativeEvent.layout.x - 18), animated: false }); }} accessibilityRole="button" accessibilityState={{ selected: c.id === category }} onPress={() => setCategory(c.id)} style={{ borderRadius: 8, borderWidth: 2, borderColor: category === c.id ? palette.ink : palette.line, minHeight: 46, justifyContent: 'center', paddingHorizontal: 16, backgroundColor: category === c.id ? palette.ink : palette.surface }}><Text style={{ color: category === c.id ? palette.background : palette.text, fontWeight: '600', fontSize: 14 }}>{c.label}</Text></Pressable>)}</ScrollView>
    {showGrades && <View style={[{ backgroundColor: palette.surface, borderWidth: 2, borderColor: palette.ink, borderRadius: 10, padding: 14, gap: 10 }, inkShadow(dark)]}>
      <Text accessibilityRole="header" style={{ color: palette.text, fontSize: 16, fontWeight: '700' }}>Sınıfının dersleri</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{grades.map((g, i) => <Pressable key={g.id} accessibilityRole="button" accessibilityLabel={`${g.title} derslerini aç`} onPress={() => openModule(g, visit)} style={({ pressed }) => ({ flexBasis: '22%', flexGrow: 1, height: 50, borderRadius: 8, borderWidth: 2, borderColor: palette.ink, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? palette.soft : palette.background })}><Text style={{ color: palette.text, fontSize: 20, fontWeight: '700' }}>{i + 1}</Text></Pressable>)}</View>
      <Text style={{ color: palette.muted, fontSize: 12 }}>Sınıf numarasına dokun, o sınıfın sayfası açılsın.</Text>
    </View>}
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Text accessibilityLiveRegion="polite" style={{ color: palette.muted, fontSize: 13 }}>{items.length + (showGrades ? grades.length : 0)} içerik</Text><Pressable accessibilityRole="button" accessibilityState={{ selected: saved }} onPress={() => setSaved(v => !v)} style={{ minHeight: 48, alignItems: 'center', flexDirection: 'row', gap: 6 }}><Icon name={saved ? 'bookmark' : 'bookmark-outline'} size={17} /><Text style={{ color: palette.primary, fontSize: 13 }}>Kaydettiklerim</Text></Pressable></View>
    {items.length ? <ModuleGrid items={items} /> : showGrades ? null : <Panel><Icon name="search-outline" /><Text style={{ color: palette.text, fontSize: 16, fontWeight: '600' }}>İçerik bulunamadı.</Text><Text style={{ color: palette.muted, lineHeight: 22 }}>Başka bir sözcük dene veya filtreleri değiştir.</Text></Panel>}
  </Page>;
}
