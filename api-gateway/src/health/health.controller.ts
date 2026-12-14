import { Controller, Get } from '@nestjs/common';
import { SERVICES, serviceUrl } from '../services.config.js';

@Controller('health')
export class HealthController {
  // Health of the gateway itself
  @Get()
  health() {
    return { status: 'ok', service: 'api-gateway', time: new Date().toISOString() };
  }

  // Calls /health on every service and shows which ones are up
  @Get('services')
  async services() {
    const results = await Promise.all(
      SERVICES.map(async (s) => {
        const url = serviceUrl(s);
        try {
          const r = await fetch(`${url}/health`, { signal: AbortSignal.timeout(2000) });
          return { service: s.name, owner: s.owner, url, status: r.ok ? 'up' : `error ${r.status}` };
        } catch {
          return { service: s.name, owner: s.owner, url, status: 'down' };
        }
      }),
    );
    return { gateway: 'ok', services: results };
  }
}
