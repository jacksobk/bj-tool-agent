/**
 * Agent models — Layer 2.
 *
 * - RunRequestDto: the validated request body (a natural-language goal).
 * - ToolSpec / TrustTier: how tools declare themselves and their risk tier.
 * - AgentStep / AgentRunResult: the structured trace of a plan→act→observe run.
 */

import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, MaxLength, IsOptional, IsInt, Min, Max } from 'class-validator';

/** Trust tiers T0–T4 — risk classification governing autonomous execution. */
export enum TrustTier {
  T0 = 0, // read-only / no side effect
  T1 = 1, // read external state
  T2 = 2, // reversible low-risk write
  T3 = 3, // side-effecting action
  T4 = 4, // irreversible / high-impact
}

export interface ToolSpec {
  name: string;
  description: string;
  tier: TrustTier;
  /** JSON-ish description of the argument shape, for the planner prompt. */
  argsHint: string;
}

export interface ToolCall {
  tool: string;
  args: Record<string, unknown>;
}

export type StepPhase = 'plan' | 'act' | 'observe' | 'final' | 'approval_required' | 'denied';

export interface AgentStep {
  index: number;
  phase: StepPhase;
  thought?: string;
  toolCall?: ToolCall;
  tier?: TrustTier;
  observation?: string;
  detail?: string;
}

export interface AgentRunResult {
  goal: string;
  finalAnswer: string | null;
  status: 'completed' | 'needs_approval' | 'max_steps' | 'denied';
  steps: AgentStep[];
  pendingApproval?: {
    tool: string;
    args: Record<string, unknown>;
    tier: TrustTier;
    reason: string;
  };
}

export class RunRequestDto {
  @ApiProperty({
    example: 'What is 15% of the balance on account 1234, and draft a note about it?',
    description: 'Natural-language goal for the agent to accomplish',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  goal: string;

  @ApiProperty({
    required: false,
    example: 2,
    description:
      'Optional per-run override of the autonomous trust-tier ceiling (0–4). ' +
      'Tools above this tier pause the run for approval.',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(4)
  autonomousTierCeiling?: number;
}
