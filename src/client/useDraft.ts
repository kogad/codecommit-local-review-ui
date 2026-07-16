"use client";

import { useEffect, useState } from "react";
import { loadDraft, saveDraft, type DraftStorage } from "./drafts";

// window.localStorage を安全に取得（SSR や無効環境では null）。
function getStorage(): DraftStorage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

// key が null/空のときは永続化せず素の useState として振る舞う。
export function useDraft(key: string | null): {
  text: string;
  setText: (v: string) => void;
  clear: () => void;
} {
  const [text, setTextState] = useState("");

  // マウント後（および key 変更時）に復元。SSR/初回は空なのでハイドレーション不整合なし。
  useEffect(() => {
    if (!key) return;
    const storage = getStorage();
    if (storage) setTextState(loadDraft(storage, key));
  }, [key]);

  const setText = (v: string) => {
    setTextState(v); // React state を必ず先に更新（ストレージ失敗で入力が壊れない）
    if (!key) return;
    const storage = getStorage();
    if (storage) saveDraft(storage, key, v);
  };

  const clear = () => {
    setTextState("");
    if (!key) return;
    const storage = getStorage();
    if (storage) saveDraft(storage, key, "");
  };

  return { text, setText, clear };
}
