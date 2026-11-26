declare module "fontkit" {
  export type GlyphPosition = {
    xAdvance: number;
    xOffset: number;
    yOffset: number;
  };

  export type GlyphRun = {
    glyphs: Array<{ path: { toSVG: () => string } }>;
    positions: GlyphPosition[];
  };

  export type Font = {
    unitsPerEm: number;
    capHeight: number;
    layout: (text: string) => GlyphRun;
    getVariation?: (axes: { wght: number }) => Font;
  };

  export function openSync(path: string): Font;
}
