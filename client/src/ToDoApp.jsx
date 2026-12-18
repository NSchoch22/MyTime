import { useState, useEffect, useRef } from 'react';
import './App.css';
import Calendar, { categoryColor } from './Calendar.jsx';

const API = 'http://localhost:3001/api';

async function apiFetch(url, options = {}) {
  const res = await window.fetch(url, { credentials: 'include', ...options });
  if (res.status === 401) window.location.reload();
  return res;
}

const PRIORITIES = [
  [0, 'No priority'],
  [1, 'Low'],
  [2, 'Medium'],
  [3, 'High'],
];

export default function TodoApp({ user, onLogout }) {
  const [lists, setLists] = useState([]);
  const [activeListId, setActiveListId] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [newListName, setNewListName] = useState('');
  const [newTaskText, setNewTaskText] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');
  const [filter, setFilter] = useState('all');
  const [newTaskDue, setNewTaskDue] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState(0);
  const [sortBy, setSortBy] = useState('added');
  const [categories, setCategories] = useState([]);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newListCategory, setNewListCategory] = useState('');
  const [collapsed, setCollapsed] = useState({});
  const [editingCategoryId, setEditingCategoryId] = useState(null);
  const [editCategoryName, setEditCategoryName] = useState('');
  const categoryCancelledRef = useRef(false);
  const cancelledRef = useRef(false);

  // Load all lists when the page first opens
  useEffect(() => {
    loadLists();
    loadCategories();
  }, []);

  // Load tasks whenever the selected list changes
  useEffect(() => {
    if (activeListId) loadTasks(activeListId);
    else setTasks([]);
  }, [activeListId]);

  async function loadLists() {
    const res = await apiFetch(`${API}/lists`);
    const data = await res.json();
    setLists(data);
    if (data.length > 0 && !activeListId) setActiveListId(data[0].id);
  }

  async function loadTasks(listId) {
    const res = await apiFetch(`${API}/lists/${listId}/tasks`);
    setTasks(await res.json());
  }

  async function loadCategories() {
    const res = await apiFetch(`${API}/categories`);
    setCategories(await res.json());
  }

  async function addCategory(e) {
    e.preventDefault();
    const name = newCategoryName.trim();
    if (!name) return;
    await apiFetch(`${API}/categories`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    setNewCategoryName('');
    loadCategories();
  }

  async function deleteCategory(cat) {
    const ok = window.confirm(
      `Delete the category "${cat.name}"? Its lists will move to uncategorized.`
    );
    if (!ok) return;
    await apiFetch(`${API}/categories/${cat.id}`, { method: 'DELETE' });
    await Promise.all([loadCategories(), loadLists()]);
  }

  function startCategoryEdit(cat) {
    categoryCancelledRef.current = false;
    setEditingCategoryId(cat.id);
    setEditCategoryName(cat.name);
  }

  function cancelCategoryEdit() {
    categoryCancelledRef.current = true;
    setEditingCategoryId(null);
  }

  async function saveCategoryEdit() {
    if (categoryCancelledRef.current) {
      categoryCancelledRef.current = false;
      return;
    }
    const id = editingCategoryId;
    const name = editCategoryName.trim();
    setEditingCategoryId(null);
    if (!id || !name) return;
    await apiFetch(`${API}/categories/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    loadCategories();
  }

  async function moveList(value) {
    await apiFetch(`${API}/lists/${activeListId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category_id: value ? Number(value) : null }),
    });
    loadLists();
  }

  function openList(listId) {
    const list = lists.find((l) => l.id === listId);
    if (list && list.category_id) {
      setCollapsed((c) => ({ ...c, [list.category_id]: false }));
    }
    setActiveListId(listId);
  }

  async function addList(e) {
    e.preventDefault();
    const name = newListName.trim();
    if (!name) return;
    const category_id = newListCategory ? Number(newListCategory) : null;
    const res = await apiFetch(`${API}/lists`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, category_id }),
    });
    const created = await res.json();
    setNewListName('');
    if (category_id) setCollapsed((c) => ({ ...c, [category_id]: false }));
    await loadLists();
    setActiveListId(created.id);
  }

  async function addTask(e) {
    e.preventDefault();
    const text = newTaskText.trim();
    if (!text || !activeListId) return;
    await apiFetch(`${API}/lists/${activeListId}/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        due_date: newTaskDue,
        priority: newTaskPriority,
      }),
    });
    setNewTaskText('');
    setNewTaskDue('');
    setNewTaskPriority(0);
    loadTasks(activeListId);
  }

  async function toggleTask(task) {
    await apiFetch(`${API}/tasks/${task.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_done: !task.is_done }),
    });
    loadTasks(activeListId);
  }

  async function resetList() {
    await apiFetch(`${API}/lists/${activeListId}/reset`, { method: 'POST' });
    loadTasks(activeListId);
  }

  async function deleteTask(taskId) {
    await apiFetch(`${API}/tasks/${taskId}`, { method: 'DELETE' });
    loadTasks(activeListId);
  }

  async function deleteList() {
    if (!window.confirm(`Delete "${activeList.name}" and all its tasks?`)) return;
    await apiFetch(`${API}/lists/${activeListId}`, { method: 'DELETE' });
    const res = await apiFetch(`${API}/lists`);
    const data = await res.json();
    setLists(data);
    setActiveListId(data.length > 0 ? data[0].id : null);
  }

  async function clearCompleted() {
    await apiFetch(`${API}/lists/${activeListId}/completed`, { method: 'DELETE' });
    loadTasks(activeListId);
  }

  function startEdit(task) {
    cancelledRef.current = false;
    setEditingId(task.id);
    setEditText(task.text);
  }

  function cancelEdit() {
    cancelledRef.current = true;
    setEditingId(null);
  }

  async function saveEdit() {
    if (cancelledRef.current) {
      cancelledRef.current = false;
      return;
    }
    const id = editingId;
    const text = editText.trim();
    setEditingId(null);
    if (!id || !text) return;
    await apiFetch(`${API}/tasks/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });
    loadTasks(activeListId);
  }

  async function updateDue(task, value) {
    await apiFetch(`${API}/tasks/${task.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ due_date: value }),
    });
    loadTasks(activeListId);
  }

  async function updatePriority(task, value) {
    await apiFetch(`${API}/tasks/${task.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ priority: Number(value) }),
    });
    loadTasks(activeListId);
  }

  const activeList = lists.find((l) => l.id === activeListId);
  const doneCount = tasks.filter((t) => t.is_done).length;

  const visibleTasks = tasks
    .filter((t) => {
      if (filter === 'active') return !t.is_done;
      if (filter === 'done') return !!t.is_done;
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'priority') return b.priority - a.priority || a.id - b.id;
      if (sortBy === 'due') {
        return (
          (a.due_date || '9999').localeCompare(b.due_date || '9999') ||
          a.id - b.id
        );
      }
      return a.id - b.id;
    });

  const today = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD, local time
  const isOverdue = (task) =>
    task.due_date && task.due_date < today && !task.is_done;

  const uncategorized = lists.filter((l) => !l.category_id);

  const renderListButton = (list) => (
    <li key={list.id}>
      <button
        className={list.id === activeListId ? 'list-btn active' : 'list-btn'}
        onClick={() => setActiveListId(list.id)}
      >
        {list.name}
      </button>
    </li>
  );

  return (
    <div className="app">
      <aside className="sidebar">
        <h2>My Lists</h2>

        {categories.length > 0 && uncategorized.length > 0 && (
          <p className="group-label">Uncategorized</p>
        )}
        <ul>{uncategorized.map(renderListButton)}</ul>

        {categories.map((cat) => {
          const catLists = lists.filter((l) => l.category_id === cat.id);
          const isCollapsed = !!collapsed[cat.id];
          return (
            <section key={cat.id} className="category">
              <div className="category-head">
                {editingCategoryId === cat.id ? (
                  <input
                    className="category-edit"
                    autoFocus
                    value={editCategoryName}
                    onChange={(e) => setEditCategoryName(e.target.value)}
                    onBlur={saveCategoryEdit}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') saveCategoryEdit();
                      if (e.key === 'Escape') cancelCategoryEdit();
                    }}
                  />
                ) : (
                  <>
                    <button
                      className="category-toggle"
                      onClick={() =>
                        setCollapsed({ ...collapsed, [cat.id]: !isCollapsed })
                      }
                      aria-expanded={!isCollapsed}
                    >
                      <span>{isCollapsed ? '▸' : '▾'}</span>
                      <span
                        className="swatch"
                        style={{ background: categoryColor(cat.id) }}
                      />
                      <span onDoubleClick={() => startCategoryEdit(cat)}>{cat.name}</span>
                      <span className="count">{catLists.length}</span>
                    </button>
                    <button
                      className="category-action"
                      onClick={() => startCategoryEdit(cat)}
                      aria-label={`Rename category ${cat.name}`}
                    >
                      ✎
                    </button>
                    <button
                      className="category-delete"
                      onClick={() => deleteCategory(cat)}
                      aria-label={`Delete category ${cat.name}`}
                    >
                      ✕
                    </button>
                  </>
                )}
              </div>
              {!isCollapsed &&
                (catLists.length > 0 ? (
                  <ul>{catLists.map(renderListButton)}</ul>
                ) : (
                  <p className="category-empty">No lists yet.</p>
                ))}
            </section>
          );
        })}

        <form onSubmit={addList} className="inline-form stacked">
          <input
            value={newListName}
            onChange={(e) => setNewListName(e.target.value)}
            placeholder="New list name"
          />
          <select
            value={newListCategory}
            onChange={(e) => setNewListCategory(e.target.value)}
            aria-label="Category for the new list"
          >
            <option value="">No category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button type="submit">Add list</button>
        </form>

        <form onSubmit={addCategory} className="inline-form">
          <input
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            placeholder="New category"
          />
          <button type="submit">Add</button>
        </form>

        <div className="account">
          <div>{user.email}</div>
          <button onClick={onLogout}>Log out</button>
        </div>
      </aside>
      <div className="workspace">
        <main className="main">
          {!activeList ? (
            <p className="empty">Name a list in the sidebar to start your first one.</p>
          ) : (
            <>
              <div className="main-header">
                <h1>{activeList.name}</h1>
                <div className="header-actions">
                  <select
                    className="category-select"
                    value={activeList.category_id || ''}
                    onChange={(e) => moveList(e.target.value)}
                    aria-label="Category"
                  >
                    <option value="">No category</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <button onClick={clearCompleted} disabled={doneCount === 0}>
                    Clear completed
                  </button>
                  <button onClick={resetList} disabled={doneCount === 0}>
                    Reset list
                  </button>
                  <button onClick={deleteList} className="danger">Delete list</button>
                </div>
              </div>
              <p className="progress">
                {doneCount} of {tasks.length} done
              </p>
              <div className="progress-bar" aria-hidden="true">
                <div
                  className="progress-fill"
                  style={{
                    width: `${tasks.length ? (doneCount / tasks.length) * 100 : 0}%`,
                  }}
                />
              </div>

              <div className="filters">
                {[
                  ['all', 'All'],
                  ['active', 'Active'],
                  ['done', 'Done'],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    className={filter === value ? 'filter-btn active' : 'filter-btn'}
                    onClick={() => setFilter(value)}
                  >
                    {label}
                  </button>

                ))}
                <select
                  className="sort-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  aria-label="Sort tasks"
                >
                  <option value="added">Sort: order added</option>
                  <option value="priority">Sort: priority</option>
                  <option value="due">Sort: due date</option>
                </select>
              </div>

              <form onSubmit={addTask} className="inline-form">
                <input
                  value={newTaskText}
                  onChange={(e) => setNewTaskText(e.target.value)}
                  placeholder="Add a task"
                />
                <input
                  type="date"
                  value={newTaskDue}
                  onChange={(e) => setNewTaskDue(e.target.value)}
                />
                <select
                  value={newTaskPriority}
                  onChange={(e) => setNewTaskPriority(Number(e.target.value))}
                  aria-label="Priority"
                >
                  {PRIORITIES.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
                <button type="submit">Add</button>
              </form>

              <ul className="tasks">
                {visibleTasks.map((task) => (
                  <li
                    key={task.id}
                    className={`p-${task.priority} ${task.is_done ? 'done' : ''} ${isOverdue(task) ? 'overdue' : ''
                      }`}
                  >
                    {editingId === task.id ? (
                      <input
                        className="edit-input"
                        autoFocus
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        onBlur={saveEdit}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') saveEdit();
                          if (e.key === 'Escape') cancelEdit();
                        }}
                      />
                    ) : (
                      <label>
                        <input
                          type="checkbox"
                          checked={!!task.is_done}
                          onChange={() => toggleTask(task)}
                        />
                        <span onDoubleClick={() => startEdit(task)}>{task.text}</span>
                      </label>
                    )}
                    <select
                      className="priority-select"
                      value={task.priority}
                      onChange={(e) => updatePriority(task, e.target.value)}
                      aria-label="Priority"
                    >
                      {PRIORITIES.map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="date"
                      className="due-input"
                      value={task.due_date || ''}
                      onChange={(e) => updateDue(task, e.target.value)}
                      aria-label="Due date"
                    />
                    <button onClick={() => deleteTask(task.id)} aria-label="Delete task">
                      ✕
                    </button>
                  </li>
                ))}
                {tasks.length > 0 && visibleTasks.length === 0 && (
                  <p className="empty">No {filter} tasks.</p>
                )}
                {tasks.length === 0 && (
                  <p className="empty">Nothing here yet. Add your first task above.</p>
                )}
              </ul>
            </>
          )}
        </main>
        <div className="calendar-panel">
          <Calendar
            apiFetch={apiFetch}
            apiBase={API}
            tasks={tasks}
            lists={lists}
            onOpenList={openList}
            onTaskChanged={() => activeListId && loadTasks(activeListId)}
          />
        </div>
      </div>
    </div>
  );
}