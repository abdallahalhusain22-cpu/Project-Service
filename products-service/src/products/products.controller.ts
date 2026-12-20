
import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Sse,
  Patch,
  Delete,
  UseGuards,
} from '@nestjs/common';
import { Observable, map } from 'rxjs';
import { ProductsService } from './products.service';
import { Product } from './product.schema';
import { AdminGuard, GatewayGuard } from '../common/gateway-auth';

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @UseGuards(GatewayGuard)
  findAll() {
    return this.productsService.findAll();
  }

  @Sse('stock/stream')
  @UseGuards(GatewayGuard)
  stockStream(): Observable<MessageEvent> {
    return this.productsService.getStockUpdates().pipe(
      map((update) => ({
        data: update,
      }) as MessageEvent),
    );
  }

  @Get(':id')
  @UseGuards(GatewayGuard)
  findOne(@Param('id') id: string) {
    return this.productsService.findOne(id);
  }

  @Post()
  @UseGuards(AdminGuard)
  create(@Body() data: Partial<Product>) {
    return this.productsService.create(data);
  }

  @Patch(':id')
  @UseGuards(AdminGuard)
  update(
    @Param('id') id: string,
    @Body() data: Partial<Product>,
  ) {
    return this.productsService.update(id, data);
  }

  @Patch(':id/stock')
  @UseGuards(AdminGuard)
  updateStock(
    @Param('id') id: string,
    @Body('stock') stock: number,
  ) {
    return this.productsService.updateStock(id, stock);
  }

  @Delete(':id')
  @UseGuards(AdminGuard)
  remove(@Param('id') id: string) {
    return this.productsService.remove(id);
  }
}
