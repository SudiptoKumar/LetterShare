"use client";

import { Check } from "lucide-react";
import { useLang, type Lang } from "@/lib/i18n";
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
  const sample = t("home.templateSample");

  return (
    <div className="template-grid" role="radiogroup" aria-label={t("compose.paper")}>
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
            className="template-option"
            onClick={() => onChange(theme.id)}
          >
            <span
              className="template-preview"
              style={{
                background: theme.paper,
                color: theme.ink,
                borderColor: selected ? undefined : theme.border,
                display: "block",
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  display: "block",
                  width: 34,
                  height: 4,
                  borderRadius: 2,
                  background: theme.accent,
                  marginBottom: 10,
                }}
              />
              <span
                className={fontClass}
                lang={lang}
                style={{
                  display: "block",
                  fontSize: 17,
                  whiteSpace: "pre-wrap",
                  overflow: "hidden",
                }}
              >
                {sample}
              </span>
            </span>
            <span className="template-name">
              {selected ? <Check size={16} className="template-check" aria-hidden="true" /> : null}
              {name}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default TemplatePicker;
