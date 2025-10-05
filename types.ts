
export enum DesignStyle {
  Organic = 'Organic Flow',
  Geometric = 'Geometric Grid',
  Minimalist = 'Minimalist Accents',
  Full = 'Total Coverage',
}

export enum ColorPalette {
  Forest = 'Deep Forest Green',
  Spring = 'Vibrant Spring Green',
  Autumn = 'Autumnal Mix',
  Monochrome = 'Monochrome Grey Tones'
}

export interface CustomizationParams {
  style: DesignStyle;
  density: number; // 0-100
  color: ColorPalette;
  scale: number; // 0-100
}
