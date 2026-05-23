/**
 * Tests for the agent loop (RequestAgent) using the keyless mock planner — no
 * network. Asserts: a multi-step autonomous run completes with the right
 * answer; a tool above the ceiling pauses for approval; a per-run ceiling
 * override changes the outcome; and empty goals are rejected.
 */

import { RequestAgent, RequestData } from '../src/code/agent/request-agent';
import type { RequestLogHandler } from '../src/core/logging';

// Minimal no-op log handler so the business logic can run in isolation.
const noopLog: RequestLogHandler = {
  baseFileName: '',
  info: () => undefined,
  debug: () => undefined,
  error: () => undefined,
  close: () => undefined,
};

const reqData: RequestData = {
  url: '', host: '', port: 0, service: 'test', method: 'post',
  apiName: 'requestRunV1', hash: 'test-hash', body: {},
};

function agent(): RequestAgent {
  return new RequestAgent(noopLog, reqData);
}

describe('RequestAgent loop', () => {
  it('completes a multi-step autonomous run (lookup -> calculate -> final)', async () => {
    const res = await agent().run('What is 15% of the balance on account 1234?');
    expect(res.code).toBe('agent_completed');
    const r = res.data as any;
    expect(r.status).toBe('completed');
    // 15% of 2500 = 375 should appear in the trace/answer.
    expect(JSON.stringify(r)).toMatch(/375/);
    const toolsUsed = r.steps
      .filter((s: any) => s.phase === 'act')
      .map((s: any) => s.toolCall.tool);
    expect(toolsUsed).toContain('get_balance');
    expect(toolsUsed).toContain('calculator');
  });

  it('pauses for approval when a tool exceeds the default ceiling', async () => {
    const res = await agent().run('Create a record for account 1234');
    expect(res.code).toBe('agent_needs_approval');
    const r = res.data as any;
    expect(r.status).toBe('needs_approval');
    expect(r.pendingApproval.tool).toBe('create_record');
    expect(r.pendingApproval.tier).toBe(3);
  });

  it('runs a higher-tier tool when the ceiling is raised per-run', async () => {
    const res = await agent().run('Create a record for account 1234', 3);
    expect(res.code).toBe('agent_completed');
    expect((res.data as any).status).toBe('completed');
  });

  it('still pauses on a T4 tool even with the ceiling at maximum', async () => {
    const res = await agent().run('Transfer 100 from account 1234', 4);
    expect(res.code).toBe('agent_needs_approval');
    expect((res.data as any).pendingApproval.reason).toMatch(/irreversible/);
  });

  it('rejects an empty goal', async () => {
    const res = await agent().run('');
    expect(res.code).toBe('error_empty_goal');
  });
});
