import {
  HealthStatusSchema,
  WorldConfigSchema,
  type HealthStatus,
  type WorldConfig,
} from '@/contracts';
import { apiRequest } from './apiClient';

export async function fetchWorldConfig(signal?: AbortSignal): Promise<WorldConfig> {
  const result = await apiRequest('/world/config', WorldConfigSchema, { signal });
  return result.data;
}

export async function fetchApiHealth(signal?: AbortSignal): Promise<HealthStatus> {
  const result = await apiRequest('/health', HealthStatusSchema, { signal });
  return result.data;
}
