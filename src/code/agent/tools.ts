/**
 * Tool registry — Layer 4 (code).
 *
 * The set of tools the agent can call, each tagged with a trust tier (T0–T4)
 * that governs whether it may run autonomously. Tools are deliberately simple
 * and deterministic — the point of this service is the LOOP and the GOVERNANCE,
 * not the tools themselves. Note the spread of tiers: read-only calculator/lookup
 * (T0/T1), a reversible draft (T2), a side-effecting create (T3), and an
 * irreversible transfer (T4) that can never run without approval.
 */

import { ToolSpec, TrustTier, ToolCall } from '../../models/agent';

// A tiny in-memory "system" the tools operate against, so the demo is real.
const accounts: Record<string, { balanceUsd: number }> = {
  '1234': { balanceUsd: 2500 },
  '5678': { balanceUsd: 840.5 },
};
const drafts: string[] = [];
const records: { id: string; note: string }[] = [];

export interface ToolImpl extends ToolSpec {
  run(args: Record<string, unknown>): string;
}

export const TOOLS: ToolImpl[] = [
  {
    name: 'calculator',
    description: 'Evaluate a basic arithmetic expression (e.g. "0.15 * 2500").',
    tier: TrustTier.T0,
    argsHint: '{ "expression": "0.15 * 2500" }',
    run: (args) => {
      const expr = String(args.expression ?? '');
      // Deterministic, safe arithmetic only: digits, operators, parens, dot, space.
      if (!/^[\d+\-*/(). ]+$/.test(expr)) return 'error: unsupported expression';
      try {
        // eslint-disable-next-line no-new-func
        const value = Function(`"use strict"; return (${expr});`)();
        return `result: ${value}`;
      } catch {
        return 'error: could not evaluate';
      }
    },
  },
  {
    name: 'get_balance',
    description: 'Look up the balance for an account by id.',
    tier: TrustTier.T1,
    argsHint: '{ "accountId": "1234" }',
    run: (args) => {
      const id = String(args.accountId ?? '');
      const acct = accounts[id];
      return acct ? `balance: ${acct.balanceUsd}` : `error: account ${id} not found`;
    },
  },
  {
    name: 'draft_note',
    description: 'Save a reversible draft note (no external effect).',
    tier: TrustTier.T2,
    argsHint: '{ "text": "..." }',
    run: (args) => {
      const text = String(args.text ?? '');
      drafts.push(text);
      return `draft saved (#${drafts.length})`;
    },
  },
  {
    name: 'create_record',
    description: 'Create a durable record in the system (a side effect).',
    tier: TrustTier.T3,
    argsHint: '{ "note": "..." }',
    run: (args) => {
      const note = String(args.note ?? '');
      const id = `rec_${records.length + 1}`;
      records.push({ id, note });
      return `record created: ${id}`;
    },
  },
  {
    name: 'transfer_funds',
    description: 'Move money between accounts. Irreversible, high-impact.',
    tier: TrustTier.T4,
    argsHint: '{ "fromId": "1234", "toId": "5678", "amount": 100 }',
    run: (args) => {
      const fromId = String(args.fromId ?? '');
      const toId = String(args.toId ?? '');
      const amount = Number(args.amount ?? 0);
      const from = accounts[fromId];
      const to = accounts[toId];
      if (!from || !to) return 'error: account not found';
      if (from.balanceUsd < amount) return 'error: insufficient funds';
      from.balanceUsd -= amount;
      to.balanceUsd += amount;
      return `transferred ${amount} from ${fromId} to ${toId}`;
    },
  },
];

export function findTool(name: string): ToolImpl | undefined {
  return TOOLS.find((t) => t.name === name);
}

export function toolCatalogue(): ToolSpec[] {
  return TOOLS.map(({ name, description, tier, argsHint }) => ({
    name,
    description,
    tier,
    argsHint,
  }));
}

export type { ToolCall };
