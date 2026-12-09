import { createServer } from './game.ts';
import { fileURLToPath } from 'node:url';
import { access } from 'node:fs/promises';

const game = fileURLToPath(new URL('../dist/stormglass.html', import.meta.url));
await access(game);
const server = createServer(game, process.env.LEADERBOARD_PATH || 'data/leaderboard.sqlite');
const port = Number(process.env.PORT || 2567);
await server.listen(port, process.env.HOST || '0.0.0.0');
console.log('Under One Pane listening on port ' + port);
