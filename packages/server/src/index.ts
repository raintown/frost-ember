import { Server } from 'colyseus';
import { GameRoom } from './GameRoom';
import { startReporter } from './metrics';

const gameServer = new Server();
gameServer.define('game', GameRoom);  // phòng riêng: mã 4 ký tự, host bấm Start
gameServer.define('quick', GameRoom); // Quick Play: phòng công khai, đếm ngược 5s rồi khóa
const port = Number(process.env.PORT) || 2567;
gameServer.listen(port).then(() => console.log(`Frost & Ember server :${port}`));
if (process.env.FE_METRICS) startReporter();
