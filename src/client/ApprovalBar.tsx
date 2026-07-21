"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchApproval, setApproval } from "./api";
import { Avatar } from "./Avatar";
import { Octicon } from "./icons";
import { useT } from "./i18n/useT";
import { apiErrorMessage } from "./i18n/errors";
import type { ApprovalStateValue } from "../shared/types";

function shortArn(arn: string): string {
  return arn.split("/").pop() ?? arn;
}

// GitHub の Conversation サイドバー「Reviewers」相当。CodeCommit の承認状態を
// 一覧し、承認/取り消しのアクションを提供する。
export function ApprovalBar({ repo, prId }: { repo: string; prId: string }) {
  const { t } = useT();
  const qc = useQueryClient();
  const { data, error } = useQuery({
    queryKey: ["approval", repo, prId],
    queryFn: () => fetchApproval(repo, prId),
  });
  const mutation = useMutation({
    mutationFn: (approvalState: ApprovalStateValue) => setApproval(repo, prId, approvalState),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["approval", repo, prId] }),
  });

  return (
    <section className="sidebar-section">
      <h3 className="sidebar-title">{t("sidebar.reviewers")}</h3>
      {error ? (
        <span className="error-text">
          {t("approval.loadError", { msg: apiErrorMessage(error, t) })}
        </span>
      ) : !data ? (
        <span className="sidebar-muted">{t("common.loading")}</span>
      ) : data.approvals.length === 0 ? (
        <span className="sidebar-muted">{t("approval.none")}</span>
      ) : (
        data.approvals.map((a) => (
          <div className="sidebar-row" key={a.userArn}>
            <Avatar name={shortArn(a.userArn)} size={20} />
            <span className="sidebar-row-name">{shortArn(a.userArn)}</span>
            <span className="approval-check">
              <Octicon name="check" />
            </span>
          </div>
        ))
      )}
      <div className="sidebar-actions">
        <button
          type="button"
          className="gh-btn"
          onClick={() => mutation.mutate("APPROVE")}
          disabled={mutation.isPending}
        >
          {t("approval.approve")}
        </button>
        <button
          type="button"
          className="gh-btn"
          onClick={() => mutation.mutate("REVOKE")}
          disabled={mutation.isPending}
        >
          {t("approval.revoke")}
        </button>
      </div>
      {mutation.error ? (
        <span className="error-text">{apiErrorMessage(mutation.error, t)}</span>
      ) : null}
    </section>
  );
}
