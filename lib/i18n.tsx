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
    resurrected: string;
  };
}

export const STRINGS: Record<Lang, Strings> = {
  en: {
    heroH1: "Raise dead repos with modern Node",
    heroH1Em: "modern Node",
    lede: "Point it at an abandoned JavaScript project. RepoNecromancer diagnoses what killed it, transplants dead dependencies, patches breaking call sites with AST codemods, and runs regression tests against both trees.",
    subLine: "Free. Open source. No account needed.",
    steps: [
      "Paste a GitHub URL or pick a specimen below.",
      "Watch the engine exhume, diagnose, and patch.",
      "Download the resurrected tree and verify it yourself.",
    ],
    notBoxHeading: "This is not:",
    notBox: [
      "Not a magic wand — ambiguous call sites are flagged, not guessed.",
      "Not a rewrite — untouched code keeps its original formatting byte-for-byte.",
      "Not a black box — every number comes from a real run, never faked.",
      "Not finished — it covers the JS ecosystem of 2010–2016 well, not every era.",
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
      resurrected: "Resurrected.",
    },
  },
  vi: {
    heroH1: "Hồi sinh kho mã nguồn với Node hiện đại",
    heroH1Em: "Node hiện đại",
    lede: "Chỉ cần dán một đường link GitHub. RepoNecromancer sẽ chẩn đoán nguyên nhân, thay thế các gói đã chết, vá các điểm gọi hàm bị hỏng bằng codemod AST, rồi chạy kiểm thử hồi quy trên cả hai phiên bản mã nguồn.",
    subLine: "Miễn phí. Mã nguồn mở. Không cần tạo tài khoản.",
    steps: [
      "Dán URL GitHub hoặc chọn một mẫu thử bên dưới.",
      "Theo dõi engine đào xới, chẩn đoán và vá lỗi.",
      "Tải cây mã nguồn đã được hồi sinh về và tự kiểm tra.",
    ],
    notBoxHeading: "Đây không phải:",
    notBox: [
      "Không phải cây đũa thần — các điểm gọi hàm mơ hồ được đánh dấu, không phải tự đoán.",
      "Không phải viết lại — phần mã không thay đổi giữ nguyên định dạng từng byte.",
      "Không phải hộp đen — mọi con số đều từ lần chạy thực, không làm giả.",
      "Chưa hoàn chỉnh — hiện tối ưu cho hệ sinh thái JS giai đoạn 2010–2016, chưa phủ hết mọi thời kỳ.",
    ],
    analyzeBtn: "⚡ Phân tích",
    summaryLabels: { broken: "bị hỏng", fixed: "đã vá", needYou: "cần bạn" },
    evidenceLabels: {
      staticRow: "Phân tích tĩnh",
      genTestsRow: "Kiểm thử tạo tự động",
      ownTestsRow: "Kiểm thử gốc",
      ranLive: "đã chạy trực tiếp",
      notRunHere: "chưa chạy ở đây; hãy chạy trên máy hoặc trong CI",
      ranCISpecimen: "đã chạy trên CI với Node 22 — mẫu thử tổng hợp",
      ranCIRisen: "đã chạy trên GitHub Actions với Node 22",
      ownPass: "đạt",
      ownRed: "vẫn thất bại",
      notRun: "chưa chạy",
    },
    ritualLabels: {
      specimenLives: "Mẫu thử đã sống lại.",
      risenOwnRed: "Đã hồi sinh dưới kiểm thử tạo tự động — kiểm thử gốc vẫn thất bại.",
      githubPatched: "Đã vá — chưa xác minh ở đây. Chạy kiểm thử trên máy của bạn hoặc trong CI.",
      resurrected: "Đã hồi sinh.",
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
