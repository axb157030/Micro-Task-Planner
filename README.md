# Micro-task Planner

A notebook-style planner for scheduling **micro-tasks inside bigger daily tasks**. Built with React, SCSS and HTML. Tasks can be saved to a **local MongoDB** (one Docker command) when you choose the **Use database** tab, or kept in the page only (**Session only**). Everything is free and local: no accounts, no paid services, no third-party APIs, no fonts or scripts loaded from the internet.

---

## Quick start

You need [Docker](https://docs.docker.com/get-docker/) (with Compose). Nothing else.

```bash
docker compose up --build
```

Then open **http://localhost:8080**.

The first start downloads the official `mongo` image (free, no login), builds the app, and creates the database **with the `tasks` and `subtasks` collections already set up** (`mongo-init/init.js`). Your data lives in a Docker volume called `planner-data`, so it survives restarts.

```bash
docker compose down        # stop (data is kept)
docker compose down -v     # stop AND erase all tasks
```

Optional settings (ports, database and collection names) are in `.env.example`: copy it to `.env` if you want to change anything. None of it is secret.

### Run without Docker (for development)

You need Node 20+ and a MongoDB on `localhost:27017` (for example `docker compose up mongo`).

```bash
# terminal 1: API
cd server && npm install && npm start
# terminal 2: client
cd client && npm install && npm run dev      # http://localhost:5173
```

---

## What it does

**Tasks and micro-steps**
- Make a task, then break it into **micro-steps** (subtasks). You can add micro-steps *before* the task card exists, right in the "New task" form, or add them later from the card.
- Every task and micro-step has: name, description, notes, priority, start date, due date, and a creation date (shown as "Added …" and saved).
- **Only the title is required.** Dates are optional.
- Tick, edit and delete tasks and micro-steps. Deleting asks for a second click so nothing vanishes by accident.
- A task **with** micro-steps shows an animated progress ring (percent of micro-steps done, with a little check-and-sparkle burst at 100%). A task **without** micro-steps has a plain tick box.

**Priority**: pick **words** (low, medium, high, urgent) or **numbers** (1 to 5, where 5 is highest), per item.

**Backup task (Plan B)**: any task or micro-step can carry a backup. It sits quietly under the item and lights up with a "use this" flag when the main item is overdue and not done.

**Three views**
- **Week**: a CSS-grid calendar week. Each day holds its tasks with their micro-steps nested inside. Tasks without dates wait in an "Anytime" tray.
- **Deck**: a fanned deck where every card is fully visible from the start (slightly tilted, straightens on hover).
- **Board**: Kanban columns: To do, In progress, Done.
- Order by **due date**, **as added (insertion order)**, or **priority**.

**Dates (the rules you asked for)**
- Year, month, day, hour and minute are separate fields that unlock in order: **day needs month, month needs year, hour needs day, minute needs hour.** Clearing a field clears the ones after it.
- Anything you leave blank takes the default: **today's date at 6:00 AM**. The form shows a live preview of exactly what will be saved. "Today 6:00" fills it in one click.
- **Start must be before due**: they can't match or overlap.
- A micro-step must fit **inside its parent task's window**: it can't start before the task starts or be due after the task is due. If you shrink a task's dates so an existing micro-step no longer fits, the change is refused and the micro-step is named.
- **Avoid overlaps** (toolbar checkbox, off by default): when on, tasks can't overlap other tasks, and micro-steps can't overlap their siblings. Only items that have both a start and a due date are compared.

**Downloading**
- **Download** gives you **one simple `.md` (Markdown) file**: **everything** (default) or **a date range**. Any text editor opens it.
- The file says whether the tasks came from the **database** or the **session**.
- Downloading doesn't lock anything: the dialog lists what's included and you can still tick or delete tasks right there.

**Where tasks are kept: the two tabs under the title**
- **Use database**: tasks are read from MongoDB, and every add, edit, tick and delete is done **in MongoDB**. Open the app in another browser, click **Use database**, and the same tasks appear, because they come from the database.
- **Session only** (the app **starts here**): tasks live in the page's memory. **The database is never contacted**: no add, edit or delete reaches it. Reload and they're gone, so download first.
- **Delete is real.** In database mode, after every change the app **asks the database for the full list again** and shows only that. A bar above the tasks shows a **receipt** ("Task deleted. The database confirmed it at 3:42 PM") and the live count ("12 of 10,000 tasks"). There is no extra "tell the database" button: the delete click is the message.
- **Reload from database** re-reads it on demand. It also happens automatically when you return to the browser tab, so changes made in another browser show up.
- **Limits** (enforced by the server, and mirrored in session mode): **10,000 tasks** in the database and **100 micro-steps per task**. Change `MAX_TASKS` / `MAX_SUBTASKS_PER_TASK` at the top of `shared/rules.js`.
- Switching tabs never copies anything on its own. In database mode, **Settings → Copy to database** moves your session's tasks across when *you* press it.
- On first use the app **checks that the task collections exist**. If they don't, it tells you and offers **"Create them automatically"** (existing data is never touched).
- If your Mongo is on another port or uses other names, open **Settings** and enter the port, database name and collection names, then **Test and use**. Only local hosts are accepted.

**Learn how it works**: press **How it works** in the top bar, or read [`client/src/docs/HOW_IT_WORKS.md`](client/src/docs/HOW_IT_WORKS.md). It's written for beginners, with a "must know" box up front.

---

## Project layout

```
docker-compose.yml     mongo + api + web, one command
mongo-init/init.js     creates the database and collections on first start
shared/rules.js        the date / priority / validation rules (used by BOTH client and API)
server/                Express API → MongoDB
client/                React + SCSS app (served by nginx in Docker)
  src/lib/             data hook (useTasks), session store, .md export, date helpers
  src/components/      cards, views, forms, dialogs, the Use-database tab bar
  src/docs/            HOW_IT_WORKS.md (shown inside the app AND readable on its own)
  src/styles/          SCSS partials (tokens, notebook, controls, cards, views, modal, storage)
```

The same `shared/rules.js` checks run in the browser (instant feedback) and on the server (so the database can't be given bad data).

---

## Privacy and safety

- Nothing sensitive is in the repo: no keys, no passwords, no tokens. The MongoDB has **no login**, which is fine because Docker publishes its ports to `127.0.0.1` only (this computer, not your network) and the API/web containers talk to it over Docker's private network. **If you ever change the ports to be reachable from other machines, turn on MongoDB authentication first.**
- Tasks are never written to `localStorage`, cookies or IndexedDB.
- The app makes no requests to third parties. Fonts are your system's handwriting-style fonts (Segoe Print, Bradley Hand, Marker Felt…), with safe fallbacks.
- The API only connects to local hosts (`mongo`, `localhost`, `127.0.0.1`, `host.docker.internal`), validates every field, and limits request size.
- This is a **single-user local app**: there are no logins, and a connection change made in the Storage dialog applies to the whole running server.

### Deploying it

For a personal always-on setup, run the same `docker compose up -d --build` on a home server or small VPS and keep it behind your own VPN or a reverse proxy that adds login. Don't expose port 8080 or 27017 to the open internet as-is: the app itself has no accounts by design.

---

## Design inspirations

The look is my own: a ruled notebook page with a red margin line and spiral binding, washi-tape tabs on cards, and handwriting-style headings. Layout ideas come from general, well-known patterns:

- **Notebook paper**: ruled lines, margin line, spiral holes, taped index cards.
- **A fanned deck of cards**, kept fully legible: each card is slightly rotated but never covered by another.
- **Google Calendar–style week** columns for scheduling by day.
- **Kanban boards** for progress by status.

You pointed to three CodePen examples as inspiration. I couldn't open them while building this, so none of their code or exact styling is used, and I can't say which of their ideas overlap with mine. Here are the links as you gave them, for you to compare against:

- Deck of cards: https://codepen.io/vheuel/pen/mdOXbdJ
- https://codepen.io/Call_in/pen/eqPWoy (your link ran into the words "caught my eye", so I trimmed it to what looks like the pen ID; please check it)
- https://codepen.io/jh3y/pen/JZbKpp

If you reuse anything from those pens, check each pen's license and credit the authors.

Icons are [Feather icons](https://feathericons.com/) via `react-icons` (MIT licensed).

---

## Known limits

- No import yet: the `.md` download is for keeping and reading, not for loading back in.
- The 10,000-task limit is checked by counting before each add. That's exact for one person using the app, but two requests landing in the same instant could squeeze a task or two past it.
- The week view puts a task on its **start day** (or due day if it has no start), so a multi-day task appears once, not on every day.
- Recurring tasks aren't supported.
