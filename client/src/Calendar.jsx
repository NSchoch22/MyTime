import { useState, useEffect } from 'react';

const pad = (n) => String(n).padStart(2, '0');
const toISO = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// One color per category, picked by its id so it stays the same every time
const CATEGORY_COLORS = [
  '#3b78e7',
  '#e0731f',
  '#8a4fd1',
  '#d6409f',
  '#2b9ac9',
  '#b8860b',
  '#6a8f1f',
  '#d94f4f',
];
const NO_CATEGORY_COLOR = '#8b93a7';

export const categoryColor = (id) =>
  id ? CATEGORY_COLORS[id % CATEGORY_COLORS.length] : NO_CATEGORY_COLOR;

export default function Calendar({
  apiFetch,
  apiBase,
  tasks,
  lists,
  onOpenList,
  onTaskChanged,
}) {
  const todayISO = toISO(new Date());

  const [viewMonth, setViewMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selected, setSelected] = useState(todayISO);
  const [dueTasks, setDueTasks] = useState([]);
  const [refresh, setRefresh] = useState(0);

  // The grid always shows 6 weeks (42 days), starting on a Sunday
  const first = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1);
  const cells = Array.from(
    { length: 42 },
    (_, i) =>
      new Date(first.getFullYear(), first.getMonth(), 1 - first.getDay() + i)
  );
  const gridFrom = toISO(cells[0]);
  const gridTo = toISO(cells[41]);

  // Reload whenever the visible month, or any task or list, changes
  useEffect(() => {
    let ignore = false;
    (async () => {
      const res = await apiFetch(
        `${apiBase}/tasks/due?from=${gridFrom}&to=${gridTo}`
      );
      if (!res.ok || ignore) return;
      setDueTasks(await res.json());
    })();
    return () => {
      ignore = true;
    };
  }, [gridFrom, gridTo, tasks, lists, refresh]);

  // Group tasks by their due date
  const byDate = {};
  for (const t of dueTasks) (byDate[t.due_date] ||= []).push(t);

  // Legend: the categories that have open tasks in view
  const legend = [];
  const seen = new Set();
  for (const t of dueTasks) {
    if (t.is_done) continue;
    const key = t.category_id || 0;
    if (seen.has(key)) continue;
    seen.add(key);
    legend.push({
      key,
      name: t.category_name || 'No category',
      color: categoryColor(t.category_id),
    });
  }
  legend.sort((a, b) => a.name.localeCompare(b.name));

  function shiftMonth(delta) {
    const next = new Date(
      viewMonth.getFullYear(),
      viewMonth.getMonth() + delta,
      1
    );
    setViewMonth(next);
    const now = new Date();
    const isCurrent =
      next.getFullYear() === now.getFullYear() &&
      next.getMonth() === now.getMonth();
    setSelected(isCurrent ? todayISO : toISO(next));
  }

  function goToday() {
    const d = new Date();
    setViewMonth(new Date(d.getFullYear(), d.getMonth(), 1));
    setSelected(todayISO);
  }

  async function toggle(task) {
    await apiFetch(`${apiBase}/tasks/${task.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_done: !task.is_done }),
    });
    setRefresh((n) => n + 1);
    onTaskChanged();
  }

  const title = viewMonth.toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });
  const selectedTasks = byDate[selected] || [];
  const selectedLabel = new Date(`${selected}T00:00:00`).toLocaleDateString(
    undefined,
    { weekday: 'long', month: 'long', day: 'numeric' }
  );

  return (
    <div className="cal">
      <div className="cal-head">
        <h2 className="cal-title">{title}</h2>
        <button className="cal-nav" onClick={goToday}>
          Today
        </button>
        <button
          className="cal-nav"
          onClick={() => shiftMonth(-1)}
          aria-label="Previous month"
        >
          ‹
        </button>
        <button
          className="cal-nav"
          onClick={() => shiftMonth(1)}
          aria-label="Next month"
        >
          ›
        </button>
      </div>

      <div className="cal-grid">
        {WEEKDAYS.map((d) => (
          <div key={d} className="cal-weekday">
            {d}
          </div>
        ))}

        {cells.map((d) => {
          const iso = toISO(d);
          const dayTasks = byDate[iso] || [];
          const open = dayTasks.filter((t) => !t.is_done);
          const colors = [
            ...new Set(open.map((t) => categoryColor(t.category_id))),
          ].slice(0, 4);
          const classes = [
            'cal-day',
            d.getMonth() !== viewMonth.getMonth() && 'outside',
            iso === todayISO && 'today',
            iso === selected && 'selected',
            open.length > 0 && iso < todayISO && 'overdue',
          ]
            .filter(Boolean)
            .join(' ');
          const label = `${d.toLocaleDateString(undefined, {
            month: 'long',
            day: 'numeric',
          })}, ${open.length} open ${open.length === 1 ? 'task' : 'tasks'}`;

          return (
            <button
              key={iso}
              className={classes}
              onClick={() => setSelected(iso)}
              aria-label={label}
              aria-pressed={iso === selected}
            >
              <span className="cal-num">{d.getDate()}</span>
              {dayTasks.length > 0 && (
                <span className="cal-count">
                  {open.length > 0 ? open.length : '✓'}
                </span>
              )}
              <span className="cal-dots">
                {colors.map((c) => (
                  <i key={c} style={{ background: c }} />
                ))}
              </span>
            </button>
          );
        })}
      </div>

      {legend.length > 0 && (
        <div className="cal-legend">
          {legend.map((item) => (
            <span key={item.key}>
              <i style={{ background: item.color }} />
              {item.name}
            </span>
          ))}
        </div>
      )}

      <section className="cal-detail">
        <h3>{selectedLabel}</h3>
        {selectedTasks.length === 0 ? (
          <p className="cal-empty">Nothing due.</p>
        ) : (
          <ul className="cal-tasks">
            {selectedTasks.map((t) => (
              <li
                key={t.id}
                className={`p-${t.priority} ${t.is_done ? 'done' : ''}`}
              >
                <input
                  type="checkbox"
                  checked={!!t.is_done}
                  onChange={() => toggle(t)}
                  aria-label={`Mark "${t.text}" as done`}
                />
                <div className="cal-task">
                  <span className="cal-task-text">{t.text}</span>
                  <button
                    className="cal-list-link"
                    onClick={() => onOpenList(t.list_id)}
                  >
                    <i style={{ background: categoryColor(t.category_id) }} />
                    {t.category_name ? `${t.category_name} · ` : ''}
                    {t.list_name}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}