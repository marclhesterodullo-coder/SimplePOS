# SimplePOS Backend

SimplePOS is a backend prototype for a small retail store point-of-sale and inventory system. It follows the design prepared in Laboratory Activities 3–6 and the final project requirements.

## Technology stack

- NestJS and TypeScript
- TypeORM with MySQL
- JWT authentication, bcrypt password hashing, and role-based access control
- Postman collection for API testing

## Run locally

1. Install Node.js 20+ and MySQL 8+.
2. Start MySQL and create a database named `simple_pos`.
3. Copy `.env.example` to `.env` and set the database values and a private JWT secret.
4. Install dependencies: `npm install`.
5. Create demo records: `npm run seed`.
6. Start the API: `npm run start:dev`.

If the API reports `ECONNREFUSED` on port `3306`, MySQL is not running or the
`DB_HOST`/`DB_PORT` values in `.env` do not match your MySQL installation.

The API is available at `http://localhost:3000/api/v1`.

Demo accounts created by the seed script:

- Owner: `owner` / `Owner@123`
- Cashier: `cashier` / `Cashier@123`

These are development-only credentials. Change them before any real deployment.

## Main modules

- Authentication and users
- Categories
- Products and low-stock monitoring
- Sales and sale items with stock deduction and total recalculation

The complete endpoint list, database design, testing guide, and presentation notes are in the local project documentation. The Postman collection is in [`postman/SimplePOS.postman_collection.json`](postman/SimplePOS.postman_collection.json), and the SQL export is in [`database/simple_pos.sql`](database/simple_pos.sql).

## Security notes

Passwords are stored as bcrypt hashes, never as plain text. Routes require a JWT unless explicitly marked public. Role checks are applied to write operations, and request DTOs use class-validator.

## Academic submission reminders

Replace the GitHub and video placeholders in the documentation cover page, export the Postman collection after testing, record the required 5–10 minute walkthrough, and make at least five meaningful Git commits in your own repository.
