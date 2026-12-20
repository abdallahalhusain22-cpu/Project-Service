import { Injectable, Logger } from '@nestjs/common';

export type OrderEventSource = {
  _id?: unknown;
  id?: string;
  totalPrice: number;
  items: {
    productId: string;
    name: string;
    price: number;
    quantity: number;
  }[];
};

const TIMEOUT_MS = 3000;

@Injectable()
export class AnalyticsClient {
  private readonly logger = new Logger(AnalyticsClient.name);

  private async emit(
    type: 'order.created' | 'order.paid',
    order: OrderEventSource,
  ): Promise<void> {
    const analyticsSecret = process.env.ANALYTICS_SERVICE_SECRET ?? '';
    const internalApiKey = process.env.INTERNAL_API_KEY ?? '';
    const baseUrl = (
      process.env.ANALYTICS_SERVICE_URL ?? 'http://localhost:4012'
    ).replace(/\/+$/, '');

    if (!analyticsSecret || !internalApiKey) {
      return;
    }

    const orderId = String(order.id ?? order._id ?? '');
    if (!orderId || !Array.isArray(order.items) || order.items.length === 0) {
      return;
    }

    const prefix = type === 'order.created' ? 'order-created' : 'order-paid';

    try {
      const res = await fetch(`${baseUrl}/analytics/events`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': internalApiKey,
          'x-service-secret': analyticsSecret,
        },
        body: JSON.stringify({
          eventId: `${prefix}-${orderId}`,
          type,
          orderId,
          amount: Number(order.totalPrice),
          items: order.items.map((item) => ({
            productId: String(item.productId),
            name: String(item.name),
            price: Number(item.price),
            quantity: Number(item.quantity),
          })),
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });

      if (!res.ok) {
        this.logger.warn(`analytics-service returned ${res.status} for ${type}`);
      }
    } catch (err) {
      this.logger.warn(`analytics-service unavailable for ${type}: ${String(err)}`);
    }
  }

  orderCreated(order: OrderEventSource): Promise<void> {
    return this.emit('order.created', order);
  }

  orderPaid(order: OrderEventSource): Promise<void> {
    return this.emit('order.paid', order);
  }
}
