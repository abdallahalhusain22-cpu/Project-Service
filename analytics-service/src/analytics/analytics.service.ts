import { Injectable, Logger, type MessageEvent } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { EMPTY, Observable, Subject, auditTime, catchError, concatMap, defer, finalize, interval, map, merge, startWith, throttle } from 'rxjs';
import { ShopClient, type ReviewStats, type StockInfo } from '../clients/shop.client.js';
import { SHOP_TIMEZONE, lastDays } from './days.js';
import type { CreateEventDto } from './dto/create-event.dto.js';
import { ShopEvent, type EventType } from './event.schema.js';

const DAYS = 7;
const RECENT = 10;
const DUPLICATE_KEY = 11000;

export type BestSeller = { id: string; name: string; price: number; unitsSold: number };
export type DaySales = { date: string; revenue: number; orders: number };
export type Activity = { id: string; type: EventType; text: string; at?: Date };
export type Summary = {
  revenue: number;
  ordersPaid: number;
  unitsSold: number;
  salesByDay: DaySales[];
  bestSellers: BestSeller[];
  reviews: ReviewStats | null; // null: reviews-service is down
  products: StockInfo | null; // null: products-service is down
  recent: Activity[];
  generatedAt: string;
};

@Injectable()
export class AnalyticsService {
  private readonly logger = new Logger('Analytics');

  // Says "something new was saved". Every open dashboard listens to it.
  private readonly changes = new Subject<void>();

  constructor(
    @InjectModel(ShopEvent.name) private readonly events: Model<ShopEvent>,
    private readonly shop: ShopClient,
  ) {}

  // Saves one event and wakes up the open dashboards. The same eventId again is not an error,
  // so a sender can safely retry.
  async record(dto: CreateEventDto): Promise<{ saved: boolean }> {
    try {
      await this.events.create(dto);
    } catch (err) {
      if ((err as { code?: unknown }).code === DUPLICATE_KEY) return { saved: false };
      throw err;
    }
    this.changes.next();
    return { saved: true };
  }

  // Most units sold first. Public, so there is no revenue here. Only PAID orders count.
  bestSellers(limit: number): Promise<BestSeller[]> {
    return this.events.aggregate<BestSeller>([
      { $match: { type: 'order.paid' } },
      { $sort: { createdAt: 1 } },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.productId',
          name: { $last: '$items.name' },
          price: { $last: '$items.price' },
          unitsSold: { $sum: '$items.quantity' },
        },
      },
      { $sort: { unitsSold: -1, name: 1 } },
      { $limit: limit },
      { $project: { _id: 0, id: '$_id', name: 1, price: 1, unitsSold: 1 } },
    ]);
  }

  async summary(): Promise<Summary> {
    const [totals, salesByDay, bestSellers, recent, reviews, products] = await Promise.all([
      this.totals(),
      this.salesByDay(),
      this.bestSellers(5),
      this.events.find().sort({ createdAt: -1, _id: -1 }).limit(RECENT).lean(),
      this.shop.reviewStats(),
      this.shop.stock(),
    ]);
    return {
      ...totals,
      salesByDay,
      bestSellers,
      reviews,
      products,
      recent: recent.map(toActivity),
      generatedAt: new Date().toISOString(),
    };
  }

  // The live feed of one open dashboard (SSE): the summary now, again after every new event,
  // and every 25 seconds. The regular one brings stock changes in, and keeps hosts such as Render
  // from closing a quiet connection.
  // One update at a time: events that arrive while an update is being made wait for it, then share
  // the next one. So a slow service makes the dashboard slower, but never freezes it.
  live(): Observable<MessageEvent> {
    const finished = new Subject<void>();
    return merge(
      this.changes.pipe(auditTime(300)), // 20 orders in the same moment -> one update
      interval(25_000),
    ).pipe(
      startWith(null),
      throttle(() => finished, { leading: true, trailing: true }),
      concatMap(() =>
        defer(() => this.summary()).pipe(
          // One failed update must not close the stream: log it and wait for the next one.
          catchError((err: unknown) => {
            this.logger.error(err instanceof Error ? err.stack : String(err));
            return EMPTY;
          }),
          finalize(() => finished.next()),
        ),
      ),
      map((summary) => ({ data: summary })),
    );
  }

  private async totals(): Promise<Pick<Summary, 'revenue' | 'ordersPaid' | 'unitsSold'>> {
    const [row] = await this.events.aggregate<{ revenue: number; ordersPaid: number; unitsSold: number }>([
      { $match: { type: 'order.paid' } },
      { $group: { _id: null, revenue: { $sum: '$amount' }, ordersPaid: { $sum: 1 }, unitsSold: { $sum: { $sum: '$items.quantity' } } } },
    ]);
    return { revenue: row?.revenue ?? 0, ordersPaid: row?.ordersPaid ?? 0, unitsSold: row?.unitsSold ?? 0 };
  }

  // The last 7 days including today. A day with no sales is in the list with 0.
  private async salesByDay(): Promise<DaySales[]> {
    const days = lastDays(DAYS);
    const rows = await this.events.aggregate<{ _id: string; revenue: number; orders: number }>([
      // 2 extra days, so the time zone cannot cut the first one. The exact days are picked below.
      { $match: { type: 'order.paid', createdAt: { $gte: new Date(Date.now() - (DAYS + 2) * 86_400_000) } } },
      {
        $group: {
          _id: { $dateToString: { date: '$createdAt', format: '%Y-%m-%d', timezone: SHOP_TIMEZONE } },
          revenue: { $sum: '$amount' },
          orders: { $sum: 1 },
        },
      },
    ]);
    const byDay = new Map(rows.map((r) => [r._id, r]));
    return days.map((date) => ({ date, revenue: byDay.get(date)?.revenue ?? 0, orders: byDay.get(date)?.orders ?? 0 }));
  }
}

const shortId = (id = '') => `#${id.slice(-6)}`;
const money = (amount = 0) => `${amount.toLocaleString('en-US')} EGP`;

// One line of the "Latest activity" list
export function toActivity(event: ShopEvent): Activity {
  const texts: Record<EventType, () => string> = {
    'order.created': () => `New order ${shortId(event.orderId)}, ${money(event.amount)}`,
    'order.paid': () => `Order ${shortId(event.orderId)} paid, ${money(event.amount)}`,
    'review.created': () => `${event.userName} rated ${event.productName} ${event.rating}/5`,
  };
  return { id: event.eventId, type: event.type, text: texts[event.type](), at: event.createdAt };
}
