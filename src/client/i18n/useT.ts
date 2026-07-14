"use client";

import { useI18n } from "./I18nProvider";
import { messages, translate, type Locale, type TFunc } from "./messages";

export function useT(): { t: TFunc; locale: Locale; setLocale: (l: Locale) => void } {
  const { locale, setLocale } = useI18n();
  const dict = messages[locale];
  const t: TFunc = (key, params) => translate(dict, key, params);
  return { t, locale, setLocale };
}
