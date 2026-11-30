/**
 * Pure mapping from HTTP status codes to one-sentence user guidance.
 * No I/O, no side effects.
 */
export function nextStepFor(status: number): string {
  switch (status) {
    case 400:
      return "Check the format: paste owner/name or a full github.com URL.";
    case 404:
      return "Not found or private — check the spelling, or make the repo public.";
    case 422:
      return "No package.json at the root — we only raise JavaScript / Node.js projects for now.";
    case 429:
      return "GitHub rate limit — open a verified specimen or run the CLI.";
    case 413:
      return "Too large for the web lab — use the CLI instead.";
    default:
      return "Something went wrong — try again, or open a verified specimen.";
  }
}
