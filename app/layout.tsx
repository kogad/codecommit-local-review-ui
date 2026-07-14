import "./globals.css";
import type { ReactNode } from "react";
import Link from "next/link";
import { Providers } from "@/src/client/providers";
import { I18nProvider } from "@/src/client/i18n/I18nProvider";
import { LanguageToggle } from "@/src/client/LanguageToggle";

export const metadata = {
  title: "CodeCommit Review UI",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ja">
      <body>
        <Providers>
          <I18nProvider>
            <header className="gh-header">
              <Link href="/" className="brand">
                CodeCommit Review
              </Link>
              <LanguageToggle />
            </header>
            {children}
          </I18nProvider>
        </Providers>
      </body>
    </html>
  );
}
