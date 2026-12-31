import { useState } from "react";
import { Info, X } from "lucide-react";
import { translate } from "../lib/i18n";

export function AboutInfoButton({
  language,
  variant = "sidebar",
}: {
  language: string;
  variant?: "sidebar" | "icon";
}) {
  const [open, setOpen] = useState(false);
  const title = translate(language, "info.title");
  const credit = translate(language, "info.credit");

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={translate(language, "info.tooltip")}
        title={translate(language, "info.tooltip")}
        className={
          variant === "icon"
            ? "rounded p-1.5 text-muted transition-colors hover:bg-panel hover:text-ink"
            : "solexa-inset inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-ink transition-colors hover:border-amber hover:text-amber"
        }
      >
        {variant === "sidebar" ? (
          <span
            aria-hidden="true"
            className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-amber/70 bg-amber/10 font-mono text-[10px] font-bold leading-none text-amber"
          >
            i
          </span>
        ) : (
          <Info className="h-3.5 w-3.5 text-amber" aria-hidden="true" />
        )}
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-graphite/85 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={title}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="solexa-elevated w-[min(92vw,460px)] rounded-2xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-amber/60 bg-amber/10 font-mono text-xs font-semibold text-amber">
                  i
                </span>
                <h2 className="text-sm font-semibold text-ink">{title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={translate(language, "common.close")}
                className="rounded p-1 text-muted transition-colors hover:bg-panel hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p
              className="solexa-inset rounded-xl p-3 text-xs leading-relaxed text-ink"
              dir={language === "fa" || language === "ar" ? "rtl" : "ltr"}
            >
              {credit}
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg bg-amber px-3 py-1.5 text-xs font-semibold text-onaccent hover:opacity-90"
              >
                {translate(language, "common.close")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
