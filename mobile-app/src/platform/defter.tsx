// Kareli Defter tasarım dili (18 Aralık 2026), sitedeki css/defter.css ile aynı.
// Başlıklar: Shantell Sans (keçeli kalem, INFM=100, BNCE=60 sabit, OFL).
// Metin: Playpen Sans (okunaklı kalem yazısı, OFL).
// Kırmızı kalem notları: TTKB Dik Temel Abece (MEB, dosyası değiştirilmeden).
// Okuma metinleri ve sınav soruları WebView içinde kendi yazısıyla kalır.
import { PropsWithChildren } from 'react';
import { ImageBackground, StyleProp, StyleSheet, Text as RNText, TextInput as RNTextInput, TextProps, TextStyle, ViewStyle } from 'react-native';
import { usePlatform } from './PlatformContext';

export const fonts = {
  heading: 'DefterKeceli',
  body: 'DefterKalem',
  bodySemi: 'DefterKalemYari',
  bodyBold: 'DefterKalemKalin',
  note: 'TTKBDikTemelAbece',
} as const;

export const fontAssets = {
  [fonts.heading]: require('../../assets/fonts/ShantellSans-Defter-Bold.ttf'),
  [fonts.body]: require('../../assets/fonts/PlaypenSans-Regular.ttf'),
  [fonts.bodySemi]: require('../../assets/fonts/PlaypenSans-SemiBold.ttf'),
  [fonts.bodyBold]: require('../../assets/fonts/PlaypenSans-Bold.ttf'),
  [fonts.note]: require('../../assets/fonts/TTKBDikTemelAbece-Bold.ttf'),
};

const families = new Set<string>(Object.values(fonts));
function weightOf(weight: TextStyle['fontWeight']) {
  if (weight === 'bold') return 700;
  const value = Number(weight);
  return Number.isFinite(value) ? value : 400;
}

/** Yazı ağırlığını defter yazı ailesine çevirir. Özel yazı tiplerinde Android sahte kalınlık üretmesin diye fontWeight kaldırılır. */
export function defterFont(style: StyleProp<TextStyle>, input = false): TextStyle {
  const flat = StyleSheet.flatten(style) || {};
  if (flat.fontFamily && !families.has(flat.fontFamily)) return {};
  if (flat.fontFamily) return { fontWeight: 'normal' };
  const weight = weightOf(flat.fontWeight);
  const size = flat.fontSize ?? 14;
  if (!input && weight >= 600 && size >= 18) return { fontFamily: fonts.heading, fontWeight: 'normal', letterSpacing: 0 };
  return { fontFamily: weight >= 700 ? fonts.bodyBold : weight >= 600 ? fonts.bodySemi : fonts.body, fontWeight: 'normal' };
}

export function Text(props: TextProps) {
  return <RNText {...props} style={[props.style, defterFont(props.style)]} />;
}

export function TextInput(props: React.ComponentProps<typeof RNTextInput>) {
  return <RNTextInput {...props} style={[props.style, defterFont(props.style, true)]} />;
}

/** Kırmızı kalemle el yazısı küçük not (sitedeki .d-not). Büyük harfli üst etiketlerin yerine kullanılır. */
export function Not({ children, style, color }: PropsWithChildren<{ style?: StyleProp<TextStyle>; color?: string }>) {
  const { palette } = usePlatform();
  return <RNText style={[{ fontFamily: fonts.note, color: color || palette.red, fontSize: 18, lineHeight: 24 }, style]}>{children}</RNText>;
}

/** Kareli kâğıt zemini. 24 noktalık kareler, sitedeki gibi. */
export function KareliZemin({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  const { palette, dark } = usePlatform();
  return <ImageBackground source={dark ? require('../../assets/defter/kare-koyu.png') : require('../../assets/defter/kare.png')} resizeMode="repeat" imageStyle={{ width: '100%', height: '100%' }} style={[{ flex: 1, backgroundColor: palette.background }, style]}>{children}</ImageBackground>;
}

/** Kartların altındaki düz mürekkep gölgesi (sitedeki --shadow-sm). */
export function inkShadow(dark: boolean, depth = 3) {
  return { boxShadow: `0px ${depth}px 0px ${dark ? 'rgba(0,0,0,0.35)' : 'rgba(29,43,68,0.12)'}` } as ViewStyle;
}
