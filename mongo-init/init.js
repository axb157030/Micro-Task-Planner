// Runs ONCE, the first time the MongoDB container starts with an empty data volume.
// It creates the database and both collections so the app works immediately.
// (If you wipe the volume, this runs again. The app can also create them for you.)
/*
init.js is run automatically by the official MongoDB Docker image—not called from your app code. In docker-compose.yml, ./mongo-init is mounted at /docker-entrypoint-initdb.d, where MongoDB’s entrypoint looks for initialization scripts.

It runs on the first start with an empty database volume. 
Since Compose persists data in planner-data, 
later restarts reuse the existing database and skip the script. 
To run it again, stop the stack and remove the volume with docker compose down -v, 
then start it again. That deletes the stored tasks, too.
*/

const dbName = process.env.MONGO_INITDB_DATABASE || 'microtask_planner';
const planner = db.getSiblingDB(dbName);

planner.createCollection('tasks', {
  validator: { $jsonSchema: { bsonType: 'object', required: ['title'], properties: { title: { bsonType: 'string' } } } },
});
planner.createCollection('subtasks', {
  validator: {
    $jsonSchema: { bsonType: 'object', required: ['title', 'taskId'], properties: { title: { bsonType: 'string' }, taskId: { bsonType: 'string' } } },
  },
});

planner.tasks.createIndex({ createdAt: 1 });
planner.subtasks.createIndex({ taskId: 1, createdAt: 1 });

print(`micro-task planner: created collections in "${dbName}"`);
