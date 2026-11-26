import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import { Category } from '../categories/entities/category.entity';
import { CreateProductDto } from './dto/create-product.dto';
import { ProductQueryDto } from './dto/product-query.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { Product } from './entities/product.entity';

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product) private readonly products: Repository<Product>,
    @InjectRepository(Category) private readonly categories: Repository<Category>,
  ) {}

  async findAll(query: ProductQueryDto) {
    const builder = this.products
      .createQueryBuilder('product')
      .leftJoinAndSelect('product.category', 'category')
      .orderBy('product.id', 'ASC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit);

    if (query.categoryId) builder.andWhere('product.category_id = :categoryId', { categoryId: query.categoryId });
    if (query.lowStock) builder.andWhere('product.stock_quantity <= product.low_stock_level');
    if (query.search) {
      builder.andWhere(
        new Brackets((where) =>
          where.where('product.product_name LIKE :search', { search: `%${query.search}%` }),
        ),
      );
    }

    const [data, total] = await builder.getManyAndCount();
    return {
      data,
      meta: { page: query.page, limit: query.limit, total, pages: Math.ceil(total / query.limit) },
    };
  }

  async findOne(id: number) {
    const product = await this.products.findOne({ where: { id }, relations: { category: true } });
    if (!product) throw new NotFoundException('Product not found.');
    return product;
  }

  async create(dto: CreateProductDto) {
    await this.ensureCategory(dto.categoryId);
    const product = this.products.create({
      ...dto,
      lowStockLevel: dto.lowStockLevel ?? 5,
      price: dto.price.toFixed(2),
    });
    return this.products.save(product);
  }

  async update(id: number, dto: UpdateProductDto) {
    const product = await this.products.findOne({ where: { id } });
    if (!product) throw new NotFoundException('Product not found.');
    if (dto.categoryId) await this.ensureCategory(dto.categoryId);
    Object.assign(product, dto);
    if (dto.price !== undefined) product.price = dto.price.toFixed(2);
    return this.products.save(product);
  }

  async remove(id: number) {
    const product = await this.products.findOne({ where: { id }, relations: { saleItems: true } });
    if (!product) throw new NotFoundException('Product not found.');
    if (product.saleItems?.length) {
      throw new ConflictException('Product cannot be deleted because it is referenced by sale items.');
    }
    await this.products.remove(product);
  }

  private async ensureCategory(categoryId: number) {
    if (!(await this.categories.exists({ where: { id: categoryId } }))) {
      throw new NotFoundException('Category not found.');
    }
  }
}
