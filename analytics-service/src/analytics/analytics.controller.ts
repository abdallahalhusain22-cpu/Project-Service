import { Body, Controller, Get, HttpCode, Post, Query, Sse, UseGuards, type MessageEvent } from '@nestjs/common';
import type { Observable } from 'rxjs';
import { AdminGuard, GatewayGuard, ServiceGuard } from '../common/gateway-auth.js';
import { AnalyticsService } from './analytics.service.js';
import { BestSellersDto } from './dto/best-sellers.dto.js';
import { CreateEventDto } from './dto/create-event.dto.js';

// Through the gateway: /api/analytics/...
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  // POST /analytics/events -> sent by orders-service and reviews-service, never by a browser
  @Post('events')
  @HttpCode(202)
  @UseGuards(ServiceGuard)
  record(@Body() dto: CreateEventDto) {
    return this.analytics.record(dto);
  }

  // GET /analytics/best-sellers?limit=10 -> anyone. Used by the /best-sellers page (ISR).
  @Get('best-sellers')
  @UseGuards(GatewayGuard)
  bestSellers(@Query() { limit }: BestSellersDto) {
    return this.analytics.bestSellers(limit);
  }

  // GET /analytics/summary -> admin. All dashboard numbers, once.
  @Get('summary')
  @UseGuards(AdminGuard)
  summary() {
    return this.analytics.summary();
  }

  // GET /analytics/stream -> admin. The same numbers, live (Server-Sent Events).
  @Sse('stream')
  @UseGuards(AdminGuard)
  stream(): Observable<MessageEvent> {
    return this.analytics.live();
  }
}
