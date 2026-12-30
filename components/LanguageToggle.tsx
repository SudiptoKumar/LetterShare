"use client";

import { useLang, type Lang } from "@/lib/i18n";

export function LanguageToggle() {
  const { lang, setLang, t } = useLang();

  const options: { value: Lang; label: string; aria: string }[] = [
    { value: "bn", label: "বাং", aria: "বাংলা" },
    { value: "en", label: "EN", aria: "English" },
  ];

  return (
    <div className="lang-toggle" role="group" aria-label={t("nav.language")}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={lang === option.value}
          aria-label={option.aria}
          lang={option.value}
          onClick={() => setLang(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export default LanguageToggle;
