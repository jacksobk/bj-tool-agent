/**
 * Response registry — Layer 1 constant, single source of truth for every
 * response the agent service can emit.
 */

import { ResponseStatus, ResponseClass } from './response-status-codes';
import { HttpCode, HttpCodeValue } from './http-code';

export interface ResponseDefinition {
  responseCode: string;
  responseStatus: ResponseStatus;
  responseClass: ResponseClass;
  responseMessage: string;
  httpCode: HttpCodeValue;
}

export const LIST_RESPONSE: ResponseDefinition[] = [
  {
    responseCode: 'service_status',
    responseStatus: ResponseStatus.SUCCESS,
    responseClass: ResponseClass.SERVICE_STATUS,
    responseMessage: 'Service Running',
    httpCode: HttpCode.SUCCESS,
  },
  {
    responseCode: 'agent_completed',
    responseStatus: ResponseStatus.SUCCESS,
    responseClass: ResponseClass.AGENT_RUN,
    responseMessage: 'Agent run completed',
    httpCode: HttpCode.SUCCESS,
  },
  {
    responseCode: 'agent_needs_approval',
    responseStatus: ResponseStatus.SUCCESS,
    responseClass: ResponseClass.GOVERNANCE,
    responseMessage: 'Agent run paused: a tool call requires human approval',
    httpCode: HttpCode.SUCCESS,
  },
  {
    responseCode: 'agent_max_steps',
    responseStatus: ResponseStatus.SUCCESS,
    responseClass: ResponseClass.AGENT_RUN,
    responseMessage: 'Agent run stopped at the step limit without a final answer',
    httpCode: HttpCode.SUCCESS,
  },
  {
    responseCode: 'error_empty_goal',
    responseStatus: ResponseStatus.ERROR,
    responseClass: ResponseClass.AGENT_RUN,
    responseMessage: 'Goal is empty or missing',
    httpCode: HttpCode.BAD_REQUEST,
  },
  {
    responseCode: 'error_tool_denied',
    responseStatus: ResponseStatus.ERROR,
    responseClass: ResponseClass.GOVERNANCE,
    responseMessage: 'Tool call denied by governance policy',
    httpCode: HttpCode.BAD_REQUEST,
  },
  {
    responseCode: 'error_invalid_api',
    responseStatus: ResponseStatus.ERROR,
    responseClass: ResponseClass.REQUEST_EXECUTE,
    responseMessage: 'Invalid API endpoint',
    httpCode: HttpCode.NOT_FOUND,
  },
  {
    responseCode: 'exception_handle',
    responseStatus: ResponseStatus.ERROR,
    responseClass: ResponseClass.REQUEST_EXECUTE,
    responseMessage: 'An unexpected error occurred',
    httpCode: HttpCode.INTERNAL_SERVER_ERROR,
  },
];
