/**
 * Bijective Font Glyph Mangling cipher.
 *
 * Maps characters in a source alphabet to a deterministic permutation of the
 * same alphabet so DOM text looks scrambled to scrapers while remaining
 * 1-to-1 reversible (`decode(encode(s)) === s`) for rendering or custom fonts.
 */
import { createRandom } from "./random.ts";

export const DEFAULT_GLYPH_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

export interface GlyphCipher {
  readonly alphabet: string;
  readonly forwardMap: ReadonlyMap<string, string>;
  readonly reverseMap: ReadonlyMap<string, string>;
  encode(text: string): string;
  decode(text: string): string;
}

/**
 * Create a bijective character cipher over `alphabet`.
 * Invariant: `forwardMap` and `reverseMap` are exact inverses.
 */
export function createGlyphCipher(
  seed: string | number = "glyph-mangle",
  alphabet = DEFAULT_GLYPH_ALPHABET,
): GlyphCipher {
  const uniqueChars = [...new Set([...alphabet])];
  const shuffled = [...uniqueChars];
  createRandom(seed).shuffle(shuffled);

  const forwardMap = new Map<string, string>();
  const reverseMap = new Map<string, string>();

  for (let i = 0; i < uniqueChars.length; i += 1) {
    const plain = uniqueChars[i] as string;
    const mangled = shuffled[i] as string;
    forwardMap.set(plain, mangled);
    reverseMap.set(mangled, plain);
  }

  return {
    alphabet: uniqueChars.join(""),
    forwardMap,
    reverseMap,
    encode(text: string): string {
      let out = "";
      for (const ch of text) {
        out += forwardMap.get(ch) ?? ch;
      }
      return out;
    },
    decode(text: string): string {
      let out = "";
      for (const ch of text) {
        out += reverseMap.get(ch) ?? ch;
      }
      return out;
    },
  };
}
