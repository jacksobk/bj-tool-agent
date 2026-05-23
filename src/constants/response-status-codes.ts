/**
 * Response status codes — Layer 1 constant.
 */

export enum ResponseStatus {
  SUCCESS = 'SUCCESS',
  ERROR = 'ERROR',
}

export enum ResponseClass {
  SERVICE_STATUS = 'Service Status',
  REQUEST_EXECUTE = 'Request Execute',
  AGENT_RUN = 'Agent Run',
  TOOL = 'Tool',
  GOVERNANCE = 'Governance',
}
