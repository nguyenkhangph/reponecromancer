/**
 * Pure logic for extracting the "cause of death" code excerpt shown in the
 * Diagnose tab. No I/O, no side effects. Browser-safe.
 */
import type { CodeFinding, NecropsyReport } from "@/engine/types";

export interface SnippetLine {
  n: number;
  text: string;
}

export interface CauseOfDeath {
  /** e.g. "bin/crypt.js" */
  file: string;
  /** 1-based line number of the finding */
  line: number;
  /**
   * Up to 3 lines: the finding's line plus one context line before and after
   * when the surrounding source is available. Each entry carries its 1-based
   * line number and the raw text from the file (or the snippet for the finding
   * line when no surrounding source is available).
   */
  snippetLines: SnippetLine[];
  /**
   * Character offsets of the offending expression within the finding line's
   * text, relative to the start of that text string. Null when the snippet
   * text cannot be located inside the line text.
   */
  highlight: { start: number; end: number } | null;
  /** Short note derived from the finding's message, e.g. "removed in Node 12" */
  note: string;
}

/** Severities that qualify as a "cause of death". */
const FATAL_OR_CRITICAL: ReadonlySet<CodeFinding["severity"]> = new Set(["fatal", "critical"]);

/**
 * Returns the first fatal/critical non-callback finding from report.code,
 * enriched with snippet context drawn from the file source (when available in
 * the file map). Returns null when there are no qualifying findings.
 */
export function causeOfDeath(
  report: Pick<NecropsyReport, "code"> & { vitals?: Pick<NecropsyReport["vitals"], "causeOfDeath"> },
  files?: Record<string, string>,
): CauseOfDeath | null {
  // When the report names its cause of death, show exactly that code finding
  // (the engine writes it as "<message> (<file>:<line>)"). If the named cause is
  // a dependency or config finding rather than a line of code, show no excerpt.
  const named = report.vitals?.causeOfDeath;
  const finding = named
    ? report.code.find((c) => `${c.message} (${c.file}:${c.line})` === named)
    : report.code.find(
        (c) => FATAL_OR_CRITICAL.has(c.severity) && c.rule !== "callback-to-promise",
      );
  if (!finding) return null;

  const { file, line, snippet, message } = finding;

  // Build up to 3 snippet lines. When the full source is available, grab
  // the finding line and one line each of context before and after. Fall back
  // to the snippet string alone when the source is not in the file map.
  let snippetLines: SnippetLine[];
  const src = files?.[file];

  if (src) {
    const allLines = src.split("\n");
    // line is 1-based; convert to 0-based index
    const idx = line - 1;
    const from = Math.max(0, idx - 1);
    const to = Math.min(allLines.length - 1, idx + 1);
    snippetLines = [];
    for (let i = from; i <= to; i++) {
      snippetLines.push({ n: i + 1, text: allLines[i] });
    }
  } else {
    snippetLines = [{ n: line, text: snippet }];
  }

  // Find the offending snippet within the finding line's text.
  const findingLineText = snippetLines.find((l) => l.n === line)?.text ?? null;
  let highlight: { start: number; end: number } | null = null;
  if (findingLineText !== null) {
    const idx = findingLineText.indexOf(snippet);
    if (idx !== -1) {
      highlight = { start: idx, end: idx + snippet.length };
    }
  }

  return {
    file,
    line,
    snippetLines,
    highlight,
    note: extractNote(message),
  };
}

/**
 * Trims the message to a concise annotation: drops leading API name, keeps
 * the parenthetical or trailing clause. E.g.:
 *   "util.puts/print/debug/error (removed in Node 12)" → "removed in Node 12"
 *   "app.configure() removed in Express 4"             → "removed in Express 4"
 *   "Bundled Connect middleware removed in Express 4"  → "removed in Express 4"
 */
function extractNote(message: string): string {
  // Prefer a trailing parenthetical, but only when it explains the death
  // ("removed in Node 12"), not when it is code ("require('events')").
  const paren = /\(([^()]+)\)\s*$/.exec(message);
  if (paren && /\b(removed|deprecated|dropped|gone|since|Node|Express|jQuery)\b/i.test(paren[1])) return paren[1];

  // "old → new" messages: say what to use instead.
  const arrow = /→\s*(.+)$/.exec(message);
  if (arrow) return `use ${arrow[1].trim()}`;

  // Otherwise look for "removed/deprecated/dropped ... in ..." anywhere.
  const clause = /\b(removed|deprecated|dropped)\b.{0,80}$/i.exec(message);
  if (clause) return clause[0].trim();

  // Fall back to the full message, capped at 60 characters.
  return message.length > 60 ? message.slice(0, 57) + "…" : message;
}
