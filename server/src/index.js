import { initDb } from './db.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT) || 3001;
const db = initDb();
const app = createApp(db);

app.listen(PORT, () => {
  console.log(`Serveur Gestion de Stock démarré sur http://localhost:${PORT}`);
});
