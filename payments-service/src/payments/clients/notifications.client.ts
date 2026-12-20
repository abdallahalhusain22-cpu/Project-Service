
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

interface PaymentNotification {
  userId: string;
  orderId: string;
  transactionId: string;
  amount: number;
  currency: string;
  status: string;
}

@Injectable()
export class NotificationsClient {
  private readonly logger = new Logger(
    NotificationsClient.name,
  );

  constructor(
    private readonly configService: ConfigService,
  ) {}

  async sendPaymentNotification(
    payment: PaymentNotification,
  ): Promise<boolean> {
    const url = this.configService.get<string>(
      'NOTIFICATIONS_SERVICE_URL',
    );

    const apiKey = this.configService.get<string>(
      'NOTIFICATIONS_API_KEY',
    );

    const serviceSecret = this.configService.get<string>(
      'NOTIFICATION_SERVICE_SECRET',
    );

    if (!url || !apiKey || !serviceSecret) {
      this.logger.warn(
        'Notifications configuration is missing',
      );
      return false;
    }

    const successful = payment.status === 'completed';

    const body = {
      userId: payment.userId,

      title: successful
        ? 'Payment Successful'
        : 'Payment Failed',

      message: successful
        ? `Your payment of ${payment.amount} ${payment.currency} has been completed.`
        : `Your payment of ${payment.amount} ${payment.currency} has failed.`,

      type: 'payment',

      referenceId: payment.orderId,

      eventId: `payment-${payment.transactionId}-${payment.status}`,
    };

    try {
      const response = await fetch(
        `${url.replace(/\/+$/, '')}/notifications`,
        {
          method: 'POST',

          headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
            'x-service-secret': serviceSecret,
          },

          body: JSON.stringify(body),

          signal: AbortSignal.timeout(5000),
        },
      );

      if (!response.ok) {
        this.logger.warn(
          `Notification failed: HTTP ${response.status}`,
        );

        return false;
      }

      this.logger.log(
        'Payment notification sent successfully',
      );

      return true;
    } catch {
      this.logger.warn(
        'Notifications Service is unavailable',
      );

      return false;
    }
  }
}
