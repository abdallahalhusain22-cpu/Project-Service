import { Injectable, Logger } from '@nestjs/common';
import { env } from '../env.js';
import type { PublicReview } from '../reviews/review.schema.js';

const TIMEOUT_MS = 3000;

// Tells analytics-service about a new review, so the admin dashboard updates live.
// A review is already saved at this point: if analytics is down we log it and move on,
// the customer never sees an error because of it.
@Injectable()
export class AnalyticsClient {
  private readonly logger = new Logger('AnalyticsClient');

  async reviewCreated(review: PublicReview): Promise<void> {
    if (!env.analyticsSecret) {
      this.logger.warn('ANALYTICS_SERVICE_SECRET is not set, the dashboard is not told about this review');
      return;
    }
    try {
      const res = await fetch(`${env.analyticsUrl}/analytics/events`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': env.internalApiKey,
          'x-service-secret': env.analyticsSecret,
        },
        body: JSON.stringify({
          eventId: `review-created-${review.id}`,
          type: 'review.created',
          productId: review.productId,
          productName: review.productName,
          userName: review.userName,
          rating: review.rating,
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) this.logger.warn(`analytics-service answered ${res.status}`);
    } catch (err) {
      this.logger.warn(`analytics-service is unavailable: ${String(err)}`);
    }
  }
}
