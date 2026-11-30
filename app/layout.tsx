import type { Metadata } from "next";
import "./globals.css";
import { LangProvider } from "../lib/i18n";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.reponecromancer.fun"),
  title: "RepoNecromancer — raise dead repos",
  description:
    "Exhume abandoned JavaScript projects, diagnose what killed them, transplant dead dependencies, patch breaking changes with AST codemods and check the result with generated regression tests run on both trees.",
  openGraph: {
    title: "RepoNecromancer — raise dead repos",
    description: "Dead dependencies in, green tests out. Built with Kiro for Kiroween 2026.",
    siteName: "RepoNecromancer",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <LangProvider>{children}</LangProvider>
      </body>
    </html>
  );
}
