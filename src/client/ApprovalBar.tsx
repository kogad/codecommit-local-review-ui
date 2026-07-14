"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchApproval, setApproval } from "./api";
import { useT } from "./i18n/useT";
import { apiErrorMessage } from "./i18n/errors";
import type { ApprovalStateValue } from "../shared/types";

function shortArn(arn: string): string {
  return arn.split("/").pop() ?? arn;
}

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
    <div className="approval-row">
      <strong>{t("approval.label")}</strong>
      <span>
        {error
          ? t("approval.loadError", { msg: apiErrorMessage(error, t) })
          : !data
            ? t("common.loading")
            : data.approvals.length === 0
              ? t("approval.none")
              : t("approval.approvers", {
                  names: data.approvals.map((a) => shortArn(a.userArn)).join(", "),
                })}
      </span>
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
      {mutation.error ? (
        <span className="error-text">{apiErrorMessage(mutation.error, t)}</span>
      ) : null}
    </div>
  );
}
