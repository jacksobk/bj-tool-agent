/**
 * Agent controller — Layer 5 (services). The web edge for the agent run.
 */

import { Body, Controller, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiResponse as SwaggerResponse, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { EndpointGuard, EndpointFunction } from '../../core/endpoint-guard';
import { requestExecute } from '../request-execute';
import { RequestAgent } from '../../code/agent/request-agent';
import { ApiResponse } from '../../models/response';
import { RunRequestDto } from '../../models/agent';

@ApiTags('Agent')
@Controller()
@UseGuards(EndpointGuard)
export class AgentController {
  @Post('v1/run')
  @EndpointFunction('requestRunV1')
  @ApiOperation({ summary: 'Run the tool-using agent loop against a goal' })
  @SwaggerResponse({ status: 200, type: ApiResponse })
  @SwaggerResponse({ status: 400, type: ApiResponse })
  async requestRunV1(
    @Body() dto: RunRequestDto,
    @Req() request: Request,
    @Res() res: Response,
  ): Promise<void> {
    const result = await requestExecute({
      apiName: 'requestRunV1',
      request,
      requestBody: dto,
      invoke: (logHandler, requestData) =>
        new RequestAgent(logHandler, requestData).run(dto.goal, dto.autonomousTierCeiling),
    });
    res.status(result.httpCode).json(result);
  }
}
