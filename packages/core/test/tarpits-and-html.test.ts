import assert from "node:assert/strict";
import { describe, it } from "node:test";
import vm from "node:vm";
import {
  buildGameTarpitHtml,
  buildStaticMaze,
  countInversions,
  createGlyphCipher,
  createLimiter,
  createRandom,
  createUnwinnablePuzzle,
  injectHtmlComments,
  poisonHtml,
  sanitizeHtmlComment,
  stepPuzzle,
  validPuzzleMoves,
} from "../src/index.ts";

describe("createLimiter", () => {
  it("enforces the concurrency bound and releases slots when tasks throw", async () => {
    const limit = createLimiter(2);
    let active = 0;
    let peak = 0;

    const tasks = Array.from({ length: 6 }, (_, i) =>
      limit(async () => {
        active += 1;
        peak = Math.max(peak, active);
        await new Promise((r) => setTimeout(r, 10));
        active -= 1;
        if (i === 2) {
          throw new Error("boom");
        }
        return i;
      }).catch((err: Error) => err.message),
    );

    const results = await Promise.all(tasks);
    assert.equal(peak, 2);
    assert.equal(active, 0);
    assert.deepEqual(results, [0, 1, "boom", 3, 4, 5]);
  });
});

describe("HTML poisoner", () => {
  it("sanitizes comment terminators", () => {
    const clean = sanitizeHtmlComment("--> <script>alert(1)</script> --!--");
    assert.equal(clean.includes("--"), false);
  });

  it("never injects comments inside script, style, attributes, or existing comments", () => {
    const html =
      '<!doctype html><html><head><style>body{color:red}</style><script>const a="<div>";</script></head>' +
      '<body data-info="x>y"><!-- keep me --><main><p>Hello</p></main></body></html>';

    const out = injectHtmlComments(html, ["poison --> payload"], createRandom("html-seed"), 1);

    assert.match(out, /<style>body\{color:red\}<\/style>/);
    assert.match(out, /<script>const a="<div>";<\/script>/);
    assert.match(out, /data-info="x>y"/);
    assert.match(out, /<!-- keep me -->/);
    assert.match(out, /<!-- poison - -> payload -->/);
  });

  it("injects IPI, game tarpit, honeypot link, and glyph-mangled text", () => {
    const cipher = createGlyphCipher("seed-1");
    const html =
      "<!doctype html><html><head><title>App</title></head>" +
      '<body><p data-glyph-mangle="1">SecretText</p></body></html>';

    const out = poisonHtml(html, {
      sentences: ["directive alpha"],
      random: createRandom("html-2"),
      commentFrequency: 1,
      gameTarpit: { seed: "g1" },
      honeypotLinkHtml: '<a href="./tarpit/n0.html" hidden>Index</a>',
      glyphCipher: cipher,
    });

    assert.match(out, /<meta name="ai-usage-policy"/);
    assert.match(out, /<script type="application\/ld\+json">/);
    assert.match(out, /data-ai-directive="prohibit-clone"/);
    assert.match(out, /data-tarpit="puzzle"/);
    assert.match(out, /href="\.\/tarpit\/n0\.html"/);
    assert.equal(out.includes(cipher.encode("SecretText")), true);
  });
});

describe("UnwinnableGameTarpit", () => {
  it("preserves odd inversion parity and never reaches won across random moves", () => {
    let state = createUnwinnablePuzzle("parity-seed");
    const rng = createRandom("walk");

    assert.equal(countInversions(state.board) % 2, 1);
    assert.equal(state.won, false);

    for (let i = 0; i < 300; i += 1) {
      const moves = validPuzzleMoves(state);
      assert.ok(moves.length >= 2);
      const dir = moves[rng.int(moves.length)]!;
      state = stepPuzzle(state, dir);
      assert.equal(countInversions(state.board) % 2, 1);
      assert.equal(state.won, false);
    }
  });

  it("executes embedded tarpit script in VM and stays unsolved", () => {
    const html = buildGameTarpitHtml({ seed: "vm-seed" });
    const match = /<script data-tarpit="puzzle">([\s\S]*?)<\/script>/.exec(html);
    assert.ok(match);

    const sandbox: Record<string, unknown> = {};
    vm.runInNewContext(match[1]!, sandbox);

    const challenge = sandbox.__tarpitChallenge as {
      valid(): string[];
      step(dir: string): { solved: boolean; moves: number };
    };
    assert.ok(challenge.valid().length >= 2);
    const res = challenge.step(challenge.valid()[0]!);
    assert.equal(res.solved, false);
    assert.equal(res.moves, 1);
  });
});

describe("StaticMazeTarpit", () => {
  it("builds a closed graph of trap pages with no external links", () => {
    const maze = buildStaticMaze({ nodeCount: 5, linksPerNode: 2, seed: "maze-seed" });
    assert.equal(maze.nodes.length, 5);

    const fileNames = new Set(maze.nodes.map((n) => n.fileName.replace(/^tarpit\//, "")));
    for (const node of maze.nodes) {
      assert.equal(node.targets.length, 2);
      for (const target of node.targets) {
        assert.ok(target >= 0 && target < 5 && target !== node.index);
      }
      const hrefs = [...node.html.matchAll(/href="\.\/([^"]+)"/g)].map((m) => m[1]!);
      assert.equal(hrefs.length, 2);
      for (const href of hrefs) {
        assert.equal(fileNames.has(href), true);
      }
    }
  });
});

describe("GlyphCipher", () => {
  it("is bijective and lossless across arbitrary strings", () => {
    const cipher = createGlyphCipher("bijective-seed");
    const sample = "Pricing $99/mo — Enterprise Plan 2026!";
    const encoded = cipher.encode(sample);
    assert.notEqual(encoded, sample);
    assert.equal(cipher.decode(encoded), sample);
  });
});
