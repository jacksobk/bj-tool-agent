/**
 * Planner — Layer 4 (code).
 *
 * Decides the next step given the goal and the history of observations so far.
 * Returns either a tool call or a final answer, as a strict JSON object. The
 * planner only PROPOSES; the governance layer decides what runs.
 *
 * Live providers (Anthropic/OpenAI) are used when a key is present; otherwise a
 * deterministic mock planner runs so the whole loop — including governance and
 * approval-pausing — works offline with zero setup.
 */

import { config } from '../../core/config';
import { ToolSpec } from '../../models/agent';

export interface PlanDecision {
  kind: 'tool' | 'final';
  thought: string;
  tool?: string;
  args?: Record<string, unknown>;
  answer?: string;
}

export interface ObservationRecord {
  tool: string;
  observation: string;
}

export class Planner {
  static resolveProvider(): 'anthropic' | 'openai' | 'mock' {
    if (config.anthropicApiKey) return 'anthropic';
    if (config.openaiApiKey) return 'openai';
    return 'mock';
  }

  static systemPrompt(tools: ToolSpec[]): string {
    const catalogue = tools
      .map((t) => `- ${t.name} (T${t.tier}): ${t.description} args=${t.argsHint}`)
      .join('\n');
    return [
      'You are a tool-using planning agent. Work toward the goal one step at a time.',
      'On each turn, respond with a single JSON object and nothing else:',
      '{ "kind": "tool", "thought": "...", "tool": "<name>", "args": { ... } }',
      'OR',
      '{ "kind": "final", "thought": "...", "answer": "..." }',
      '',
      'Available tools:',
      catalogue,
      '',
      'Rules:',
      '- Use the observations from previous steps to decide the next action.',
      '- Prefer the lowest-risk tool that makes progress.',
      '- When you have enough information, return kind="final" with the answer.',
      '- JSON only. No prose, no code fences.',
    ].join('\n');
  }

  static async plan(
    goal: string,
    tools: ToolSpec[],
    history: ObservationRecord[],
  ): Promise<PlanDecision> {
    const provider = Planner.resolveProvider();
    const system = Planner.systemPrompt(tools);
    const user = Planner.userPrompt(goal, history);

    if (provider === 'mock') {
      return Planner.mockPlan(goal, history);
    }
    try {
      const raw =
        provider === 'anthropic'
          ? await Planner.callAnthropic(system, user)
          : await Planner.callOpenai(system, user);
      return Planner.parse(raw, goal, history);
    } catch {
      // On any provider failure, fall back to the deterministic planner so a
      // run still makes progress rather than aborting.
      return Planner.mockPlan(goal, history);
    }
  }

  private static userPrompt(goal: string, history: ObservationRecord[]): string {
    const obs = history.length
      ? history.map((h, i) => `${i + 1}. ${h.tool} -> ${h.observation}`).join('\n')
      : '(none yet)';
    return `Goal: ${goal}\n\nObservations so far:\n${obs}\n\nWhat is the next step?`;
  }

  private static parse(
    raw: string,
    goal: string,
    history: ObservationRecord[],
  ): PlanDecision {
    let txt = raw.trim();
    const fence = txt.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fence) txt = fence[1].trim();
    if (!txt.startsWith('{')) {
      const a = txt.indexOf('{');
      const b = txt.lastIndexOf('}');
      if (a !== -1 && b > a) txt = txt.slice(a, b + 1);
    }
    try {
      const obj = JSON.parse(txt) as PlanDecision;
      if (obj.kind === 'tool' && obj.tool) return obj;
      if (obj.kind === 'final') return obj;
    } catch {
      /* fall through */
    }
    return Planner.mockPlan(goal, history);
  }

  /**
   * Deterministic planner: a small rule set that produces a realistic
   * plan→act→observe trajectory for the demo goals. It exercises a T0/T1 tool
   * (allowed), then proposes a higher-tier tool so the governance/approval path
   * is demonstrable offline.
   */
  private static mockPlan(goal: string, history: ObservationRecord[]): PlanDecision {
    const g = goal.toLowerCase();
    const used = new Set(history.map((h) => h.tool));

    // Step 1: if a balance is referenced and not yet fetched, look it up.
    const acctMatch = goal.match(/account\s+(\w+)/i);
    if (/balance|account/.test(g) && acctMatch && !used.has('get_balance')) {
      return {
        kind: 'tool',
        thought: 'The goal references an account balance; look it up first.',
        tool: 'get_balance',
        args: { accountId: acctMatch[1] },
      };
    }

    // Step 2: if a percentage is requested and we have a balance, compute it.
    const pctMatch = goal.match(/(\d+(?:\.\d+)?)\s*%/);
    const balObs = history.find((h) => h.tool === 'get_balance')?.observation ?? '';
    const balNum = balObs.match(/balance:\s*([\d.]+)/)?.[1];
    if (pctMatch && balNum && !used.has('calculator')) {
      return {
        kind: 'tool',
        thought: 'Compute the requested percentage of the balance.',
        tool: 'calculator',
        args: { expression: `${Number(pctMatch[1]) / 100} * ${balNum}` },
      };
    }

    // Step 3: if asked to draft/note, propose draft_note (T2).
    if (/draft|note/.test(g) && !used.has('draft_note')) {
      const calc = history.find((h) => h.tool === 'calculator')?.observation ?? '';
      return {
        kind: 'tool',
        thought: 'Draft a note summarising the result.',
        tool: 'draft_note',
        args: { text: `Computed value -> ${calc}` },
      };
    }

    // Step 4: if asked to create a record or transfer, propose the higher-tier
    // tool so governance decides (this is where approval pausing shows up).
    if (/create (a )?record/.test(g) && !used.has('create_record')) {
      return {
        kind: 'tool',
        thought: 'The goal asks to create a durable record.',
        tool: 'create_record',
        args: { note: 'record requested by goal' },
      };
    }
    if (/transfer|move (money|funds)/.test(g) && !used.has('transfer_funds')) {
      const m = goal.match(/(\d+(?:\.\d+)?)/);
      return {
        kind: 'tool',
        thought: 'The goal asks to move funds — a high-impact action.',
        tool: 'transfer_funds',
        args: { fromId: '1234', toId: '5678', amount: m ? Number(m[1]) : 100 },
      };
    }

    // Otherwise: finalise with whatever we computed/observed.
    const last = history[history.length - 1]?.observation ?? 'no actions were needed';
    return {
      kind: 'final',
      thought: 'Enough information gathered; returning the answer.',
      answer: `Done. Last observation: ${last}`,
    };
  }

  private static async callAnthropic(system: string, user: string): Promise<string> {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': config.anthropicApiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: config.anthropicModel,
        max_tokens: 512,
        system,
        messages: [{ role: 'user', content: user }],
      }),
    });
    if (!res.ok) throw new Error(`anthropic_http_${res.status}`);
    const data = (await res.json()) as { content: { text?: string }[] };
    return (data.content ?? []).map((b) => b.text ?? '').join('').trim();
  }

  private static async callOpenai(system: string, user: string): Promise<string> {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${config.openaiApiKey}`,
      },
      body: JSON.stringify({
        model: config.openaiModel,
        temperature: 0,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
    });
    if (!res.ok) throw new Error(`openai_http_${res.status}`);
    const data = (await res.json()) as { choices: { message: { content: string } }[] };
    return (data.choices?.[0]?.message?.content ?? '').trim();
  }
}
