/**
 * Maps a NecropsyReport's dep findings to animation nodes for ReanimationGraph.
 * A node is "healed" when the action resolved the problem:
 *   - status dead|deprecated → action.type remove|replace  → healed
 *   - status healthy                                        → healed (never broken)
 *   - anything else (fossil/outdated with remove|replace)  → healed only if remove|replace
 *   - fixed: false (unfixed dead dep)                      → NOT healed
 */

import type { NecropsyReport } from "@/engine/types.js";

export interface ReanimationNode {
  name: string;
  status: string;
  healed: boolean;
}

export function reanimationNodes(report: NecropsyReport): ReanimationNode[] {
  return report.deps.map((dep) => {
    const resolved = dep.action.type === "remove" || dep.action.type === "replace";
    const broken = dep.status === "dead" || dep.status === "deprecated";
    const healed =
      dep.status === "healthy" ||
      (broken && resolved) ||
      (!broken && resolved);
    return {
      name: dep.name,
      status: dep.status,
      healed,
    };
  });
}
