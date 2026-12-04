// =====================================================================
// server/src/index.js  --  START HERE (the server's front door)
// =====================================================================
// MAIN IDEA: this tiny file starts a web server and says
// "anything that begins with /api goes to routes.js".

import express from 'express';
import routes from './routes.js';

const app = express();
const port = Number(process.env.PORT || 3001);

app.disable('x-powered-by'); // don't advertise "Express" to strangers
app.use(express.json({ limit: '100kb' })); // read JSON bodies, but refuse huge ones
app.use('/api', routes); // all data doors live under /api

app.listen(port, () => {
  console.log(`Micro-task planner API listening on :${port}`);
});
