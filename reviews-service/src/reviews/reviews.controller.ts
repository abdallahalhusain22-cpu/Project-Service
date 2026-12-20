import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser, GatewayGuard, LoggedInGuard, type GatewayUser } from '../common/gateway-auth.js';
import { ObjectIdPipe } from '../common/object-id.pipe.js';
import { CreateReviewDto } from './dto/create-review.dto.js';
import { ListReviewsDto } from './dto/list-reviews.dto.js';
import { UpdateReviewDto } from './dto/update-review.dto.js';
import { ReviewsService } from './reviews.service.js';

// Through the gateway: /api/reviews/...
@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  // GET /reviews?productId=&page=&pageSize= -> newest first. Used by the /reviews page (SSR).
  @Get()
  @UseGuards(GatewayGuard)
  list(@Query() query: ListReviewsDto) {
    return this.reviews.list(query);
  }

  // GET /reviews/stats -> { count, average } of all reviews. Used by analytics-service.
  @Get('stats')
  @UseGuards(GatewayGuard)
  stats() {
    return this.reviews.stats();
  }

  // GET /reviews/summary -> average rating per product. Used by the /best-sellers page.
  @Get('summary')
  @UseGuards(GatewayGuard)
  summary() {
    return this.reviews.summary();
  }

  // GET /reviews/me -> my reviews
  @Get('me')
  @UseGuards(LoggedInGuard)
  mine(@CurrentUser() user: GatewayUser) {
    return this.reviews.mine(user.id);
  }

  // POST /reviews  { productId, rating, comment? }
  @Post()
  @UseGuards(LoggedInGuard)
  create(@CurrentUser() user: GatewayUser, @Body() dto: CreateReviewDto) {
    return this.reviews.create(user, dto);
  }

  // PATCH /reviews/:id  { rating?, comment? } -> author only
  @Patch(':id')
  @UseGuards(LoggedInGuard)
  update(@Param('id', ObjectIdPipe) id: string, @CurrentUser() user: GatewayUser, @Body() dto: UpdateReviewDto) {
    return this.reviews.update(id, user, dto);
  }

  // DELETE /reviews/:id -> author or admin, 204
  @Delete(':id')
  @HttpCode(204)
  @UseGuards(LoggedInGuard)
  remove(@Param('id', ObjectIdPipe) id: string, @CurrentUser() user: GatewayUser) {
    return this.reviews.remove(id, user);
  }
}
