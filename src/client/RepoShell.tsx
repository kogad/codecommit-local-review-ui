"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Octicon } from "./icons";
import { useT } from "./i18n/useT";

export function RepoShell({ repo, children }: { repo: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const { t } = useT();
  const base = `/repos/${encodeURIComponent(repo)}`;
  const pullsActive = pathname.startsWith(`${base}/pulls`);

  return (
    <>
      <section className="repo-masthead">
        <div className="container repo-masthead-inner">
          <div className="repo-title-row">
            <span className="repo-title-icon">
              <Octicon name="repo" size={18} />
            </span>
            <Link href={base} className="repo-title-link">
              {repo}
            </Link>
            <span className="visibility-pill">{t("repo.private")}</span>
          </div>
          <nav className="repo-nav" aria-label={t("repo.nav")}>
            <Link
              href={base}
              className={!pullsActive ? "repo-nav-item active" : "repo-nav-item"}
              aria-current={!pullsActive ? "page" : undefined}
            >
              <Octicon name="code" />
              {t("repo.code")}
            </Link>
            <Link
              href={`${base}/pulls`}
              className={pullsActive ? "repo-nav-item active" : "repo-nav-item"}
              aria-current={pullsActive ? "page" : undefined}
            >
              <Octicon name="git-pull-request" />
              {t("repo.pulls")}
            </Link>
          </nav>
        </div>
      </section>
      {children}
    </>
  );
}
