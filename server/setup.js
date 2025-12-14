const { pool } = require('./db');

const createTables = async () => {
  try {
    console.log('Starting database schema setup...');

    // 1. Bảng Users (Phân quyền)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username VARCHAR(50) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        role VARCHAR(20) DEFAULT 'viewer'
      );
    `);

    // 2. Bảng Đơn vị (Units)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS units (
        id SERIAL PRIMARY KEY,
        name VARCHAR(50) UNIQUE NOT NULL
      );
    `);

    // 3. Bảng Phân loại (Categories)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS categories (
        id SERIAL PRIMARY KEY,
        name VARCHAR(50) UNIQUE NOT NULL,
        color_code VARCHAR(7) -- #RRGGBB
      );
    `);

    // 4. Bảng Chi tiêu (Expenses)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS expenses (
        id SERIAL PRIMARY KEY,
        description TEXT NOT NULL,
        category_id INT REFERENCES categories(id),
        unit_id INT REFERENCES units(id),
        quantity NUMERIC(10, 2) DEFAULT 1,
        price NUMERIC(15, 2) NOT NULL,
        date_added DATE DEFAULT CURRENT_DATE,
        created_by INT REFERENCES users(id)
      );
    `);

    console.log('Database schema setup complete!');
    process.exit(0);
  } catch (error) {
    console.error('Error during database setup:', error.message);
    process.exit(1);
  }
};

createTables();