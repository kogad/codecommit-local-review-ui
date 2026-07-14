"use client";

import { useT } from "./i18n/useT";

export function LanguageToggle() {
  const { t, locale, setLocale } = useT();
  return (
    <span className="view-switch lang-toggle">
      <button
        type="button"
        className={locale === "ja" ? "gh-btn active" : "gh-btn"}
        onClick={() => setLocale("ja")}
      >
        {t("lang.ja")}
      </button>
      <button
        type="button"
        className={locale === "en" ? "gh-btn active" : "gh-btn"}
        onClick={() => setLocale("en")}
      >
        {t("lang.en")}
      </button>
    </span>
  );
}
