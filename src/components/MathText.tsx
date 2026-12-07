import { parseMath, renderTex } from "@/lib/math";

/** Renders text containing $...$ / $$...$$ with KaTeX. Raw LaTeX is never shown. */
export function MathText({ children, className = "" }: { children: string; className?: string }) {
  const segments = parseMath(children);
  return (
    <span className={`math block min-w-0 whitespace-pre-line [overflow-wrap:anywhere] ${className}`}>
      {segments.map((seg, i) => {
        if (seg.type === "text") {
          let value = seg.value;
          if (segments[i - 1]?.type === "display") value = value.replace(/^\s*\n/, "");
          if (segments[i + 1]?.type === "display") value = value.replace(/\n\s*$/, "");
          return <span key={i}>{value}</span>;
        }
        let html: string;
        try {
          html = renderTex(seg.value, seg.type === "display");
        } catch {
          return <em key={i}>[formula unavailable]</em>;
        }
        // KaTeX output is generated with trust disabled, so it is safe to inject.
        return <span key={i} className={`math-${seg.type}`} dangerouslySetInnerHTML={{ __html: html }} />;
      })}
    </span>
  );
}
