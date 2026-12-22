/**
 * Public API of the agent-poisoner core.
 *
 * The core is build-tool agnostic: it turns source code into obfuscated source
 * code. Adapters, such as the Vite plugin, only decide when to call it.
 */

export type {
  ChunkFilter,
  ObfuscateOptions,
  ResolvedObfuscateOptions,
  VocabularySource,
} from "./options.ts";
export { DEFAULT_OBFUSCATOR_OPTIONS, resolveOptions } from "./options.ts";

export type { ChunkObfuscator, CoreOptions, HtmlPoisoner, VocabularyFile } from "./core.ts";
export { createHtmlPoisoner, createObfuscator, loadVocabulary } from "./core.ts";

export type { Obfuscator } from "./obfuscator.ts";
export { loadObfuscator, obfuscateCode } from "./obfuscator.ts";

export type { CasingStyle, CompoundSpec, DictionaryOptions } from "./vocabulary.ts";
export {
  buildDictionary,
  estimateIdentifierBudget,
  normalizeWord,
  PreservedString,
  sentenceToCamelCase,
  toCamelCase,
  toSnakeCase,
} from "./vocabulary.ts";

export { injectRandomComments } from "./comments.ts";

export type { LimiterState } from "./limiter.ts";
export { acquireSlot, createLimiter, createLimiterState, releaseSlot } from "./limiter.ts";

export type { HtmlPoisonOptions, HtmlScannerState } from "./html.ts";
export { injectHtmlComments, poisonHtml, sanitizeHtmlComment } from "./html.ts";

export type { IpiOptions } from "./ipi.ts";
export { buildIpiSnippets, DEFAULT_IPI_DIRECTIVES } from "./ipi.ts";

export type { Direction, GameTarpitOptions, PuzzleState } from "./tarpit-game.ts";
export {
  buildGameTarpitHtml,
  countInversions,
  createUnwinnablePuzzle,
  isSolvedBoard,
  SOLVED_BOARD,
  stepPuzzle,
  validPuzzleMoves,
} from "./tarpit-game.ts";

export type { MazeNode, MazeOptions } from "./tarpit-maze.ts";
export { buildStaticMaze } from "./tarpit-maze.ts";

export type { GlyphCipher } from "./glyph-mangle.ts";
export { createGlyphCipher, DEFAULT_GLYPH_ALPHABET } from "./glyph-mangle.ts";

export type { SeededRandom } from "./random.ts";
export { createRandom, hashString } from "./random.ts";
