/**
 * Governance — Layer 4 (code). THE GOVERNANCE CENTERPIECE.
 *
 * A dedicated, documented module that decides whether a proposed tool call may
 * run autonomously, must pause for human approval, or is outright denied. This
 * is the trust-tier enforcement point: the agent's planner can PROPOSE any tool,
 * but it is deterministic policy here — not the model — that decides what
 * actually executes. No agent has the authority to escalate its own privileges.
 *
 * Decision rule:
 *   - tool tier <= autonomous ceiling  -> allow (run without asking)
 *   - tool tier  > autonomous ceiling  -> require approval (pause the run)
 *   - tier T4 (irreversible)           -> NEVER autonomous, regardless of ceiling
 *   - unknown tool                     -> deny
 */

import { TrustTier } from '../../models/agent';
import { findTool } from './tools';

export type GovernanceDecision = 'allow' | 'require_approval' | 'deny';

export interface GovernanceResult {
  decision: GovernanceDecision;
  tier?: TrustTier;
  reason: string;
}

export class Governance {
  static evaluate(toolName: string, autonomousTierCeiling: number): GovernanceResult {
    const tool = findTool(toolName);
    if (!tool) {
      return { decision: 'deny', reason: `unknown_tool:${toolName}` };
    }

    // T4 is irreversible/high-impact and is NEVER allowed to run autonomously,
    // even if the configured ceiling would otherwise permit it. This is a hard
    // floor that a permissive config cannot override.
    if (tool.tier >= TrustTier.T4) {
      return {
        decision: 'require_approval',
        tier: tool.tier,
        reason: `tier_T${tool.tier}_irreversible_requires_approval`,
      };
    }

    if (tool.tier <= autonomousTierCeiling) {
      return {
        decision: 'allow',
        tier: tool.tier,
        reason: `tier_T${tool.tier}_within_ceiling_T${autonomousTierCeiling}`,
      };
    }

    return {
      decision: 'require_approval',
      tier: tool.tier,
      reason: `tier_T${tool.tier}_exceeds_ceiling_T${autonomousTierCeiling}`,
    };
  }
}
