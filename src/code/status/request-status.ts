/**
 * RequestStatus — Layer 4 (code). Health + governance policy + registered tools.
 */

import { RequestResponse } from '../../core/request-response';
import { ApiResponse } from '../../models/response';
import { config } from '../../core/config';
import type { RequestLogHandler } from '../../core/logging';
import type { RequestData } from '../agent/request-agent';
import { toolCatalogue } from '../agent/tools';
import { Planner } from '../agent/planner';

export class RequestStatus {
  private readonly logHandler: RequestLogHandler;
  private readonly requestData: RequestData;

  constructor(logHandler: RequestLogHandler, requestData: RequestData) {
    this.logHandler = logHandler;
    this.requestData = requestData;
  }

  getStatus(): ApiResponse {
    this.logHandler.info(`# STATUS CHECK -> ${this.requestData.hash}`);
    try {
      return RequestResponse.getResponse('service_status', {
        service: config.appName,
        version: config.appVersion,
        environment: config.appEnvironment,
        planner: Planner.resolveProvider(),
        governance: {
          autonomousTierCeiling: config.autonomousTierCeiling,
          maxSteps: config.maxSteps,
          note: 'Tools above the ceiling pause for approval; T4 never runs autonomously.',
        },
        tools: toolCatalogue().map((t) => ({ name: t.name, tier: t.tier })),
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      return RequestResponse.raiseApiException(this.logHandler, 'exception_handle', {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
}
