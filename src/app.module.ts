/**
 * Root application module — Layer 7.
 */

import { Module } from '@nestjs/common';
import { StatusModule } from './api/v1/status/status.module';
import { AgentModule } from './api/v1/agent/agent.module';

@Module({
  imports: [StatusModule, AgentModule],
})
export class AppModule {}
