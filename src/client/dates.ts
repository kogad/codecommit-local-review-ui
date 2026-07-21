import type { Locale } from "./i18n/messages";

// GitHub 表記に合わせた日付（en: "Jul 13, 2026" / ja: "2026年7月13日"）。
export function formatDate(iso: string | undefined, locale: Locale): string | undefined {
  if (!iso) return undefined;
  return new Date(iso).toLocaleDateString(locale === "ja" ? "ja-JP" : "en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
