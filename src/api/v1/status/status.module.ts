/**
 * Status module — Layer 6 (api).
 */

import { Module } from '@nestjs/common';
import { StatusController } from '../../../services/status/status.controller';

@Module({
  controllers: [StatusController],
})
export class StatusModule {}
