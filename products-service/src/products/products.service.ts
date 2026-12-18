
import { Injectable, NotFoundException } from '@nestjs/common';

@Injectable()
export class ProductsService {
  private products = [
    {
      id: 1,
      name: 'Laptop',
      price: 25000,
      stock: 10,
      category: 'Electronics',
    },
    {
      id: 2,
      name: 'Headphones',
      price: 1500,
      stock: 20,
      category: 'Accessories',
    },
  ];

  findAll() {
    return this.products;
  }

  findOne(id: number) {
    const product = this.products.find((item) => item.id === id);

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    return product;
  }

  create(product: any) {
    const newProduct = {
      id: Date.now(),
      ...product,
    };

    this.products.push(newProduct);
    return newProduct;
  }
}

