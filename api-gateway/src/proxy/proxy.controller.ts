import { All, Controller, NotFoundException, Param, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { findService } from '../services.config.js';
import { ProxyService } from './proxy.service.js';

@Controller('api')
export class ProxyController {
  constructor(private readonly proxy: ProxyService) {}

  // Matches /api/<service> and /api/<service>/anything/else
  @All([':service', ':service/{*rest}'])
  async forward(@Param('service') name: string, @Req() req: Request, @Res() res: Response) {
    const service = findService(name);
    if (!service) throw new NotFoundException(`Unknown service "${name}"`);
    await this.proxy.forward(service, req, res);
  }
}
