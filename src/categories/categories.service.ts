import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateCategoryDto } from './dto/create-category.dto';
import { CategoryQueryDto } from './dto/category-query.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { Category } from './entities/category.entity';

@Injectable()
export class CategoriesService {
  constructor(@InjectRepository(Category) private readonly categories: Repository<Category>) {}

  async findAll(query: CategoryQueryDto) {
    const [data, total] = await this.categories.findAndCount({
      relations: { products: true },
      order: { id: 'ASC' },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    });
    return {
      data: data.map((category) => ({
        ...category,
        products: category.products?.map((product) => ({
          id: product.id,
          productName: product.productName,
          price: product.price,
          stockQuantity: product.stockQuantity,
        })),
      })),
      meta: { page: query.page, limit: query.limit, total, pages: Math.ceil(total / query.limit) },
    };
  }

  async findOne(id: number) {
    const category = await this.categories.findOne({ where: { id }, relations: { products: true } });
    if (!category) throw new NotFoundException('Category not found.');
    return category;
  }

  async create(dto: CreateCategoryDto) {
    if (await this.categories.exists({ where: { categoryName: dto.categoryName } })) {
      throw new ConflictException('Category name is already registered.');
    }
    return this.categories.save(this.categories.create(dto));
  }

  async update(id: number, dto: UpdateCategoryDto) {
    const category = await this.categories.findOne({ where: { id } });
    if (!category) throw new NotFoundException('Category not found.');
    if (dto.categoryName && dto.categoryName !== category.categoryName) {
      const duplicate = await this.categories.findOne({ where: { categoryName: dto.categoryName } });
      if (duplicate) throw new ConflictException('Category name is already registered.');
    }
    Object.assign(category, dto);
    return this.categories.save(category);
  }

  async remove(id: number) {
    const category = await this.categories.findOne({ where: { id }, relations: { products: true } });
    if (!category) throw new NotFoundException('Category not found.');
    if (category.products?.length) {
      throw new ConflictException('Category cannot be deleted while products depend on it.');
    }
    await this.categories.remove(category);
  }
}
