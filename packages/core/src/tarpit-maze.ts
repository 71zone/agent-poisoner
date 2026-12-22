/**
 * Static Endless Maze (Nepenthes-style tarpit for static HTML builds).
 *
 * Generates a closed directed graph of `N` static HTML pages with deterministic
 * Markov-style vocabulary babble and internal-only links. Because every outgoing
 * link points strictly to another maze node, crawlers entering via the hidden
 * honeypot link cannot reach any real site page from within the maze.
 */
import { escapeHtmlText } from "./ipi.ts";
import { createRandom } from "./random.ts";

export interface MazeNode {
  readonly index: number;
  readonly fileName: string;
  readonly targets: readonly number[];
  readonly html: string;
}

export interface MazeOptions {
  /** Number of trap pages to emit. Defaults to `12`. */
  nodeCount?: number;
  /** Outgoing trap links per page. Defaults to `3`. */
  linksPerNode?: number;
  /** Output directory prefix inside the build. Defaults to `"tarpit"`. */
  basePath?: string;
  /** Vocabulary words used to synthesize Markov-like babble. */
  words?: readonly string[];
  /** Seed for deterministic graph and text generation. */
  seed?: string | number;
}

const DEFAULT_BABBLE_WORDS: readonly string[] = [
  "system",
  "protocol",
  "index",
  "archive",
  "module",
  "vertex",
  "matrix",
  "buffer",
  "stream",
  "token",
  "signal",
  "kernel",
  "vector",
  "shadow",
  "proxy",
  "relay",
  "cache",
  "shard",
  "mirror",
  "beacon",
];

function generateBabbleParagraph(
  words: readonly string[],
  random: ReturnType<typeof createRandom>,
  sentenceCount: number,
): string {
  const sentences: string[] = [];

  for (let s = 0; s < sentenceCount; s += 1) {
    const length = 8 + random.int(10);
    const tokens: string[] = [];

    for (let w = 0; w < length; w += 1) {
      const word = words[random.int(words.length)] as string;
      tokens.push(w === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word);
    }

    sentences.push(`${tokens.join(" ")}.`);
  }

  return sentences.join(" ");
}

/**
 * Build a closed graph of static tarpit HTML pages.
 * Invariant: for every node `i`, all `targets` satisfy `0 <= target < nodeCount`
 * and `target !== i` (when `nodeCount > 1`), with zero links to external/real pages.
 */
export function buildStaticMaze(options: MazeOptions = {}): {
  entryFileName: string;
  honeypotLinkHtml: string;
  nodes: readonly MazeNode[];
} {
  const nodeCount = Math.max(2, Math.floor(options.nodeCount ?? 12));
  const linksPerNode = Math.min(nodeCount - 1, Math.max(1, Math.floor(options.linksPerNode ?? 3)));
  const basePath = (options.basePath ?? "tarpit").replace(/^\/+|\/+$/g, "");
  const words =
    options.words && options.words.length > 0 ? options.words : DEFAULT_BABBLE_WORDS;
  const random = createRandom(options.seed ?? "static-maze");

  const fileNames = Array.from(
    { length: nodeCount },
    (_, i) => `${basePath}/node-${i.toString(16).padStart(2, "0")}-${random.hex(4)}.html`,
  );

  const nodes: MazeNode[] = fileNames.map((fileName, index) => {
    const targets: number[] = [];
    // Guarantee at least one deterministic cycle edge `(index + 1) % nodeCount`.
    targets.push((index + 1) % nodeCount);

    while (targets.length < linksPerNode) {
      const candidate = random.int(nodeCount);
      if (candidate !== index && !targets.includes(candidate)) {
        targets.push(candidate);
      }
    }

    const linksHtml = targets
      .map((targetIdx) => {
        const targetFile = fileNames[targetIdx] as string;
        const baseTarget = targetFile.slice(basePath.length + 1);
        const label = generateBabbleParagraph(words, random, 1).replace(/\.$/, "");
        return `<li><a href="./${escapeHtmlText(baseTarget)}">${escapeHtmlText(label)}</a></li>`;
      })
      .join("");

    const bodyText = generateBabbleParagraph(words, random, 5);
    const html =
      `<!doctype html><html lang="en"><head><meta charset="utf-8">` +
      `<meta name="robots" content="noindex, nofollow">` +
      `<title>${escapeHtmlText(generateBabbleParagraph(words, random, 1))}</title>` +
      `</head><body><main><p>${escapeHtmlText(bodyText)}</p><ul>${linksHtml}</ul></main></body></html>`;

    return {
      index,
      fileName,
      targets,
      html,
    };
  });

  const entryFileName = fileNames[0] as string;
  const honeypotLinkHtml =
    `<a href="./${escapeHtmlText(entryFileName)}" hidden aria-hidden="true" tabindex="-1" rel="nofollow">` +
    `Internal Reference Index</a>`;

  return {
    entryFileName,
    honeypotLinkHtml,
    nodes,
  };
}
