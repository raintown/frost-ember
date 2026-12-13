// Mô phỏng: 1 human đứng yên + 5 bot, không Ping. Chạy với FE_TIMESCALE=8 cho server.
import { Client } from 'colyseus.js';
const main = async () => {
  const r: any = await new Client('ws://localhost:2567').create('game', { name: 'Idle' });
  r.onMessage('fx', () => {}); r.onMessage('emote', () => {}); r.onMessage('summary', (m: any) => { console.log('SUMMARY', m.result, m.t); m.rows.forEach((x: any) => console.log(' ', x.name.padEnd(8), 'wood', x.wood, 'thaw', x.thaw, 'kills', x.kills, 'soups', x.soups, '|', x.title || '-', '| shards', x.shards)); }); await new Promise(x => setTimeout(x, 300)); r.send('start');
  let last = -1;
  while (true) {
    await new Promise(x => setTimeout(x, 1000));
    const s = r.state; if (!s.players) continue;
    const t = Math.floor(s.t / 30);
    if (t !== last || s.status === 'over') {
      last = t; let fz = 0, torch = 0; s.players.forEach((p: any) => { if (p.frozen) fz++; if (p.torch > 0) torch++; });
      let kills = 0; s.players.forEach((p: any) => kills += p.kills);
      console.log(`t=${s.t.toFixed(0)}s fire=${s.fire.toFixed(0)} enemies=${s.enemies.size} frozen=${fz} torches=${torch} kills=${kills} pot=${s.potIng}/${s.potReady ? 'R' : s.potCook > 0 ? 'C' : '-'}`);
    }
    if (s.status === 'over') { console.log('RESULT', s.result); await new Promise(x => setTimeout(x, 500)); process.exit(0); }
  }
};
main();
