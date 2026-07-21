"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchPull, fetchMergeOptions, mergePr } from "./api";
import { useT } from "./i18n/useT";
import { apiErrorMessage } from "./i18n/errors";
import type { MergeStrategy } from "../shared/types";

// CodeCommit のコミットメッセージ上限より十分手前でクライアント側でも予防する。
const COMMIT_MESSAGE_MAX = 10000;

export function MergeBar({ repo, prId }: { repo: string; prId: string }) {
  const { t } = useT();
  const qc = useQueryClient();
  const [strategy, setStrategy] = useState<MergeStrategy | "">("");
  // null = 未編集（PR タイトルを使う）。"" は「ユーザーが空にした」を表す。
  const [message, setMessage] = useState<string | null>(null);

  const prQ = useQuery({
    queryKey: ["pull", repo, prId],
    queryFn: () => fetchPull(repo, prId),
  });
  const isOpen = prQ.data?.pullRequest.pullRequestStatus === "OPEN";
  const optionsQ = useQuery({
    queryKey: ["merge-options", repo, prId],
    queryFn: () => fetchMergeOptions(repo, prId),
    enabled: isOpen,
  });

  const merge = useMutation({
    mutationFn: (payload: {
      strategy: MergeStrategy;
      sourceCommitId: string;
      commitMessage?: string;
    }) => mergePr(repo, prId, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["pull", repo, prId] });
      qc.invalidateQueries({ queryKey: ["approval", repo, prId] });
      qc.invalidateQueries({ queryKey: ["merge-options", repo, prId] });
    },
  });

  if (!prQ.data) return null;
  const pr = prQ.data.pullRequest;

  if (!isOpen) {
    return (
      <section className="merge-bar">
        <strong>{t("merge.title")}</strong>
        <p>{pr.isMerged ? t("merge.merged") : t("merge.closedUnmerged")}</p>
      </section>
    );
  }

  const options = optionsQ.data;
  const strategies = options?.strategies ?? [];
  // 保存済みの選択がまだ提供されている場合のみ採用(refetch で消えた戦略を送らない)
  const effectiveStrategy: MergeStrategy | "" =
    strategy !== "" && strategies.includes(strategy) ? strategy : (strategies[0] ?? "");
  const needsMessage = effectiveStrategy === "SQUASH" || effectiveStrategy === "THREE_WAY";
  const messageValue = message ?? pr.title;

  const strategyLabel = (s: MergeStrategy) =>
    s === "FAST_FORWARD" ? t("merge.ff") : s === "SQUASH" ? t("merge.squash") : t("merge.threeway");

  return (
    <section className="merge-bar">
      <strong>{t("merge.title")}</strong>
      {optionsQ.isPending ? (
        <p>{t("common.loading")}</p>
      ) : optionsQ.error ? (
        <p className="error-text">{apiErrorMessage(optionsQ.error, t)}</p>
      ) : strategies.length === 0 ? (
        <p className="error-text">{t("merge.conflict")}</p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!options || !effectiveStrategy) return;
            const trimmed = messageValue.trim();
            merge.mutate({
              strategy: effectiveStrategy,
              sourceCommitId: options.sourceCommitId,
              commitMessage: needsMessage && trimmed ? trimmed : undefined,
            });
          }}
        >
          <label>
            {t("merge.strategy")}{" "}
            <select
              value={effectiveStrategy}
              onChange={(e) => setStrategy(e.target.value as MergeStrategy)}
            >
              {strategies.map((s) => (
                <option key={s} value={s}>
                  {strategyLabel(s)}
                </option>
              ))}
            </select>
          </label>
          {needsMessage ? (
            <label className="merge-msg">
              {t("merge.commitMessage")}
              <textarea
                rows={3}
                maxLength={COMMIT_MESSAGE_MAX}
                value={messageValue}
                onChange={(e) => setMessage(e.target.value)}
              />
            </label>
          ) : null}
          <div className="row">
            {merge.error ? (
              <span className="error-text">{apiErrorMessage(merge.error, t)}</span>
            ) : null}
            <button type="submit" className="gh-btn gh-btn-primary" disabled={merge.isPending}>
              {t("merge.button")}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
