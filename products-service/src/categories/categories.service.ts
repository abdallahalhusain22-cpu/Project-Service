
import { Injectable } from '@nestjs/common';

@Injectable()
export class CategoriesService {
  private categories = [
    { id: 1, name: 'Electronics' },
    { id: 2, name: 'Accessories' },
  ];

  findAll() {
    return this.categories;
  }

  create(category: { name: string }) {
    const newCategory = {
      id: Date.now(),
      name: category.name,
    };

    this.categories.push(newCategory);
    return newCategory;
  }
}
