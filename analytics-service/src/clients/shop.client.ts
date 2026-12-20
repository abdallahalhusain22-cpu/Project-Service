import { Injectable, Logger } from '@nestjs/common';
import { env } from '../env.js';

const TIMEOUT_MS = 2000;
export const LOW_STOCK = 5;

export type ReviewStats = { count: number; average: number };
export type StockInfo = { count: number; lowStock: { id: string; name: string; stock: number }[] };

// Numbers that belong to other services, asked over HTTP. If a service is down the answer is
// null: the dashboard shows "unavailable" in that box and everything else keeps working.
@Injectable()
export class ShopClient {
  private readonly logger = new Logger('ShopClient');

  reviewStats(): Promise<ReviewStats | null> {
    return this.get<ReviewStats>(`${env.reviewsUrl}/reviews/stats`);
  }

  async stock(): Promise<StockInfo | null> {
    const products = await this.get<{ _id: string; name: string; stock: number }[]>(`${env.productsUrl}/products`);
    if (!products) return null;
    return {
      count: products.length,
      lowStock: products
        .filter((p) => p.stock <= LOW_STOCK)
        .sort((a, b) => a.stock - b.stock)
        .slice(0, 5)
        .map((p) => ({ id: p._id, name: p.name, stock: p.stock })),
    };
  }

  private async get<T>(url: string): Promise<T | null> {
    try {
      const res = await fetch(url, { headers: { 'x-api-key': env.internalApiKey }, signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as T;
    } catch (err) {
      this.logger.warn(`GET ${url} failed: ${String(err)}`);
      return null;
    }
  }
}
