import {
  BadRequestException,
  Injectable,
  PipeTransform,
} from '@nestjs/common';
import type { CreateOrderDto } from '../orders/dto/create-order.dto';
import type { AddToCartDto } from '../cart/dto/add-to-cart.dto';

@Injectable()
export class CreateOrderValidationPipe implements PipeTransform {
  transform(value: unknown): CreateOrderDto {
    if (!value || typeof value !== 'object') {
      throw new BadRequestException('Invalid order payload');
    }
    const items = (value as { items?: unknown }).items;
    if (!Array.isArray(items) || items.length === 0) {
      throw new BadRequestException('Order must contain at least one item');
    }
    const cleaned = items.map((entry) => {
      if (!entry || typeof entry !== 'object') {
        throw new BadRequestException('Invalid order item');
      }
      const { productId, quantity } = entry as {
        productId?: unknown;
        quantity?: unknown;
      };
      const qty = Number(quantity);
      if (
        typeof productId !== 'string' ||
        !productId.trim() ||
        !Number.isInteger(qty) ||
        qty < 1
      ) {
        throw new BadRequestException('Invalid product or quantity');
      }
      return { productId: productId.trim(), quantity: qty };
    });
    return { items: cleaned };
  }
}

@Injectable()
export class AddToCartValidationPipe implements PipeTransform {
  transform(value: unknown): AddToCartDto {
    if (!value || typeof value !== 'object') {
      throw new BadRequestException('Invalid cart item');
    }
    const { productId, quantity } = value as {
      productId?: unknown;
      quantity?: unknown;
    };
    const qty = Number(quantity);
    if (
      typeof productId !== 'string' ||
      !productId.trim() ||
      !Number.isInteger(qty) ||
      qty < 1
    ) {
      throw new BadRequestException('Invalid product or quantity');
    }
    return { productId: productId.trim(), quantity: qty };
  }
}
