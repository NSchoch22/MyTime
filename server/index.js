const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const db = require('./db');
const { router: authRouter, requireAuth } = require('./auth');

const app = express();
app.use(cors({ origin: 'http://localhost:5173', credentials: true }));
app.use(cookieParser());
app.use(express.json());

// Public routes: sign up, log in, log out
app.use('/api/auth', authRouter);

// Everything below this line requires a logged-in user.
// requireAuth sets req.user, so routes can use req.user.id.
app.use('/api', requireAuth);

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const cleanPriority = (p) =>
  [0, 1, 2, 3].includes(Number(p)) ? Number(p) : 0;

// Returns a category id this user owns, null for "no category",
// or undefined if the id is invalid (so the route can reject it)
function ownedCategoryId(userId, raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  const cat = db
    .prepare('SELECT id FROM categories WHERE id = ? AND user_id = ?')
    .get(raw, userId);
  return cat ? cat.id : undefined;
}
// ---------- Lists ----------

app.get('/api/lists', (req, res) => {
  res.json(
    db.prepare('SELECT * FROM lists WHERE user_id = ?').all(req.user.id)
  );
});

app.post('/api/lists', (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!name) return res.sendStatus(400);

  const categoryId = ownedCategoryId(req.user.id, req.body.category_id);
  if (categoryId === undefined) return res.sendStatus(400);

  const info = db
    .prepare('INSERT INTO lists (user_id, name, category_id) VALUES (?, ?, ?)')
    .run(req.user.id, name, categoryId);
  res
    .status(201)
    .json({ id: Number(info.lastInsertRowid), name, category_id: categoryId });
});

app.patch('/api/lists/:id', (req, res) => {
  const list = db
    .prepare('SELECT id FROM lists WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  if (!list) return res.sendStatus(404);

  if (req.body.category_id !== undefined) {
    const categoryId = ownedCategoryId(req.user.id, req.body.category_id);
    if (categoryId === undefined) return res.sendStatus(400);
    db.prepare('UPDATE lists SET category_id = ? WHERE id = ?')
      .run(categoryId, list.id);
  }

  res.sendStatus(204);
});

app.delete('/api/lists/:id', (req, res) => {
  const list = db
    .prepare('SELECT id FROM lists WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  if (!list) return res.sendStatus(404);
  db.prepare('DELETE FROM tasks WHERE list_id = ?').run(list.id);
  db.prepare('DELETE FROM lists WHERE id = ?').run(list.id);
  res.sendStatus(204);
});

app.post('/api/lists/:id/reset', (req, res) => {
  db.prepare(`
    UPDATE tasks SET is_done = 0
    WHERE list_id = ? AND list_id IN (SELECT id FROM lists WHERE user_id = ?)
  `).run(req.params.id, req.user.id);
  res.sendStatus(204);
});

app.delete('/api/lists/:id/completed', (req, res) => {
  db.prepare(`
    DELETE FROM tasks
    WHERE list_id = ? AND is_done = 1
      AND list_id IN (SELECT id FROM lists WHERE user_id = ?)
  `).run(req.params.id, req.user.id);
  res.sendStatus(204);
});

// ---------- Categories ----------

app.get('/api/categories', (req, res) => {
  res.json(
    db
      .prepare(
        'SELECT * FROM categories WHERE user_id = ? ORDER BY name COLLATE NOCASE'
      )
      .all(req.user.id)
  );
});

app.post('/api/categories', (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!name) return res.sendStatus(400);
  const info = db
    .prepare('INSERT INTO categories (user_id, name) VALUES (?, ?)')
    .run(req.user.id, name);
  res.status(201).json({ id: Number(info.lastInsertRowid), name });
});

app.delete('/api/categories/:id', (req, res) => {
  const cat = db
    .prepare('SELECT id FROM categories WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  if (!cat) return res.sendStatus(404);
  // Lists inside are kept: they move back to "no category"
  db.prepare('UPDATE lists SET category_id = NULL WHERE category_id = ?')
    .run(cat.id);
  db.prepare('DELETE FROM categories WHERE id = ?').run(cat.id);
  res.sendStatus(204);
});

app.patch('/api/categories/:id', (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!name) return res.sendStatus(400);
  const info = db
    .prepare('UPDATE categories SET name = ? WHERE id = ? AND user_id = ?')
    .run(name, req.params.id, req.user.id);
  if (info.changes === 0) return res.sendStatus(404);
  res.sendStatus(204);
});

// ---------- Tasks ----------

app.get('/api/lists/:id/tasks', (req, res) => {
  res.json(
    db.prepare(`
      SELECT t.* FROM tasks t JOIN lists l ON l.id = t.list_id
      WHERE l.id = ? AND l.user_id = ?
    `).all(req.params.id, req.user.id)
  );
});

app.post('/api/lists/:id/tasks', (req, res) => {
  const list = db
    .prepare('SELECT id FROM lists WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  if (!list) return res.sendStatus(404);

  const text = String(req.body.text || '').trim();
  if (!text) return res.sendStatus(400);

  const due = DATE_RE.test(req.body.due_date || '') ? req.body.due_date : null;

  const info = db
    .prepare(
      'INSERT INTO tasks (list_id, text, due_date, priority) VALUES (?, ?, ?, ?)'
    )
    .run(list.id, text, due, cleanPriority(req.body.priority));
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

app.patch('/api/tasks/:id', (req, res) => {
  const { is_done, text, due_date, priority } = req.body;
  const owned = 'list_id IN (SELECT id FROM lists WHERE user_id = ?)';

  if (text !== undefined) {
    const trimmed = String(text).trim();
    if (!trimmed) return res.sendStatus(400);
    db.prepare(`UPDATE tasks SET text = ? WHERE id = ? AND ${owned}`)
      .run(trimmed, req.params.id, req.user.id);
  }

  if (is_done !== undefined) {
    db.prepare(`UPDATE tasks SET is_done = ? WHERE id = ? AND ${owned}`)
      .run(is_done ? 1 : 0, req.params.id, req.user.id);
  }

  if (due_date !== undefined) {
    const due = DATE_RE.test(due_date || '') ? due_date : null;
    db.prepare(`UPDATE tasks SET due_date = ? WHERE id = ? AND ${owned}`)
      .run(due, req.params.id, req.user.id);
  }

  if (priority !== undefined) {
    db.prepare(`UPDATE tasks SET priority = ? WHERE id = ? AND ${owned}`)
      .run(cleanPriority(priority), req.params.id, req.user.id);
  }

  res.sendStatus(204);
});

app.delete('/api/tasks/:id', (req, res) => {
  db.prepare(`
    DELETE FROM tasks
    WHERE id = ? AND list_id IN (SELECT id FROM lists WHERE user_id = ?)
  `).run(req.params.id, req.user.id);
  res.sendStatus(204);
});

app.get('/api/tasks/due', (req, res) => {
  const { from, to } = req.query;
  if (!DATE_RE.test(from || '') || !DATE_RE.test(to || '')) {
    return res.sendStatus(400);
  }
  res.json(
    db.prepare(`
      SELECT t.id, t.text, t.is_done, t.priority, t.due_date,
             l.id AS list_id, l.name AS list_name,
             c.id AS category_id, c.name AS category_name
      FROM tasks t
      JOIN lists l ON l.id = t.list_id
      LEFT JOIN categories c ON c.id = l.category_id
      WHERE l.user_id = ? AND t.due_date BETWEEN ? AND ?
      ORDER BY t.due_date, t.is_done, t.priority DESC, t.id
    `).all(req.user.id, from, to)
  );
});

app.listen(3001, () => console.log('API on http://localhost:3001'));