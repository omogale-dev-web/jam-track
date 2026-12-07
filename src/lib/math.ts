import katex from "katex";

export type Segment = { type: "text" | "inline" | "display"; value: string };

const DELIMITERS = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\$((?:\\.|[^$\\])+?)\$/g;

/**
 * Models sometimes write every backslash twice ("\\exists"). In LaTeX that means a line break
 * followed by the word "exists". A line break right before a command name or punctuation is never
 * intended, so such pairs are turned back into one backslash. Matrix row breaks ("a \\ b") are untouched.
 */
export function fixDoubledBackslashes(tex: string): string {
  return tex.replace(/(?<!\\)\\\\(?=[A-Za-z]{2,}|[{};,:!])/g, "\\");
}

function braceDepth(s: string, upto: number): number {
  let depth = 0;
  for (let i = 0; i < upto; i++) {
    if (s[i] === "\\") i++;
    else if (s[i] === "{") depth++;
    else if (s[i] === "}") depth--;
  }
  return depth;
}

/**
 * KaTeX never wraps the words inside \text{...}, so a long option runs off the screen.
 * Words at the top level of an inline formula are taken out and shown as ordinary, wrappable text.
 */
function splitWords(tex: string): Segment[] {
  const out: Segment[] = [];
  let last = 0;
  for (const m of tex.matchAll(/\\text\{([^{}]*)\}/g)) {
    const before = tex.slice(0, m.index);
    const inEnvironment = (before.match(/\\begin\{/g)?.length ?? 0) > (before.match(/\\end\{/g)?.length ?? 0);
    if (braceDepth(tex, m.index) !== 0 || inEnvironment) continue;
    const math = tex.slice(last, m.index).trim();
    if (math) out.push({ type: "inline", value: math });
    out.push({ type: "text", value: m[1] });
    last = m.index + m[0].length;
  }
  const rest = tex.slice(last).trim();
  if (rest) out.push({ type: "inline", value: rest });
  return out.length ? out : [{ type: "inline", value: tex }];
}

export function parseMath(source: string): Segment[] {
  const out: Segment[] = [];
  let last = 0;
  for (const m of source.matchAll(DELIMITERS)) {
    if (m.index > last) out.push({ type: "text", value: source.slice(last, m.index) });
    const display = m[1] ?? m[2];
    const value = fixDoubledBackslashes(display ?? m[3] ?? m[4]);
    if (display !== undefined) out.push({ type: "display", value });
    else out.push(...splitWords(value));
    last = m.index + m[0].length;
  }
  if (last < source.length) out.push({ type: "text", value: source.slice(last) });
  return out;
}

export function renderTex(tex: string, display: boolean): string {
  return katex.renderToString(tex, { displayMode: display, throwOnError: true, strict: "ignore", trust: false });
}

/** Returns why a string would show students raw markup, or null if it is clean. */
export function mathProblem(source: string): string | null {
  for (const seg of parseMath(source)) {
    if (seg.type === "text") {
      const text = seg.value.replace(/_{3,}/g, ""); // answer blanks are fine
      if (text.includes("$")) return "unbalanced $ delimiter";
      if (/[\\^_{}]|\*\*|```/.test(text)) return "mathematics or markup outside math delimiters";
    } else {
      try {
        renderTex(seg.value, seg.type === "display");
      } catch {
        return "LaTeX that cannot be rendered";
      }
    }
  }
  return null;
}
