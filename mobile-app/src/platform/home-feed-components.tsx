import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Image, PanResponder, Platform, Pressable, useWindowDimensions, View } from 'react-native';
import { Text } from '@/platform/defter';
import { usePlatform } from './PlatformContext';
import { Action, Icon, IconButton } from './components';
import { HomeFeedItem, HomeSlide } from './home-feed-model';
import { openActivity } from './navigation';
import { inkShadow, Not } from './defter';

export function openHomeContent(href: string, title: string) {
  if (!href) return;
  openActivity(href, title);
}
export function useQuietMotion() {
  const [reduceMotion, setReduceMotion] = useState(true);
  const [reader, setReader] = useState(true);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReduceMotion(value); }).catch(() => {});
    AccessibilityInfo.isScreenReaderEnabled().then(value => { if (active) setReader(value); }).catch(() => {});
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    const screenReader = AccessibilityInfo.addEventListener('screenReaderChanged', setReader);
    return () => { active = false; motion.remove(); screenReader.remove(); };
  }, []);
  return reduceMotion || reader;
}
export function LiveHomeFlow({ items, running, quiet }: { items: HomeFeedItem[]; running: boolean; quiet: boolean }) {
  const { palette, dark } = usePlatform();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const slide = useRef(new Animated.Value(0)).current;
  const item = items[index % Math.max(1, items.length)];
  useEffect(() => { setIndex(0); }, [items]);
  useEffect(() => {
    if (!running || quiet || paused || items.length < 2) return;
    const timer = setInterval(() => setIndex(current => (current + 1) % items.length), 6500);
    return () => clearInterval(timer);
  }, [running, quiet, paused, items.length]);
  useEffect(() => {
    slide.stopAnimation(); slide.setValue(quiet ? 0 : 18);
    if (!quiet) Animated.timing(slide, { toValue: 0, duration: 320, useNativeDriver: Platform.OS !== 'web' }).start();
    return () => slide.stopAnimation();
  }, [item?.id, quiet, slide]);
  if (!item) return null;
  return <View style={[{ backgroundColor: palette.surface, borderColor: palette.ink, borderWidth: 2, borderRadius: 10, paddingLeft: 14, paddingRight: 4, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 86, overflow: 'hidden' }, inkShadow(dark)]}>
    <Pressable accessibilityRole="button" accessibilityLabel={`Son eklenenler. ${item.kind}. ${item.title}. Aç`} onPress={() => openHomeContent(item.href, item.title)} style={{ flex: 1, minWidth: 0, paddingVertical: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}><Not style={{ fontSize: 17 }}>Son eklenenler</Not><Text style={{ color: palette.muted, fontSize: 12 }}>{item.kind}{item.grade ? ` · ${item.grade}. sınıf` : ''}</Text></View>
      <Animated.View style={{ transform: [{ translateX: slide }] }}><Text numberOfLines={2} style={{ color: palette.text, fontSize: 15, lineHeight: 21, fontWeight: '600' }}>{item.title}</Text></Animated.View>
    </Pressable>
    {!quiet && items.length > 1 && <IconButton label={paused ? 'Son eklenenleri oynat' : 'Son eklenenleri duraklat'} icon={paused ? 'play-outline' : 'pause-outline'} selected={paused} onPress={() => setPaused(value => !value)} />}
    <IconButton label="Sonraki yeni içerik" icon="chevron-forward" onPress={() => { setPaused(true); setIndex(current => (current + 1) % items.length); }} />
  </View>;
}
export function HomeShowcase({ slides, running, quiet }: { slides: HomeSlide[]; running: boolean; quiet: boolean }) {
  const { palette, dark } = usePlatform(); const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0); const [paused, setPaused] = useState(false); const [failedImage, setFailedImage] = useState('');
  const item = slides[index % Math.max(1, slides.length)];
  const wide = width >= 740;
  useEffect(() => { setIndex(0); }, [slides]);
  useEffect(() => {
    if (!running || quiet || paused || !item || slides.length < 2) return;
    const timer = setTimeout(() => setIndex(value => (value + 1) % slides.length), item.duration);
    return () => clearTimeout(timer);
  }, [running, quiet, paused, index, item, slides.length]);
  // Parmakla sola/sağa kaydırınca vitrin değişir; dikey kaydırma sayfaya kalır.
  const drag = useRef(new Animated.Value(0)).current;
  const stepRef = useRef<(direction: number) => void>(() => {});
  const native = Platform.OS !== 'web';
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.4,
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, g) => drag.setValue(g.dx * 0.6),
    onPanResponderRelease: (_, g) => {
      const direction = g.dx < -50 || g.vx < -0.5 ? 1 : g.dx > 50 || g.vx > 0.5 ? -1 : 0;
      if (direction) stepRef.current(direction);
      Animated.spring(drag, { toValue: 0, useNativeDriver: native, bounciness: 4 }).start();
    },
    onPanResponderTerminate: () => Animated.spring(drag, { toValue: 0, useNativeDriver: native }).start(),
  })).current;
  if (!item) return null;
  const step = (direction: number) => { if (slides.length < 2) return; setPaused(true); setIndex(value => (value + direction + slides.length) % slides.length); };
  stepRef.current = step;
  return <View style={[{ backgroundColor: palette.surface, borderRadius: 10, overflow: 'hidden', borderWidth: 2, borderColor: palette.ink }, inkShadow(dark, 4)]}>
    <View style={{ paddingHorizontal: 18, paddingVertical: 10, flexDirection: 'row', alignItems: 'baseline', gap: 10, borderBottomWidth: 1.5, borderBottomColor: palette.line, borderStyle: 'dashed' }}><Text accessibilityRole="header" style={{ color: palette.text, fontWeight: '700', fontSize: 22 }}>Vitrin</Text><Not style={{ flex: 1, fontSize: 17 }}>Keşfetmeye değer</Not><Text style={{ color: palette.muted, fontSize: 12 }}>{index % slides.length + 1} / {slides.length}</Text></View>
    <Animated.View {...(slides.length > 1 ? pan.panHandlers : {})} accessibilityHint={slides.length > 1 ? 'Sola veya sağa kaydırarak diğer vitrine geçebilirsin.' : undefined} style={{ flexDirection: wide ? 'row-reverse' : 'column', padding: 20, gap: 20, alignItems: wide ? 'center' : 'stretch', transform: [{ translateX: drag }], ...(Platform.OS === 'web' ? { touchAction: 'pan-y' } as object : null) }}>
      <View accessible={false} style={{ width: wide ? '34%' : '100%', height: wide ? 170 : 126, alignItems: 'center', justifyContent: 'center', borderRadius: 6, borderWidth: 1.5, borderColor: palette.line, backgroundColor: palette.background, overflow: 'hidden' }}>
        {item.image && item.image !== failedImage ? <Image source={{ uri: item.image }} resizeMode={item.fit} style={{ width: '100%', height: '100%' }} onError={() => setFailedImage(item.image)} accessibilityLabel="" /> : <View style={{ alignItems: 'center', justifyContent: 'center', width: 88, height: 88, borderRadius: 10, borderColor: palette.line, borderWidth: 1.5, borderStyle: 'dashed', backgroundColor: palette.surface }}><Icon name={item.icon} size={48} /></View>}
      </View>
      <View style={{ flex: wide ? 1 : undefined, gap: 11, minWidth: 0 }}><Text style={{ color: palette.red, fontSize: 12, fontWeight: '700' }}>{item.kind}</Text><Text accessibilityRole="header" style={{ color: palette.text, fontSize: wide ? 25 : 22, lineHeight: wide ? 32 : 29, fontWeight: '700' }}>{item.title}</Text>{!!item.description && <Text numberOfLines={3} style={{ color: palette.muted, fontSize: 13, lineHeight: 21 }}>{item.description}</Text>}{!!item.href && <View style={{ alignSelf: 'flex-start', marginTop: 2 }}><Action label={item.label} icon="arrow-forward" onPress={() => openHomeContent(item.href, item.title)} /></View>}</View>
    </Animated.View>
    {slides.length > 1 && <View style={{ borderTopWidth: 1.5, borderTopColor: palette.line, borderStyle: 'dashed', paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <View style={{ flexDirection: 'row', flex: 1, paddingLeft: 8 }}><Text style={{ color: palette.muted, fontSize: 11 }}>{paused || quiet ? 'Elle gezinme · kaydırarak geç' : 'Kaydırarak da geçebilirsin'}</Text></View>
      {!quiet && <IconButton label={paused ? 'Vitrin otomatik geçişini başlat' : 'Vitrin otomatik geçişini duraklat'} icon={paused ? 'play-outline' : 'pause-outline'} selected={paused} onPress={() => setPaused(value => !value)} />}
      <IconButton label="Önceki vitrin" icon="chevron-back" onPress={() => step(-1)} /><IconButton label="Sonraki vitrin" icon="chevron-forward" onPress={() => step(1)} />
    </View>}
  </View>;
}
