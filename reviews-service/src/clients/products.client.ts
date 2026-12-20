import { Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { env } from '../env.js';

const TIMEOUT_MS = 5000;

export type Product = { id: string; name: string };

// Asks products-service over HTTP. This service never reads the products database.
@Injectable()
export class ProductsClient {
  private readonly logger = new Logger('ProductsClient');

  async findOne(productId: string): Promise<Product> {
    let res: Response;
    try {
      res = await fetch(`${env.productsUrl}/products/${encodeURIComponent(productId)}`, {
        headers: { 'x-api-key': env.internalApiKey },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (err) {
      this.logger.warn(`products-service did not answer: ${String(err)}`);
      throw new ServiceUnavailableException('Products service is unavailable, try again later');
    }
    if (res.status === 404) throw new NotFoundException('Product not found');
    if (!res.ok) throw new ServiceUnavailableException('Could not check the product, try again later');

    const product = (await res.json()) as { name: string };
    return { id: productId, name: product.name };
  }
}
