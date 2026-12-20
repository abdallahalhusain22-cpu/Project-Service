
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model } from 'mongoose';
import { Subject } from 'rxjs';
import { Product, ProductDocument } from './product.schema';

@Injectable()
export class ProductsService {
  private stockUpdates = new Subject<any>();

  constructor(
    @InjectModel(Product.name)
    private productModel: Model<ProductDocument>,
  ) {}

  findAll() {
    return this.productModel.find().exec();
  }

  async findOne(id: string) {
    if (!isValidObjectId(id)) {
      throw new NotFoundException('Product not found');
    }
    const product = await this.productModel.findById(id).exec();
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }

  async create(data: Partial<Product>) {
    const product = await this.productModel.create(data);
    this.emitStock(product);
    return product;
  }

  async update(id: string, data: Partial<Product>) {
    const product = await this.productModel.findByIdAndUpdate(
      id,
      data,
      { new: true, runValidators: true },
    );

    if (!product) throw new NotFoundException('Product not found');

    this.emitStock(product);
    return product;
  }

  async updateStock(id: string, stock: number) {
    const product = await this.productModel.findByIdAndUpdate(
      id,
      { stock },
      { new: true, runValidators: true },
    );

    if (!product) throw new NotFoundException('Product not found');

    this.emitStock(product);
    return product;
  }

  async remove(id: string) {
    const product = await this.productModel.findByIdAndDelete(id);
    if (!product) throw new NotFoundException('Product not found');
    return { message: 'Product deleted successfully' };
  }

  private emitStock(product: ProductDocument) {
    this.stockUpdates.next({
      productId: product._id,
      name: product.name,
      stock: product.stock,
    });
  }

  getStockUpdates() {
    return this.stockUpdates.asObservable();
  }
}
