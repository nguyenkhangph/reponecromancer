"use client";

import { createContext, useContext, useState, useEffect, useCallback } from "react";
import type { ReactNode } from "react";

export type Lang = "en" | "vi";

export interface Strings {
  heroH1: string;
  heroH1Em: string;
  lede: string;
  subLine: string;
  steps: [string, string, string];
  notBoxHeading: string;
  notBox: [string, string, string, string];
  analyzeBtn: string;
  summaryLabels: { broken: string; fixed: string; needYou: string };
  evidenceLabels: {
    staticRow: string;
    genTestsRow: string;
    ownTestsRow: string;
    ranLive: string;
    notRunHere: string;
    ranCISpecimen: string;
    ranCIRisen: string;
    ownPass: string;
    ownRed: string;
    notRun: string;
  };
  ritualLabels: {
    specimenLives: string;
    risenOwnRed: string;
    githubPatched: string;
  };
}

export const STRINGS: Record<Lang, Strings> = {
  en: {
    heroH1: "Old repo won't run on modern Node?",
    heroH1Em: "modern Node",
    lede: "Paste the link — in a minute you'll see what broke and what we can fix, and we'll say plainly what we haven't verified.",
    subLine: "Read-only: we don't run your code on our servers or push anything to GitHub. Review every change before you download.",
    steps: [
      "Paste a repo link",
      "See three numbers: what broke · what we fixed · what's left for you, plus how well it's proven",
      "Download the patch, or hand it to your coding agent",
    ],
    notBoxHeading: "This is not:",
    notBox: [
      "Doesn't run your code on our servers",
      "Never pushes to GitHub",
      "Won't promise 'green' — only what we patched and what's proven",
      "JavaScript / Node.js only for now",
    ],
    analyzeBtn: "⚡ Analyze",
    summaryLabels: { broken: "broken", fixed: "fixed", needYou: "need you" },
    evidenceLabels: {
      staticRow: "Static analysis",
      genTestsRow: "Generated tests",
      ownTestsRow: "Own tests",
      ranLive: "ran live",
      notRunHere: "not run here; run them on your machine or in CI",
      ranCISpecimen: "ran in CI on Node 22 — synthetic specimen",
      ranCIRisen: "ran in GitHub Actions on Node 22",
      ownPass: "pass",
      ownRed: "still red",
      notRun: "not run",
    },
    ritualLabels: {
      specimenLives: "The specimen lives.",
      risenOwnRed: "Risen under generated tests — its own tests are still red.",
      githubPatched: "Patched — not verified here. Run the tests on your machine or in CI.",
    },
  },
  vi: {
    heroH1: "Repo cũ không chạy nổi trên Node mới?",
    heroH1Em: "Node mới",
    lede: "Dán link — một phút là biết hỏng chỗ nào và sửa được gì. Chỗ nào chưa kiểm chứng, chúng tôi nói thẳng.",
    subLine: "Chỉ đọc: không chạy code của bạn trên máy chủ, không tự đẩy gì lên GitHub. Xem từng thay đổi trước khi tải.",
    steps: [
      "Dán link repo",
      "Xem 3 con số: hỏng gì · đã sửa gì · còn lại cho bạn, kèm mức độ đã chứng minh",
      "Tải bản vá, hoặc đưa cho trợ lý code của bạn",
    ],
    notBoxHeading: "Đây không phải là:",
    notBox: [
      "Không chạy code của bạn trên máy chủ",
      "Không bao giờ tự push lên GitHub",
      "Không hứa \"xanh\" — chỉ nói đã vá gì và chứng minh được gì",
      "Hiện chỉ hỗ trợ JavaScript / Node.js",
    ],
    analyzeBtn: "⚡ Phân tích",
    summaryLabels: { broken: "hỏng", fixed: "đã sửa", needYou: "cần bạn" },
    evidenceLabels: {
      staticRow: "Phân tích tĩnh",
      genTestsRow: "Kiểm thử tạo tự động",
      ownTestsRow: "Kiểm thử gốc",
      ranLive: "đã chạy trực tiếp",
      notRunHere: "chưa chạy ở đây; hãy chạy trên máy hoặc trong CI",
      ranCISpecimen: "đã chạy trên CI với Node 22 — mẫu thử tổng hợp",
      ranCIRisen: "đã chạy trên GitHub Actions với Node 22",
      ownPass: "đạt",
      ownRed: "vẫn đỏ",
      notRun: "chưa chạy",
    },
    ritualLabels: {
      specimenLives: "Mẫu thử đã sống lại.",
      risenOwnRed: "Chỉ sống lại dưới bộ test tự sinh — test gốc của repo vẫn đỏ.",
      githubPatched: "Đã vá — chưa xác minh ở đây. Chạy kiểm thử trên máy của bạn hoặc trong CI.",
    },
  },
};

export const LangContext = createContext<Lang>("en");

/** Setter exposed separately so reading `lang` does not re-render on every
 *  toggle — only components that import `useLangSetter` pay the render cost. */
// eslint-disable-next-line @typescript-eslint/no-empty-function
export const LangSetterContext = createContext<(l: Lang) => void>(() => {});

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");

  // Read stored preference after hydration to avoid server/client mismatch.
  useEffect(() => {
    try {
      const stored = localStorage.getItem("lang");
      if (stored === "vi" || stored === "en") setLangState(stored);
    } catch {
      /* SSR or private browsing mode */
    }
  }, []);

  // Sync document lang attribute whenever the language changes.
  useEffect(() => {
    try {
      document.documentElement.lang = lang;
    } catch {
      /* SSR */
    }
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem("lang", l);
    } catch {
      /* private browsing mode */
    }
  }, []);

  return (
    <LangSetterContext value={setLang}>
      <LangContext value={lang}>{children}</LangContext>
    </LangSetterContext>
  );
}

export function useStrings(): Strings {
  return STRINGS[useContext(LangContext)];
}

export function useLangSetter(): (l: Lang) => void {
  return useContext(LangSetterContext);
}
