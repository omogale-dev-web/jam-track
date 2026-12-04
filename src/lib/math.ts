import katex from "katex";

export type Segment = { type: "text" | "inline" | "display"; value: string };

const DELIMITERS = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\$((?:\\.|[^$\\])+?)\$/g;

export function parseMath(source: string): Segment[] {
  const out: Segment[] = [];
  let last = 0;
  for (const m of source.matchAll(DELIMITERS)) {
    if (m.index > last) out.push({ type: "text", value: source.slice(last, m.index) });
    const display = m[1] ?? m[2];
    out.push(display !== undefined ? { type: "display", value: display } : { type: "inline", value: m[3] ?? m[4] });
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
