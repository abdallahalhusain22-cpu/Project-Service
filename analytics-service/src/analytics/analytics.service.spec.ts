import type { MessageEvent } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import type { Model } from 'mongoose';
import type { ShopClient } from '../clients/shop.client.js';
import { AnalyticsService, toActivity, type Summary } from './analytics.service.js';
import { lastDays } from './days.js';
import { CreateEventDto } from './dto/create-event.dto.js';
import type { ShopEvent } from './event.schema.js';

const paid = {
  eventId: 'order-paid-1', type: 'order.paid', orderId: '64b0000000000000000000aa', amount: 1900,
  items: [{ productId: 'p1', name: 'Hoodie', price: 450, quantity: 2 }],
} as const;
const asDto = (body: object) => plainToInstance(CreateEventDto, body);

function setup() {
  const query = { sort: () => query, limit: () => query, lean: () => Promise.resolve([]) };
  const model = {
    create: vi.fn((): Promise<unknown> => Promise.resolve({})),
    aggregate: vi.fn((): Promise<unknown[]> => Promise.resolve([])),
    find: vi.fn(() => query),
  };
  const shop = { reviewStats: () => Promise.resolve(null), stock: (): Promise<null> => Promise.resolve(null) };
  return { service: new AnalyticsService(model as unknown as Model<ShopEvent>, shop as unknown as ShopClient), model, shop };
}

describe('AnalyticsService', () => {
  afterEach(() => void vi.useRealTimers());

  it('accepts the same event twice but saves it once', async () => {
    const { service, model } = setup();
    expect(await service.record(asDto(paid))).toEqual({ saved: true });
    model.create.mockRejectedValueOnce(Object.assign(new Error('duplicate'), { code: 11000 }));
    expect(await service.record(asDto(paid))).toEqual({ saved: false });
    model.create.mockRejectedValueOnce(new Error('database is down'));
    await expect(service.record(asDto(paid))).rejects.toThrow('database is down');
  });

  it('shows zeros and null boxes when there is no data and the other services are down', async () => {
    const summary = await setup().service.summary();
    expect(summary).toMatchObject({ revenue: 0, ordersPaid: 0, unitsSold: 0, reviews: null, products: null, recent: [] });
    expect(summary.salesByDay).toHaveLength(7);
    expect(summary.salesByDay.every((d) => d.revenue === 0)).toBe(true);
  });

  it('live: sends a summary at once, one more after a burst of events, and survives a database error', async () => {
    vi.useFakeTimers();
    const { service, model } = setup();
    const received: MessageEvent[] = [];
    const subscription = service.live().subscribe((message) => received.push(message));
    await vi.advanceTimersByTimeAsync(0);
    expect(received).toHaveLength(1);
    expect((received[0].data as Summary).revenue).toBe(0);

    await Promise.all([service.record(asDto(paid)), service.record(asDto(paid)), service.record(asDto(paid))]);
    await vi.advanceTimersByTimeAsync(400);
    expect(received).toHaveLength(2);

    model.aggregate.mockRejectedValueOnce(new Error('database is down'));
    await service.record(asDto(paid));
    await vi.advanceTimersByTimeAsync(400);
    expect(received).toHaveLength(2); // the failed update is skipped
    await service.record(asDto(paid));
    await vi.advanceTimersByTimeAsync(400);
    expect(received).toHaveLength(3); // and the stream is still open
    subscription.unsubscribe();
  });

  it('live: keeps updating when the updates are slow and events keep coming', async () => {
    vi.useFakeTimers();
    const { service, shop } = setup();
    shop.stock = () => new Promise((resolve) => setTimeout(() => resolve(null), 2000)); // products-service hangs
    const received: MessageEvent[] = [];
    const subscription = service.live().subscribe((message) => received.push(message));
    for (let second = 0; second < 10; second++) {
      await service.record(asDto(paid));
      await vi.advanceTimersByTimeAsync(1000);
    }
    expect(received.length).toBeGreaterThanOrEqual(4);
    subscription.unsubscribe();
  });

  it('writes one readable line per event', () => {
    expect(toActivity(paid as unknown as ShopEvent).text).toBe('Order #0000aa paid, 1,900 EGP');
    const review = { eventId: 'r1', type: 'review.created', userName: 'Mona', productName: 'Hoodie', rating: 5 } as ShopEvent;
    expect(toActivity(review).text).toBe('Mona rated Hoodie 5/5');
  });
});

describe('CreateEventDto', () => {
  it('asks for the fields of its own type only', () => {
    const review = { eventId: 'r1', type: 'review.created', productId: 'p1', productName: 'Hoodie', userName: 'Mona', rating: 5 };
    expect(validateSync(asDto(paid))).toHaveLength(0);
    expect(validateSync(asDto(review))).toHaveLength(0);
    expect(validateSync(asDto({ ...review, type: 'order.paid' }))).not.toHaveLength(0);
    expect(validateSync(asDto({ ...paid, items: [{ ...paid.items[0], quantity: 0 }] }))).not.toHaveLength(0);
    expect(validateSync(asDto({ ...paid, type: 'order.hacked' }))).not.toHaveLength(0);
    expect(validateSync(asDto({ ...review, amount: -5 }))).not.toHaveLength(0); // not needed, but sent wrong
  });
});

describe('lastDays', () => {
  it('uses the Cairo date and ends with today', () => {
    // 23:30 in London is already the next day in Cairo
    expect(lastDays(3, new Date('2026-12-19T23:30:00Z'))).toEqual(['2026-12-18', '2026-12-19', '2026-12-20']);
  });
});
