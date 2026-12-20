
import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Sse,
  Patch,
  Delete,
} from '@nestjs/common';
import { Observable, map } from 'rxjs';
import { ProductsService } from './products.service';
import { Product } from './product.schema';

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  findAll() {
    return this.productsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.productsService.findOne(id);
  }

  @Post()
  create(@Body() data: Partial<Product>) {
    return this.productsService.create(data);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() data: Partial<Product>,
  ) {
    return this.productsService.update(id, data);
  }

  @Patch(':id/stock')
  updateStock(
    @Param('id') id: string,
    @Body('stock') stock: number,
  ) {
    return this.productsService.updateStock(id, stock);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.productsService.remove(id);
  }

  @Sse('stock/stream')
  stockStream(): Observable<MessageEvent> {
    return this.productsService.getStockUpdates().pipe(
      map((update) => ({
        data: update,
      }) as MessageEvent),
    );
  }
}
