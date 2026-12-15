/** A Material Symbols ligature plus whether the glyph should be drawn filled. */
export interface SymbolRef {
  readonly name: string;
  readonly filled: boolean;
}

/** Names whose Material Symbols ligature is not the plain snake_case of the A2UI name. */
const EXCEPTIONS: Readonly<Record<string, SymbolRef>> = {
  camera: { name: "photo_camera", filled: false },
  play: { name: "play_arrow", filled: false },
  rewind: { name: "fast_rewind", filled: false },
  favorite: { name: "favorite", filled: true },
  favoriteOff: { name: "favorite", filled: false },
  star: { name: "star", filled: true },
  starOff: { name: "star", filled: false },
  starHalf: { name: "star_half", filled: true },
};

const snakeCase = (name: string): string => name.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

/** Maps an A2UI Basic-catalog icon name (camelCase) to a Material Symbols ligature. */
export const symbolFor = (name: string): SymbolRef => EXCEPTIONS[name] ?? { name: snakeCase(name), filled: false };
