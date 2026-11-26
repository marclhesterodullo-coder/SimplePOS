import 'reflect-metadata';
import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import { DataSource, DataSourceOptions } from 'typeorm';
import { Category } from '../categories/entities/category.entity';
import { Product } from '../products/entities/product.entity';
import { User } from '../users/entities/user.entity';
import { UserRole } from '../common/enums/role.enum';
import { typeOrmOptions } from '../config/typeorm.config';
import { ConfigService } from '@nestjs/config';

async function seed() {
  const config = new ConfigService();
  const dataSource = new DataSource(typeOrmOptions(config) as DataSourceOptions);
  await dataSource.initialize();

  const users = dataSource.getRepository(User);
  const categories = dataSource.getRepository(Category);
  const products = dataSource.getRepository(Product);

  const ownerPassword = await bcrypt.hash('Owner@123', 12);
  const cashierPassword = await bcrypt.hash('Cashier@123', 12);

  await users.upsert(
    [
      users.create({ fullName: 'Demo Owner', username: 'owner', password: ownerPassword, role: UserRole.OWNER }),
      users.create({ fullName: 'Demo Cashier', username: 'cashier', password: cashierPassword, role: UserRole.CASHIER }),
    ],
    ['username'],
  );

  const drinks = await categories.save(
    categories.create({ categoryName: 'Drinks', description: 'Cold and hot beverages.' }),
  ).catch(async () => categories.findOneByOrFail({ categoryName: 'Drinks' }));
  const snacks = await categories.save(
    categories.create({ categoryName: 'Snacks', description: 'Ready-to-eat snacks.' }),
  ).catch(async () => categories.findOneByOrFail({ categoryName: 'Snacks' }));

  const bottledWater = await products.findOneBy({ productName: 'Bottled Water' });
  if (!bottledWater) {
    await products.save(
      products.create({
        categoryId: drinks.id,
        productName: 'Bottled Water',
        price: '20.00',
        stockQuantity: 35,
        lowStockLevel: 5,
      }),
    );
  }

  const chips = await products.findOneBy({ productName: 'Potato Chips' });
  if (!chips) {
    await products.save(
      products.create({
        categoryId: snacks.id,
        productName: 'Potato Chips',
        price: '35.00',
        stockQuantity: 25,
        lowStockLevel: 5,
      }),
    );
  }

  console.log('SimplePOS seed completed. Demo accounts: owner/Owner@123 and cashier/Cashier@123');
  await dataSource.destroy();
}

seed().catch(async (error) => {
  console.error(error);
  process.exitCode = 1;
});
