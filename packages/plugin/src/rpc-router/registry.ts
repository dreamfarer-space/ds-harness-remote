import { buildAgentRoutes } from './routes-agents.js'
import { buildFeatureRoutes } from './routes-features.js'
import { buildHarnessRoutes } from './routes-harness.js'
import { buildTransportRoutes } from './routes-transport.js'
import type { NormalizedRpcRouterDeps, RouteHandler } from './types.js'

export function buildRouteRegistry(deps: NormalizedRpcRouterDeps): Map<string, RouteHandler> {
  return new Map<string, RouteHandler>([
    ...buildTransportRoutes(deps),
    ...buildHarnessRoutes(deps),
    ...buildAgentRoutes(deps),
    ...buildFeatureRoutes(deps),
  ])
}
