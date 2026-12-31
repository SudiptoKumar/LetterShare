"use client";

import { Check } from "lucide-react";
import { translate, useLang, type Lang } from "@/lib/i18n";
import { THEMES, type ThemeId } from "@/lib/themes";

type TemplatePickerProps = {
  value: ThemeId;
  onChange: (themeId: ThemeId) => void;
  lang?: Lang;
};

/**
 * Paper picker: every theme previewed with real sample handwriting,
 * selected state ring + check, full keyboard support via native buttons.
 * Switching papers never touches the letter text itself.
 */
export function TemplatePicker({ value, onChange, lang: langProp }: TemplatePickerProps) {
  const { lang: contextLang, t } = useLang();
  const lang = langProp ?? contextLang;
  const sample = translate(lang, "home.templateSample");

  return (
    <>
    <style>{`@media (min-width:720px){.template-grid--compact{grid-template-columns:repeat(3,minmax(0,1fr))!important}} @media (min-width:1100px){.template-grid--compact{grid-template-columns:repeat(4,minmax(0,1fr))!important}}`}</style>
    <div className="template-grid template-grid--compact" role="radiogroup" aria-label={t("compose.paper")} style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gridAutoRows: "1fr", gap: 10 }}>
      {THEMES.map((theme) => {
        const selected = theme.id === value;
        const name = lang === "bn" ? theme.nameBn : theme.nameEn;
        const fontClass =
          lang === "en" && theme.fontClass === "font-hand-bn"
            ? "font-hand-en"
            : theme.fontClass;
        return (
          <button
            key={theme.id}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={name}
            className="template-option template-option--compact"
            data-selected={selected || undefined}
            style={{ display: "flex", flexDirection: "column", height: "100%", minWidth: 0 }}
            onClick={() => onChange(theme.id)}
          >
            <span
              className="template-preview template-preview--compact"
              style={{
                background: theme.paper,
                color: theme.ink,
                borderColor: selected ? undefined : theme.border,
                display: "flex",
                flexDirection: "column",
                boxSizing: "border-box",
                width: "100%",
                height: 98,
                minHeight: 98,
                padding: 10,
                overflow: "hidden",
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  display: "block",
                  width: 28,
                  height: 3,
                  borderRadius: 2,
                  background: theme.accent,
                  marginBottom: 6,
                  flex: "none",
                }}
              />
              <span
                className={fontClass}
                lang={lang}
                style={{
                  display: "-webkit-box",
                  WebkitBoxOrient: "vertical",
                  WebkitLineClamp: 2,
                  fontSize: 15,
                  lineHeight: 1.35,
                  whiteSpace: "pre-wrap",
                  overflow: "hidden",
                  minWidth: 0,
                }}
              >
                {sample}
              </span>
              <span className="template-name template-name--inside" title={name} style={{ display: "flex", alignItems: "center", gap: 4, marginTop: "auto", paddingTop: 6, minWidth: 0, fontSize: 13, lineHeight: 1.3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {selected ? <Check size={15} className="template-check" aria-hidden="true" /> : null}
                <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{name}</span>
              </span>
            </span>
          </button>
        );
      })}
    </div>
    </>
  );
}

export default TemplatePicker;
