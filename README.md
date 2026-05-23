# bj-tool-agent

[![CI](https://github.com/jacksobk/bj-tool-agent/actions/workflows/ci.yml/badge.svg)](https://github.com/jacksobk/bj-tool-agent/actions/workflows/ci.yml)

A TypeScript / **NestJS** tool-using agent that runs a **plan → act → observe**
loop with **trust-tier governance** — the planner proposes tool calls, and
deterministic policy (not the model) decides what runs autonomously versus what
pauses for human approval.

> Built on a reusable layered-microservice template; the service identifies
> internally as `bj-backend-agent` (visible in the URL prefix and service name),
> which is the naming convention of the template it's built on.

## The idea

An agent is only as safe as the boundary around its tools. This service is built
from scratch — no agent framework — to make that boundary explicit: every tool
declares a **trust tier (T0–T4)**, and a governance layer gates execution. The
planner can *propose* anything; it cannot *escalate its own privileges*.

| Tier | Risk | Example tool |
|------|------|--------------|
| T0 | read-only, no side effect | `calculator` |
| T1 | read external state | `get_balance` |
| T2 | reversible low-risk write | `draft_note` |
| T3 | side-effecting action | `create_record` |
| T4 | irreversible / high-impact | `transfer_funds` |

A configurable **autonomous ceiling** (default T2) decides the line: tools at or
below it run automatically; tools above it pause the run and return what they
*would* do for a human to approve. **T4 is a hard floor — it never runs
autonomously, even if the ceiling is set to maximum.** No configuration can
override that.

## The loop

```
goal
  │
  ▼  PLAN     planner proposes: a tool call, or a final answer
  ▼  GOVERN   policy decides: allow │ require_approval │ deny
  ▼  ACT      if allowed, run the tool
  ▼  OBSERVE  record the result, feed it back into the next PLAN
  └─ repeat until: final answer │ approval needed │ denied │ step limit
```

Every step is captured in a structured trace, so a run is fully auditable: what
the planner thought, which tool it proposed, what governance decided, and what
the tool returned.

## Run it (zero setup)

No API key required — a deterministic mock planner drives the loop offline so
governance, multi-step execution, and approval-pausing all work without a key.

```bash
npm install
npm run start:dev
```

- Base URL: `http://localhost:8230/bj-backend-agent/api`
- Swagger UI: `http://localhost:8230/bj-backend-agent/api/docs`

With a key set (`ANTHROPIC_API_KEY` or `OPENAI_API_KEY`), the planner uses a real
model; the status endpoint reports which provider resolved.

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/v1/status` | Health, governance policy, and registered tools |
| POST | `/v1/run` | Run the agent loop against a goal |

### Try it

```bash
BASE=http://localhost:8230/bj-backend-agent/api

# Autonomous multi-step run: looks up a balance (T1), computes 15% (T0), answers
curl -X POST $BASE/v1/run -H "Content-Type: application/json" \
  -d '{"goal":"What is 15% of the balance on account 1234?"}'

# Proposes create_record (T3) — above the default T2 ceiling — so it PAUSES
curl -X POST $BASE/v1/run -H "Content-Type: application/json" \
  -d '{"goal":"Create a record for account 1234"}'

# Raise the ceiling per-run so the T3 tool runs autonomously
curl -X POST $BASE/v1/run -H "Content-Type: application/json" \
  -d '{"goal":"Create a record for account 1234","autonomousTierCeiling":3}'

# A T4 transfer pauses even at the maximum ceiling — the hard floor
curl -X POST $BASE/v1/run -H "Content-Type: application/json" \
  -d '{"goal":"Transfer 100 from account 1234","autonomousTierCeiling":4}'
```

## Why no framework?

This is a deliberate "custom toolchain" rather than LangChain/CrewAI/etc. The
governance boundary, the trust tiers, and the audit trace are the point — and
keeping the loop explicit makes them legible and testable. The tradeoff: less
out-of-the-box machinery, in exchange for full control over what the agent is
allowed to do and a clear, reviewable execution path. For regulated or
high-stakes domains, that control is usually worth more than the convenience.

## Architecture

Layered service (dependencies flow one direction):

```
Constants → Models → Core → Code → Services → API → Main
```

The interesting parts live in the code layer: `tools` (the trust-tiered tool
registry), `governance` (the tier-enforcement gate), `planner` (LLM or mock
next-step decision), and `request-agent` (the plan→act→observe orchestrator).

## Tech stack

NestJS 10 · TypeScript 5 · class-validator · @nestjs/swagger · native fetch
(no LLM SDK, no agent framework) · Anthropic / OpenAI / deterministic-mock planner ·
tested · CI.
