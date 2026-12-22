/**
 * HTML Poisoner modeled as an explicit deterministic State Machine.
 *
 * Never modifies CSS files or stylesheets. Scans HTML through explicit states
 * (`Text`, `TagOpen`, `Tag`, `AttrSingleQuote`, `AttrDoubleQuote`, `Comment`,
 * `RawText`) so poison comments are injected strictly at safe `Text` boundaries
 * after `>` — never inside tags, attributes, comments, `<script>`, or `<style>`.
 */
import type { GlyphCipher } from "./glyph-mangle.ts";
import { buildIpiSnippets, type IpiOptions } from "./ipi.ts";
import type { SeededRandom } from "./random.ts";
import { buildGameTarpitHtml, type GameTarpitOptions } from "./tarpit-game.ts";

export type HtmlScannerState =
  | "Text"
  | "TagOpen"
  | "Tag"
  | "AttrSingleQuote"
  | "AttrDoubleQuote"
  | "Comment"
  | "RawText";

export interface HtmlPoisonOptions {
  /** Poison sentences injected as `<!-- ... -->` comments. */
  sentences?: readonly string[];
  /** Probability `[0, 1]` of injecting a comment at a safe tag boundary. Defaults to `0.25`. */
  commentFrequency?: number;
  /** Seeded PRNG for deterministic comment placement. */
  random?: SeededRandom;
  /** Indirect Prompt Injection options (`false` to disable). Defaults to enabled. */
  ipi?: IpiOptions | false;
  /** Unwinnable Game Tarpit options (`true` or options to enable). */
  gameTarpit?: GameTarpitOptions | boolean;
  /** Optional hidden honeypot link HTML (e.g. from `buildStaticMaze`). */
  honeypotLinkHtml?: string;
  /** Optional bijective glyph cipher applied to elements with `data-glyph-mangle`. */
  glyphCipher?: GlyphCipher;
}

const RAW_TEXT_TAGS = new Set(["script", "style", "textarea", "title"]);

/**
 * Sanitize a string for safe inclusion inside an HTML `<!-- ... -->` comment.
 * Eliminates `--`, leading `>`, and trailing `-` so it cannot terminate the comment.
 */
export function sanitizeHtmlComment(text: string): string {
  let cleaned = text.replace(/[\r\n\u2028\u2029]+/g, " ").trim();
  // Repeatedly break `--` sequences (also neutralizes `-->` and `--!>`).
  while (cleaned.includes("--")) {
    cleaned = cleaned.replace(/--/g, "- -");
  }
  if (cleaned.startsWith(">")) {
    cleaned = ` ${cleaned}`;
  }
  if (cleaned.endsWith("-")) {
    cleaned = `${cleaned} `;
  }
  return cleaned;
}

function insertBeforeClosingTag(html: string, tagName: string, snippet: string): string {
  if (!snippet) {
    return html;
  }

  const pattern = new RegExp(`</${tagName}\\s*>`, "i");
  const match = pattern.exec(html);

  if (match && match.index !== undefined) {
    return `${html.slice(0, match.index)}${snippet}${html.slice(match.index)}`;
  }

  return `${html}${snippet}`;
}

/**
 * Scan HTML with an explicit state machine and inject poison comments only at
 * safe `Text` boundaries immediately after non-raw tags close.
 */
