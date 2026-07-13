"use client";

import { useEffect, useState } from "react";

export type UiTheme = "light" | "dark";

// prefers-color-scheme に追従する。SSR とのミスマッチを避けるため初期値は light、
// マウント後に実際の設定へ合わせる。
export function useSystemTheme(): UiTheme {
  const [theme, setTheme] = useState<UiTheme>("light");
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => setTheme(mq.matches ? "dark" : "light");
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);
  return theme;
}
