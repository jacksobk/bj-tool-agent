/**
 * Agent module — Layer 6 (api). Registers the agent controller.
 */

import { Module } from '@nestjs/common';
import { AgentController } from '../../../services/agent/agent.controller';

@Module({
  controllers: [AgentController],
})
export class AgentModule {}
