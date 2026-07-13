import "./globals.css";
import type { ReactNode } from "react";
import Link from "next/link";
import { Providers } from "@/src/client/providers";

export const metadata = {
  title: "CodeCommit Review UI",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ja">
      <body>
        <Providers>
          <header className="gh-header">
            <Link href="/" className="brand">
              CodeCommit Review
            </Link>
          </header>
          {children}
        </Providers>
      </body>
    </html>
  );
}
