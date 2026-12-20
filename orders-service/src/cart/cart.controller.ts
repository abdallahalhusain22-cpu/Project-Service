import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
  ForbiddenException,
} from '@nestjs/common';

import { CartService } from './cart.service';
import {
  CurrentUser,
  LoggedInGuard,
} from '../common/gateway-auth';
import type { GatewayUser } from '../common/gateway-auth';
import { AddToCartDto } from './dto/add-to-cart.dto';
import { AddToCartValidationPipe } from '../common/validation.pipes';

@Controller('cart')
@UseGuards(LoggedInGuard)
export class CartController {
  constructor(private readonly cartService: CartService) {}

  private verifyOwner(userId: string, user: GatewayUser) {
    if (userId !== user.id) {
      throw new ForbiddenException('You can only access your own cart');
    }
  }

  @Get(':userId')
  getCart(@Param('userId') userId: string, @CurrentUser() user: GatewayUser) {
    this.verifyOwner(userId, user);
    return this.cartService.getCart(user.id);
  }

  @Post(':userId')
  addToCart(
    @Param('userId') userId: string,
    @Body(AddToCartValidationPipe) item: AddToCartDto,
    @CurrentUser() user: GatewayUser,
  ) {
    this.verifyOwner(userId, user);
    return this.cartService.addToCart(user.id, item);
  }

  @Delete(':userId')
  clearCart(@Param('userId') userId: string, @CurrentUser() user: GatewayUser) {
    this.verifyOwner(userId, user);
    return this.cartService.clearCart(user.id);
  }
}
