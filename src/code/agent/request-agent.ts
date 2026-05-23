/**
 * RequestAgent — Layer 4 (code). The Request{Domain} orchestrator.
 *
 * Runs the plan→act→observe loop:
 *   1. PLAN    — planner proposes a tool call or a final answer
 *   2. GOVERN  — governance evaluates the proposed tool against the trust-tier
 *                ceiling: allow / require_approval / deny
 *   3. ACT     — if allowed, execute the tool
 *   4. OBSERVE — record the result and feed it back into the next plan
 * The loop ends on a final answer, an approval-required pause, a denial, or the
 * step limit. Every step is captured in a structured trace.
 */

import { RequestResponse } from '../../core/request-response';
import { ApiResponse } from '../../models/response';
import type { RequestLogHandler } from '../../core/logging';
import { config } from '../../core/config';
import {
  AgentStep,
  AgentRunResult,
  TrustTier,
} from '../../models/agent';
import { Planner, ObservationRecord } from './planner';
import { Governance } from './governance';
import { findTool, toolCatalogue } from './tools';

export interface RequestData {
  url: string;
  host: string;
  port: number;
  service: string;
  method: string;
  apiName: string;
  hash: string;
  body: unknown;
}

export class RequestAgent {
  private readonly logHandler: RequestLogHandler;
  private readonly requestData: RequestData;
  private readonly requestHash: string;

  constructor(logHandler: RequestLogHandler, requestData: RequestData) {
    this.logHandler = logHandler;
    this.requestData = requestData;
    this.requestHash = requestData.hash;
  }

  async run(goal: string, tierCeilingOverride?: number): Promise<ApiResponse> {
    this.logHandler.info(`# FUNCTION -> RUN  HASH -> ${this.requestHash}`);
    try {
      if (!goal || !goal.trim()) {
        return RequestResponse.getResponse('error_empty_goal');
      }

      const ceiling =
        typeof tierCeilingOverride === 'number'
          ? tierCeilingOverride
          : config.autonomousTierCeiling;

      const tools = toolCatalogue();
      const steps: AgentStep[] = [];
      const history: ObservationRecord[] = [];
      let stepIndex = 0;

      while (stepIndex < config.maxSteps) {
        // --- 1. PLAN ---
        const decision = await Planner.plan(goal, tools, history);
        steps.push({
          index: stepIndex,
          phase: 'plan',
          thought: decision.thought,
          toolCall: decision.kind === 'tool'
            ? { tool: decision.tool!, args: decision.args ?? {} }
            : undefined,
        });
        this.logHandler.debug(`PLAN[${stepIndex}] -> ${JSON.stringify(decision)}`);

        // --- final answer ends the run ---
        if (decision.kind === 'final') {
          steps.push({ index: stepIndex, phase: 'final', detail: decision.answer });
          const result: AgentRunResult = {
            goal,
            finalAnswer: decision.answer ?? '',
            status: 'completed',
            steps,
          };
          this.logHandler.info(`# AGENT COMPLETED in ${stepIndex + 1} planning steps`);
          return RequestResponse.getResponse<AgentRunResult>('agent_completed', result);
        }

        const toolName = decision.tool!;
        const args = decision.args ?? {};

        // --- 2. GOVERN ---
        const gov = Governance.evaluate(toolName, ceiling);
        this.logHandler.info(`GOVERN[${stepIndex}] ${toolName} -> ${gov.decision} (${gov.reason})`);

        if (gov.decision === 'deny') {
          steps.push({
            index: stepIndex, phase: 'denied', toolCall: { tool: toolName, args },
            tier: gov.tier, detail: gov.reason,
          });
          const result: AgentRunResult = {
            goal, finalAnswer: null, status: 'denied', steps,
          };
          return RequestResponse.getResponse<AgentRunResult>('error_tool_denied', result);
        }

        if (gov.decision === 'require_approval') {
          steps.push({
            index: stepIndex, phase: 'approval_required',
            toolCall: { tool: toolName, args }, tier: gov.tier, detail: gov.reason,
          });
          const result: AgentRunResult = {
            goal,
            finalAnswer: null,
            status: 'needs_approval',
            steps,
            pendingApproval: {
              tool: toolName,
              args,
              tier: gov.tier ?? TrustTier.T4,
              reason: gov.reason,
            },
          };
          this.logHandler.info(`# AGENT PAUSED for approval on ${toolName} (T${gov.tier})`);
          return RequestResponse.getResponse<AgentRunResult>('agent_needs_approval', result);
        }

        // --- 3. ACT (allowed) ---
        const tool = findTool(toolName)!;
        steps.push({
          index: stepIndex, phase: 'act',
          toolCall: { tool: toolName, args }, tier: gov.tier,
        });
        const observation = tool.run(args);

        // --- 4. OBSERVE ---
        steps.push({ index: stepIndex, phase: 'observe', observation });
        history.push({ tool: toolName, observation });
        this.logHandler.debug(`OBSERVE[${stepIndex}] ${toolName} -> ${observation}`);

        stepIndex += 1;
      }

      // Step limit reached without a final answer.
      const result: AgentRunResult = {
        goal, finalAnswer: null, status: 'max_steps', steps,
      };
      this.logHandler.info('# AGENT hit step limit');
      return RequestResponse.getResponse<AgentRunResult>('agent_max_steps', result);
    } catch (error) {
      return RequestResponse.raiseApiException(this.logHandler, 'exception_handle', {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
}
