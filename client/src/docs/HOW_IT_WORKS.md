# How the Micro-task Planner works

Short sentences. Big ideas. Read the yellow boxes first. If that is all you read, you still get it.

> ## MUST KNOW: the bare bones
> - **The app has 3 parts:** the **browser** (what you see), the **server** (a go-between), and the **database** (where tasks are kept for good).
> - **Two tabs decide where tasks go.** **Use database** saves to the database. **Session only** keeps tasks in the page and **never touches the database**.
> - **Delete in database mode = really deleted.** The app asks the database again and shows **only what the database still has**.
> - **The server checks everything again.** Never trust the browser alone.
> - **Limit: 10,000 tasks** in the database. The server says "no" after that.
> - **Nothing is stored in your browser** (no localStorage). Session tasks disappear when you reload.
> - **Download gives one simple .md file.**

---

## 1. The big picture

Think of a restaurant.

- **You** are the customer. You use the **browser**.
- **The waiter** is the **server**. You can't walk into the kitchen. You tell the waiter.
- **The kitchen** is the **database**. It makes and keeps the food (your tasks).

```
Browser  --->  Server  --->  Database (MongoDB)
 (React)      (Express)       (tasks live here)
```

**Why a waiter?** If the browser talked straight to the database, anyone could read or wreck your data. The server is the guard at the door.

## 2. The two tabs

At the top you see two tabs.

- **Use database**
  - **Reading:** the app asks the database for every saved task and shows them.
  - **Adding, editing, deleting:** each one happens in the database first.
  - **Another browser?** Click **Use database** there and the same tasks show up. They come from the database, not from your computer.
- **Session only**
  - Tasks live in a **variable inside the page**.
  - **The database is not contacted at all.** Not for adding. Not for editing. Not for deleting.
  - Reload the page and they are **gone**.

The app **starts in Session only**. It only talks to the database after **you** click **Use database**.

> ## REMEMBER
> **The tab is the switch.** One switch, two places. Tasks are never saved to both at once.

Switching tabs never copies anything by itself. If you made tasks in Session only, the **Settings** button (in database mode) offers a **Copy to database** button. **You** press it. It never happens on its own.

## 3. What happens when you delete a task

In **Use database** mode, you click delete twice (the second click means "yes, really").

1. The browser sends a message: `DELETE /api/tasks/abc123`.
2. The server removes that task **and its micro-steps** from MongoDB.
3. The browser asks the database: "Give me all tasks."
4. The screen shows **exactly that answer**.

So the task vanishes **because the database no longer has it**. The screen never guesses.

**You do not need a special "tell the database" button.** The delete click **is** the message.

The bar above the tasks gives a **receipt**, like: "Task deleted. The database confirmed it at 3:42 PM." It also shows how many tasks are now stored.

### Check it yourself (this is how real developers think)

- Press **F12** in your browser, open the **Network** tab, then delete a task. You will see the `DELETE` message go out.
- Open the app in **a second browser**, click **Use database**. The deleted task is not there.
- Ask MongoDB directly. In a terminal, run this:

```
docker compose exec mongo mongosh microtask_planner --eval "db.tasks.countDocuments()"
```

> ## MUST KNOW
> **Don't just believe the screen. Check the source.** The database is the source of truth. The screen is a picture of it.

## 4. Adding and editing

The path is the same every time:

1. **You click Save.**
2. **The browser checks the form** (a title is needed, dates make sense). You see red messages right away.
3. **The browser sends it** to the server.
4. **The server checks again.** Same rulebook, new check.
5. **MongoDB saves it.**
6. **The browser re-reads the database** and shows the result.

**Why check twice?** The browser can be tricked or broken. The server is the last guard. **Never trust only the browser.**

Both checks use **one shared file**, `shared/rules.js`. Write a rule once and it works in both places.

## 5. The limit

The database holds at most **10,000 tasks**. One task holds at most **100 micro-steps**.

- The **server** counts what is really stored. If it is full, it answers "limit reached".
- Session mode follows the same limits, so both tabs behave alike.
- The counter at the top shows, for example, "12 of 10,000 tasks". It turns red near the limit.
- To change a limit, edit **one number** at the top of `shared/rules.js`.

## 6. Downloading

**Download** makes **one simple `.md` file** (Markdown). It is plain text with easy marks:

- `## Title` makes a heading.
- `- item` makes a bullet.
- `**word**` makes bold.

You can open it in any text editor. It is built **inside your browser** and is not uploaded anywhere. The file says whether the tasks came from the **database** or the **session**.

## 7. Where things live

```
shared/rules.js          the rulebook (browser AND server use it)
server/src/index.js      starts the server
server/src/routes.js     the doors: read, add, edit, delete
server/src/db.js         the connection to MongoDB
client/src/App.jsx       the main screen
client/src/lib/useTasks.js    the brain: which tab, which tasks
client/src/lib/api.js         browser -> server messages
client/src/lib/memoryStore.js "Session only" storage
client/src/lib/exporters.js   makes the .md file
client/src/components/        the pieces you see
client/src/styles/            the look (SCSS)
```

**Start reading at** `useTasks.js`. It is the heart of the app, and the comments walk you through it.

## 8. How to get better at this

These habits matter more than any one trick.

- **Change one thing at a time.** Then run it. If it breaks, you know what caused it.
- **Read the error message slowly.** It usually tells you the file and the line.
- **Use `console.log`.** Print a value to see what it really is. Open the Console with **F12**.
- **Use the Network tab.** It shows every message between browser and server. It is the best way to learn how apps talk.
- **Give things clear names.** `removeTask` is better than `rt`. Future you will say thanks.
- **Keep functions small.** One function, one job.
- **Don't save what you can calculate.** "Percent done" is worked out from the micro-steps. It is never stored, so it can't go out of date.
- **Check inputs on the server.** Always.
- **Test the boring cases.** What if the title is empty? What if the database is off? What if two browsers are open?

### Try these upgrades

1. **Easy:** change `MAX_TASKS` to 50 and try to add a 51st task. Read the message you get.
2. **Medium:** add a **tags** field. You will touch `rules.js`, the form, the card, and the `.md` export. That tour teaches you how all the parts connect.
3. **Harder:** add **import**, so a downloaded `.md` file can be loaded back in.
4. **Harder:** add **logins**, so each person sees only their own tasks. This app has none on purpose, so keep it on your own computer.

## 9. Words to know

- **Browser:** the app you are looking at.
- **Server:** a program that answers messages from the browser.
- **Database:** an organized place where data is kept even after you close everything.
- **Collection:** one "drawer" in MongoDB. This app has two: `tasks` and `subtasks`.
- **Document:** one "folder" in a drawer. One task is one document.
- **CRUD:** **C**reate, **R**ead, **U**pdate, **D**elete. The four things you do with data.
- **API:** the list of messages a server understands.
- **Validation:** checking that input makes sense.
- **State:** what a React component remembers right now.
- **Component:** a reusable piece of screen, written as a function.

> ## MUST KNOW: five rules to keep for life
> 1. **Never trust the browser.** Check again on the server.
> 2. **The database is the truth.** The screen is just a picture.
> 3. **Don't store what you can calculate.**
> 4. **Change one thing, then test.**
> 5. **When stuck, look at the Network tab and the Console.**
