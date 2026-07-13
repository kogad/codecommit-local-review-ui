import "./globals.css";
import type { ReactNode } from "react";
import { Providers } from "@/src/client/providers";

export const metadata = {
  title: "CodeCommit Review UI",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ja">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
