"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchApproval, setApproval } from "./api";
import type { ApprovalStateValue } from "../shared/types";

function shortArn(arn: string): string {
  return arn.split("/").pop() ?? arn;
}

export function ApprovalBar({ repo, prId }: { repo: string; prId: string }) {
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
      <strong>承認:</strong>
      <span>
        {error
          ? `承認状態の取得に失敗しました: ${(error as Error).message}`
          : !data
            ? "読み込み中…"
            : data.approvals.length === 0
              ? "承認者なし"
              : `承認者: ${data.approvals.map((a) => shortArn(a.userArn)).join(", ")}`}
      </span>
      <button
        type="button"
        className="gh-btn"
        onClick={() => mutation.mutate("APPROVE")}
        disabled={mutation.isPending}
      >
        承認
      </button>
      <button
        type="button"
        className="gh-btn"
        onClick={() => mutation.mutate("REVOKE")}
        disabled={mutation.isPending}
      >
        取り消し
      </button>
      {mutation.error ? (
        <span className="error-text">{(mutation.error as Error).message}</span>
      ) : null}
    </div>
  );
}