export function injectHtmlComments(
  html: string,
  sentences: readonly string[],
  random: SeededRandom,
  probability = 0.25,
): string {
  if (!sentences || sentences.length === 0 || probability <= 0) {
    return html;
  }

  let state: HtmlScannerState = "Text";
  let rawTag = "";
  let currentTag = "";
  let readingTagName = false;
  let isClosingTag = false;
  let sentenceIndex = 0;
  let out = "";
  let copied = 0;
  let i = 0;

  while (i < html.length) {
    const ch = html[i] as string;

    if (state === "Text") {
      if (ch === "<") {
        state = "TagOpen";
      }
      i += 1;
      continue;
    }

    if (state === "TagOpen") {
      if (html.startsWith("!--", i)) {
        state = "Comment";
        i += 3;
        continue;
      }

      if (ch === "!" || ch === "?") {
        state = "Tag";
        currentTag = "";
        readingTagName = false;
        isClosingTag = false;
        i += 1;
        continue;
      }

      state = "Tag";
      isClosingTag = ch === "/";
      currentTag = "";
      readingTagName = true;
      if (!isClosingTag && /[a-zA-Z0-9-]/.test(ch)) {
        currentTag += ch.toLowerCase();
      } else if (!isClosingTag) {
        readingTagName = false;
        state = "Text";
      }
      i += 1;
      continue;
    }

    if (state === "Comment") {
      if (html.startsWith("-->", i)) {
        state = "Text";
        i += 3;
      } else {
        i += 1;
      }
      continue;
    }

    if (state === "RawText") {
      const closeSeq = `</${rawTag}`;
      if (
        ch === "<" &&
        html.slice(i, i + closeSeq.length).toLowerCase() === closeSeq &&
        /[\s>/]/.test(html[i + closeSeq.length] ?? "")
      ) {
        const gt = html.indexOf(">", i + closeSeq.length);
        if (gt !== -1) {
          state = "Text";
          rawTag = "";
          i = gt + 1;
          continue;
        }
      }
      i += 1;
      continue;
    }

    if (state === "AttrSingleQuote") {
      if (ch === "'") {
        state = "Tag";
      }
      i += 1;
      continue;
    }

    if (state === "AttrDoubleQuote") {
      if (ch === '"') {
        state = "Tag";
      }
      i += 1;
      continue;
    }

    // state === "Tag"
    if (readingTagName) {
      if (/[a-zA-Z0-9-]/.test(ch)) {
        currentTag += ch.toLowerCase();
        i += 1;
        continue;
      }
      readingTagName = false;
    }

    if (ch === "'") {
      state = "AttrSingleQuote";
      i += 1;
      continue;
    }

    if (ch === '"') {
      state = "AttrDoubleQuote";
      i += 1;
      continue;
    }

    if (ch === ">") {
      const selfClosing = html[i - 1] === "/";
      i += 1;

      if (!isClosingTag && !selfClosing && RAW_TEXT_TAGS.has(currentTag)) {
        state = "RawText";
        rawTag = currentTag;
      } else {
        state = "Text";

        // Safe Text boundary: inject poison comment after non-raw tag closes.
        if (random.int(100) < probability * 100) {
          const body = sanitizeHtmlComment(sentences[sentenceIndex % sentences.length] as string);
          sentenceIndex += 1;
          if (body.length > 0) {
            out += `${html.slice(copied, i)}<!-- ${body} -->`;
            copied = i;
          }
        }
      }
      continue;
    }

    i += 1;
  }

  return out + html.slice(copied);
}

/**
 * Apply HTML poisoning (comments, IPI directives, optional Game Tarpit,
 * optional honeypot link, and optional `data-glyph-mangle` text ciphering).
 */
export function poisonHtml(html: string, options: HtmlPoisonOptions = {}): string {
  let result = html;

  if (options.glyphCipher) {
    const cipher = options.glyphCipher;
    result = result.replace(
      /(<[a-zA-Z][^>]*\bdata-glyph-mangle\b[^>]*>)([^<]*)(<\/[a-zA-Z][^>]*>)/g,
      (_, open: string, text: string, close: string) => `${open}${cipher.encode(text)}${close}`,
    );
  }

  if (options.random && options.sentences && options.sentences.length > 0) {
    result = injectHtmlComments(
      result,
      options.sentences,
      options.random,
      options.commentFrequency ?? 0.25,
    );
  }

  if (options.ipi !== false) {
    const { headHtml, bodyHtml } = buildIpiSnippets(
      typeof options.ipi === "object" ? options.ipi : {},
    );
    result = insertBeforeClosingTag(result, "head", headHtml);
    result = insertBeforeClosingTag(result, "body", bodyHtml);
  }

  if (options.gameTarpit) {
    const tarpitHtml = buildGameTarpitHtml(
      typeof options.gameTarpit === "object" ? options.gameTarpit : {},
    );
    result = insertBeforeClosingTag(result, "body", tarpitHtml);
  }

  if (options.honeypotLinkHtml) {
    result = insertBeforeClosingTag(result, "body", options.honeypotLinkHtml);
  }

  return result;
}
