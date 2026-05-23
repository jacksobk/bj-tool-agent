/**
 * Configuration singleton — Layer 3 core. Direct readonly fields, no getters.
 *
 * Holds the agent's governance and loop policy: the autonomous trust-tier
 * ceiling (which tool tiers may run without human approval) and the max steps
 * per run.
 */

class Config {
  // ---- App identity ----
  readonly appRootCategory = 'bj-backend';
  readonly appRoot = 'agent';
  readonly appName = 'bj-backend-agent';
  readonly appVersion = '1.0.0';
  readonly appContactName = 'Brian Jackson';
  readonly appContactEmail = 'brian@example.com';

  readonly basicUrl = '/bj-backend-agent/api';
  readonly appEnvironment = process.env.APP_ENVIRONMENT ?? 'DEV';
  readonly port = Number(process.env.PORT ?? 8230);

  // ---- Logging ----
  readonly logLevel = process.env.LOG_LEVEL ?? 'debug';
  readonly logPathDev = 'logs/';
  readonly logPathProd = '/code/logs/';

  // ---- LLM provider (for the planner) ----
  readonly anthropicApiKey = process.env.ANTHROPIC_API_KEY ?? '';
  readonly openaiApiKey = process.env.OPENAI_API_KEY ?? '';
  readonly anthropicModel = process.env.ANTHROPIC_MODEL ?? 'claude-sonnet-4-20250514';
  readonly openaiModel = process.env.OPENAI_MODEL ?? 'gpt-4o-mini';

  // ---- Agent governance ----
  // Trust tiers T0–T4 classify tools by risk. The agent may invoke any tool at
  // or below this ceiling autonomously; tools ABOVE it pause the run for human
  // approval. Default T2: read-only and low-risk lookups run freely; anything
  // that takes a side-effecting action requires approval.
  //   T0 read-only/no-side-effect (e.g. calculator, lookup)
  //   T1 read external state (e.g. fetch a record)
  //   T2 reversible low-risk write (e.g. draft, tag)
  //   T3 side-effecting action (e.g. create/modify a record)
  //   T4 irreversible/high-impact (e.g. send funds, delete) — never autonomous
  readonly autonomousTierCeiling = Number(process.env.AUTONOMOUS_TIER_CEILING ?? 2);

  // Hard ceiling on plan→act→observe iterations per run.
  readonly maxSteps = Number(process.env.MAX_STEPS ?? 6);
}

export const config = new Config();
