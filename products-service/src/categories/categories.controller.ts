
import {
  Body,
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  UseGuards,
} from '@nestjs/common';
import { CategoriesService } from './categories.service';
import { CategoryDto } from './dto/category.dto';
import { AdminGuard, GatewayGuard } from '../common/gateway-auth';

@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  @UseGuards(GatewayGuard)
  findAll() {
    return this.categoriesService.findAll();
  }

  @Post()
  @UseGuards(AdminGuard)
  create(@Body() data: CategoryDto) {
    return this.categoriesService.create(data);
  }

  @Patch(':id')
  @UseGuards(AdminGuard)
  update(
    @Param('id') id: string,
    @Body() data: CategoryDto,
  ) {
    return this.categoriesService.update(id, data);
  }

  @Delete(':id')
  @UseGuards(AdminGuard)
  remove(@Param('id') id: string) {
    return this.categoriesService.remove(id);
  }
}
