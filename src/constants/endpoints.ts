/**
 * Endpoint registry — Layer 1 constant, single source of truth for endpoint
 * validation.
 */

import { config } from '../core/config';

export interface EndpointDefinition {
  url: string;
  function: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  description: string;
}

export const ENDPOINTS: EndpointDefinition[] = [
  {
    url: `${config.basicUrl}/v1/status`,
    function: 'requestStatusV1',
    method: 'GET',
    description: 'Service health, governance policy, and registered tools',
  },
  {
    url: `${config.basicUrl}/v1/run`,
    function: 'requestRunV1',
    method: 'POST',
    description: 'Run the tool-using agent loop against a goal',
  },
];
