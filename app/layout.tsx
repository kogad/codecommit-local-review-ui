import "./globals.css";
import type { ReactNode } from "react";
import Link from "next/link";
import { Providers } from "@/src/client/providers";
import { I18nProvider } from "@/src/client/i18n/I18nProvider";
import { LanguageToggle } from "@/src/client/LanguageToggle";

export const metadata = {
  title: "CodeCommit Workspace",
  description: "A practical local workspace for AWS CodeCommit",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ja">
      <body>
        <Providers>
          <I18nProvider>
            <header className="gh-header">
              <Link href="/" className="brand">
                <span className="brand-mark" aria-hidden="true">
                  &lt;/&gt;
                </span>
                <span>CodeCommit Workspace</span>
              </Link>
              <span className="local-badge">LOCAL</span>
              <LanguageToggle />
            </header>
            {children}
          </I18nProvider>
        </Providers>
      </body>
    </html>
  );
}
