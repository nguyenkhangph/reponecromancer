/**
 * lib/sabotage.ts — browser-safe sabotage helpers.
 *
 * Runs the codemod engine with one rule deliberately disabled ("sabotaged")
 * and reports whether the fixture checks went red. Shared by scripts/mutants.ts
 * and the live /judge panel; must not import any node:* built-in.
 */
import { applyCodemods, RULES } from "@/engine/codemods";
import { FIXTURES, fixtureProblems } from "@/engine/fixtures";

export interface SabotageResult {
  id: string;
  healthyProblems: string[];
  mutantProblems: string[];
  /** fixtureProblems with outputOnly=true; always [] for flag-only rules */
  outputOnlyProblems: string[];
  /** healthyProblems is empty AND mutantProblems is non-empty */
  caught: boolean;
  flagOnly: boolean;
  healthyCode: string;
  mutantCode: string;
}

export interface SabotageAllResult {
  /** Object.keys(RULES).length — never hard-code this in UI */
  total: number;
  caught: number;
  survivors: string[];
}

/** Zero result returned when no fixture exists for the given id. */
function zeroResult(id: string): SabotageResult {
  return {
    id,
    healthyProblems: [],
    mutantProblems: [],
    outputOnlyProblems: [],
    caught: false,
    flagOnly: false,
    healthyCode: "",
    mutantCode: "",
  };
}

/**
 * Run the fixture for one rule id under two conditions — healthy and sabotaged —
 * and return the full comparison.
 */
export function sabotageRule(id: string): SabotageResult {
  const f = FIXTURES[id];
  if (!f) return zeroResult(id);

  const healthy = applyCodemods(f.path, f.input, {});
  const mutant  = applyCodemods(f.path, f.input, {}, { sabotage: id });

  const healthyProblems    = fixtureProblems(id, f, healthy);
  const mutantProblems     = fixtureProblems(id, f, mutant);
  const outputOnlyProblems = f.flagOnly ? [] : fixtureProblems(id, f, mutant, true);

  return {
    id,
    healthyProblems,
    mutantProblems,
    outputOnlyProblems,
    caught:   healthyProblems.length === 0 && mutantProblems.length > 0,
    flagOnly: f.flagOnly ?? false,
    healthyCode: healthy.code,
    mutantCode:  mutant.code,
  };
}

/**
 * Run sabotageRule for every rule in RULES and summarise.
 */
export function sabotageAll(): SabotageAllResult {
  const ids = Object.keys(RULES);
  let caught = 0;
  const survivors: string[] = [];

  for (const id of ids) {
    const r = sabotageRule(id);
    if (r.caught) {
      caught++;
    } else {
      survivors.push(id);
    }
  }

  return { total: ids.length, caught, survivors };
}
