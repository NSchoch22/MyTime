const Database = require('better-sqlite3');
const db = new Database('todo.db');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    email TEXT UNIQUE NOT NULL
  );
  CREATE TABLE IF NOT EXISTS lists (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    name TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY,
    list_id INTEGER NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
    text TEXT NOT NULL,
    is_done INTEGER NOT NULL DEFAULT 0
  );
`);

db.prepare('INSERT OR IGNORE INTO users (id, email) VALUES (1, ?)')
  .run('test@example.com');

  // Add due_date to tasks if it isn't there yet
const taskColumns = db.prepare('PRAGMA table_info(tasks)').all();
if (!taskColumns.some((c) => c.name === 'due_date')) {
  db.exec('ALTER TABLE tasks ADD COLUMN due_date TEXT');
}

// Add priority to tasks if it isn't there yet (0 none, 1 low, 2 medium, 3 high)
if (!taskColumns.some((c) => c.name === 'priority')) {
  db.exec('ALTER TABLE tasks ADD COLUMN priority INTEGER NOT NULL DEFAULT 0');
}

// Add password_hash to users if it isn't there yet
const userColumns = db.prepare('PRAGMA table_info(users)').all();
if (!userColumns.some((c) => c.name === 'password_hash')) {
  db.exec('ALTER TABLE users ADD COLUMN password_hash TEXT');
}

// Sessions: one row per logged-in browser
db.exec(`
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );
`);

// Categories: folders that group lists
db.exec(`
  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    name TEXT NOT NULL
  );
`);

// Lists can optionally belong to a category
const listColumns = db.prepare('PRAGMA table_info(lists)').all();
if (!listColumns.some((c) => c.name === 'category_id')) {
  db.exec(
    'ALTER TABLE lists ADD COLUMN category_id INTEGER REFERENCES categories(id)'
  );
}

module.exports = db;