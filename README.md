# ToDoApp
A simple project-management-style to-do list. Create lists, add tasks, check them off, and reset a list to reuse it. Data is saved in a local database, so it persists between sessions.

> **Status:** early development. Create an account to get your own private lists. Everything runs locally, and each machine keeps its own database.

## Features

- Create and delete lists
- Add tasks to a list
- Check tasks off (with a progress count)
- Edit a task by double-clicking its text
- Delete individual tasks
- Filter tasks by all, active, or done
- Set due dates with overdue tasks highlighted in red
- Assign tasks priorities (low, medium, high) with color-coded edges
- Sort tasks by order added, priority, or due date
- Sign up, sign in, log out of your account
- Each account sees only its lists and tasks
- Group lists into categories (folders) that collapse and expand
- Move a list between categories, or out of one
- Calendar view of due dates, colored by category
- **Clear completed** removes checked tasks
- **Reset list** unchecks everything so the list can be reused
- **Delete list** deletes the entire list and its contents

## Tech stack

- **Front end:** React + Vite (`client/`)
- **Back end:** Node.js + Express (`server/`)
- **Database:** SQLite via `better-sqlite3` (a single file, `todo.db`)
- **Auth:** bcrypt-hashed passwords and cookie-based sessions

## Prerequisites

- [Node.js](https://nodejs.org) (LTS version recommended)

Check your install:

```bash
node -v  ##Should print "v26.14.0"
npm -v   ##Should print "v11.21.3"
```

## Setup

1. Clone the repo and enter it:

   ```bash
   git clone https://github.com/NSchoch22/ToDoApp.git
   cd ToDoApp
   ```

2. Install the back end's packages:

   ```bash
   cd server
   npm install
   cd ..
   ```

3. Install the front end's packages:

   ```bash
   cd client
   npm install
   cd ..
   ```

If npm warns that `better-sqlite3` has install scripts that aren't approved, run this from the `server` folder, then try again:

```bash
npm install-scripts approve better-sqlite3
npm rebuild better-sqlite3
```

## Running the app

You need two terminals open at the same time.

**Terminal 1: back end** (run from the repo root)

```bash
node server/index.js
```

You should see `API on http://localhost:3001`.

**Terminal 2: front end**

```bash
cd client
npm run dev
```

Open the address it prints, usually `http://localhost:5173`.

Stop either one with `Ctrl+C`. After changing any file in `server/`, stop and restart the back end so it picks up the change (or run it with `node --watch server/index.js` to restart automatically). The front end reloads on its own.

## Project structure

```
.
├── client/                React front end (Vite)
│   └── src/
│       ├── App.jsx        Front door: Shows login or to do screen
│       |── App.css        Styles
│       ├──ToDoApp.jsx     Main UI and logic
│       └──AuthForm.jsx    Login and sign up form
├── server/                Express API and database
│   ├── index.js           API routes
│   |── db.js              Database setup and tables
│   └── auth.js            Sign up, log in sessions.
├── .gitignore
└── README.md
```

## API overview

Routes under `/api/auth` are public. Every other route requires a logged-in session and only touches the current user's data.

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/api/lists` | Get all lists |
| POST | `/api/lists` | Create a list |
| DELETE | `/api/lists/:id` | Delete a list and its tasks |
| GET | `/api/lists/:id/tasks` | Get a list's tasks |
| POST | `/api/lists/:id/tasks` | Add a task |
| POST | `/api/lists/:id/reset` | Uncheck every task in a list |
| DELETE | `/api/lists/:id/completed` | Delete checked tasks in a list |
| GET | `/api/categories` | Get all categories |
| POST | `/api/categories` | Create a category |
| DELETE | `/api/categories/:id` | Delete a category (its lists become uncategorized) |
| PATCH | `/api/categories/:id` | Rename a category |
| PATCH | `/api/lists/:id` | Move a list to a different category |
| PATCH | `/api/tasks/:id` | Check/uncheck a task or edit its text |
| DELETE | `/api/tasks/:id` | Delete a task |
| POST | `/api/auth/signup` | Create an account and log in |
| POST | `/api/auth/login` | Log in |
| POST | `/api/auth/logout` | Log out |
| GET | `/api/auth/me` | Get the current user |
| GET | `/api/tasks/due?from=&to=` | Get tasks due in a date range, with their list and category |

## Notes

- The database file `todo.db` is created automatically on first run and is not committed to Git, so each machine starts with its own empty data.
- Open the app at http://localhost:5173 (not 127.0.0.1), because the server only trusts that exact address.

## Roadmap

- [X] Filters (all / active / done)
- [X] Due dates
- [X] Task priorities
- [X] User accounts (sign up, log in, private lists)
- [X] Categories for lists
- [ ] Deployment