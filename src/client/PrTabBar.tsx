"use client";

import Link from "next/link";
import { TABS, type Tab } from "./prTabs";
import { Octicon, type IconName } from "./icons";
import { useT } from "./i18n/useT";

const TAB_ICONS: Record<Tab, IconName> = {
  conversation: "comment-discussion",
  commits: "git-commit",
  files: "file-diff",
};

// GitHub 風のタブバー。?tab= を切り替える <Link>（scroll={false} でタブ切替時の
// スクロール飛びを防ぐ）。count は未取得時 undefined でバッジ非表示。
export function PrTabBar({
  activeTab,
  counts,
}: {
  activeTab: Tab;
  counts: Record<Tab, number | undefined>;
}) {
  const { t } = useT();
  const label: Record<Tab, string> = {
    conversation: t("tab.conversation"),
    commits: t("tab.commits"),
    files: t("tab.files"),
  };
  return (
    <nav className="pr-tabs" aria-label={t("tab.nav")}>
      {TABS.map((tab) => {
        const count = counts[tab];
        return (
          <Link
            key={tab}
            href={`?tab=${tab}`}
            scroll={false}
            className={tab === activeTab ? "pr-tab active" : "pr-tab"}
            aria-current={tab === activeTab ? "page" : undefined}
          >
            <span className="tab-icon">
              <Octicon name={TAB_ICONS[tab]} />
            </span>
            {label[tab]}
            {count !== undefined ? <span className="gh-counter">{count}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}
