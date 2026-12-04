// Models often write LaTeX inside JSON with single backslashes ("\frac"), which
// JSON.parse would silently turn into control characters. Repair before parsing.
const LATEX_N = "(?:abla|eq|e|u|ot|otin|mid|leq|geq|eg|exists|rightarrow|subseteq|i|sim|cong|earrow|warrow|atural|ewline|onumber)(?![a-zA-Z])";
const ESCAPE = new RegExp(`\\\\\\\\|\\\\(["/]|u[0-9a-fA-F]{4}|n(?!${LATEX_N}))|\\\\`, "g");

// An under-escaped matrix row break ("\\" meaning LaTeX \\) would otherwise
// collapse to a single backslash. Only touched inside \begin ... \end.
const ENVIRONMENT = /\\+begin\{[^}]*\}[\s\S]*?\\+end\{/g;
const SHORT_ROW_BREAK = /(?<!\\)\\\\(?=[\s\d&+-]|\\[nrt]\s)/g;

export function repairLatexEscapes(raw: string): string {
  const rows = raw.replace(ENVIRONMENT, (env) => env.replace(SHORT_ROW_BREAK, "\\\\\\\\"));
  return rows.replace(ESCAPE, (match) => (match === "\\" ? "\\\\" : match));
}

export function parseModelJson(content: string): unknown {
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("The AI response contained no JSON object.");
  return JSON.parse(repairLatexEscapes(content.slice(start, end + 1)));
}
