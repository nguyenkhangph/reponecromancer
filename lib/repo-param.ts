import { parseRepoInput } from "@/engine/github";

/**
 * Normalise a raw ?repo= query-string value.
 * Returns "owner/name" (branch-free, no trailing .git) or null for anything
 * that doesn't look like a valid GitHub repository reference.
 */
export function normaliseRepoParam(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const ref = parseRepoInput(value);
  if (!ref) return null;
  return `${ref.owner}/${ref.repo}`;
}
