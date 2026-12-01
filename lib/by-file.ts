import type { CodeFinding } from "@/engine/types";

export interface FileBreakdown {
  file: string;
  fixed: number;
  total: number;
}

/**
 * Groups CodeFindings by file and returns rows sorted by total count descending.
 * Ties preserve first-seen insertion order.
 */
export function byFile(code: CodeFinding[]): FileBreakdown[] {
  const map = new Map<string, FileBreakdown>();
  for (const c of code) {
    const existing = map.get(c.file);
    if (existing) {
      existing.total += 1;
      if (c.fixed) existing.fixed += 1;
    } else {
      map.set(c.file, { file: c.file, fixed: c.fixed ? 1 : 0, total: 1 });
    }
  }
  // Stable sort: sort by total desc; equal totals keep insertion (first-seen) order.
  return [...map.values()].sort((a, b) => b.total - a.total);
}
