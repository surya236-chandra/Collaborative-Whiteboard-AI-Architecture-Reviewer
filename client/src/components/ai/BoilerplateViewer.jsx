import { useState } from "react";
import { Highlight, themes } from "prism-react-renderer";
import { Check, Copy, Download } from "lucide-react";
import { useAuthStore } from "../../store/useAuthStore.js";

export function BoilerplateViewer({ boilerplateCode }) {
  const theme = useAuthStore((s) => s.theme);
  const [copied, setCopied] = useState(false);

  if (!boilerplateCode?.code) return null;

  const { language = "javascript", filename = "starter.js", code } = boilerplateCode;

  async function handleCopy() {
    await navigator.clipboard?.writeText(code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  function handleDownload() {
    const blob = new Blob([code], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="overflow-hidden rounded-[2px] border border-[var(--border-strong)] bg-surface">
      <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-3 py-2">
        <span className="truncate font-mono text-[10px] font-semibold tracking-wider text-sea">
          {filename}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-[2px] border border-[var(--border-strong)] px-2 py-0.5 font-mono text-[10px] font-medium text-ink hover:border-sea"
          >
            {copied ? <Check className="h-3 w-3 text-sea" /> : <Copy className="h-3 w-3" />}
            <span>{copied ? "COPIED" : "COPY"}</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            title="Download boilerplate file"
            className="rounded-[2px] border border-[var(--border-strong)] p-1 text-ink hover:border-sea hover:text-sea"
          >
            <Download className="h-3 w-3" />
          </button>
        </div>
      </div>

      <Highlight
        theme={theme === "dark" ? themes.nightOwl : themes.github}
        code={code.trim()}
        language={language}
      >
        {({ style, tokens, getLineProps, getTokenProps }) => (
          <pre
            style={{ ...style, background: "transparent" }}
            className="max-h-60 overflow-auto p-3 font-mono text-[11px] leading-relaxed"
          >
            {tokens.map((line, i) => (
              <div key={i} {...getLineProps({ line })}>
                <span className="mr-3 inline-block w-5 select-none text-right text-muted/60">
                  {i + 1}
                </span>
                {line.map((token, key) => (
                  <span key={key} {...getTokenProps({ token })} />
                ))}
              </div>
            ))}
          </pre>
        )}
      </Highlight>
    </div>
  );
}
