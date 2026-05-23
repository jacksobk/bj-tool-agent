/**
 * Tests for the governance layer — trust-tier enforcement. These assert the
 * guarantees the README claims: tier-ceiling gating, the T4 hard floor that no
 * config can override, and denial of unknown tools.
 */

import { Governance } from '../src/code/agent/governance';

describe('Governance', () => {
  it('allows a tool at or below the autonomous ceiling', () => {
    // calculator is T0, get_balance is T1; ceiling T2 allows both.
    expect(Governance.evaluate('calculator', 2).decision).toBe('allow');
    expect(Governance.evaluate('get_balance', 2).decision).toBe('allow');
    expect(Governance.evaluate('draft_note', 2).decision).toBe('allow'); // T2 == ceiling
  });

  it('requires approval for a tool above the ceiling', () => {
    // create_record is T3; ceiling T2 -> approval.
    const r = Governance.evaluate('create_record', 2);
    expect(r.decision).toBe('require_approval');
    expect(r.reason).toMatch(/exceeds_ceiling/);
  });

  it('lets a raised ceiling permit a higher-tier tool', () => {
    // create_record is T3; ceiling T3 -> allowed.
    expect(Governance.evaluate('create_record', 3).decision).toBe('allow');
  });

  it('NEVER allows a T4 tool autonomously, even at the maximum ceiling', () => {
    // transfer_funds is T4; even ceiling 4 must require approval (hard floor).
    const r = Governance.evaluate('transfer_funds', 4);
    expect(r.decision).toBe('require_approval');
    expect(r.reason).toMatch(/irreversible/);
  });

  it('denies an unknown tool', () => {
    const r = Governance.evaluate('rm_rf_slash', 4);
    expect(r.decision).toBe('deny');
    expect(r.reason).toMatch(/unknown_tool/);
  });
});
