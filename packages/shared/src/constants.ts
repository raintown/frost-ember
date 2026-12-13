// Toàn bộ thông số cân bằng (Spec Phần 3). Dùng chung client + server.
export const C = {
  WORLD: 1600, HEARTH: { x: 800, y: 800 },
  WIN_TIME: 480, MAX_PLAYERS: 6,
  FIRE: { start: 70, max: 100, rMin: 80, rMax: 260 },
  BODY: { max: 100, warmGain: 10, thawTime: 2 },
  STAMINA: { max: 100, sprintDrain: 25, regen: 15, sprintMul: 1.4 },
  SPEED: 160, HEAVY_MUL: 0.8, INV_SLOTS: 2,
  TREE: { chopTime: 1.8, wood: 2, resinChance: 0.25, resinChanceLate: 0.4 },
  BUSH: { time: 1.5, respawn: 20, count: 8 },
  SOUP: { capacity: 2, cookTime: 5, stamina: 100, temp: 50, buff: 25 },
  FX: { wood: 15, resin: 30 },
} as const;

export interface PhaseDef {
  name: string; start: number; end: number;
  fireDrain: number; tempDrain: number; treeRespawn: number; maxTrees: number; bpm: number;
}
export const PHASES: PhaseDef[] = [
  { name: 'Hoàng Hôn', start: 0,   end: 120, fireDrain: 1.2, tempDrain: 2.5, treeRespawn: 20, maxTrees: 12, bpm: 75 },
  { name: 'Đêm Xuống', start: 120, end: 270, fireDrain: 2.0, tempDrain: 3.5, treeRespawn: 25, maxTrees: 10, bpm: 90 },
  { name: 'Bão Tuyết', start: 270, end: 390, fireDrain: 3.0, tempDrain: 5.0, treeRespawn: 30, maxTrees: 8,  bpm: 110 },
  { name: 'Cực Đại',   start: 390, end: 480, fireDrain: 4.2, tempDrain: 6.5, treeRespawn: 35, maxTrees: 6,  bpm: 130 },
];
export const phaseAt = (t: number): PhaseDef =>
  PHASES.find(p => t >= p.start && t < p.end) ?? PHASES[PHASES.length - 1];

export const SKINS: { id: string; name: string; price: number }[] = [
  { id: 'explorer', name: 'Nhà thám hiểm', price: 0 }, { id: 'ember_robot', name: 'Người máy lửa', price: 100 },
  { id: 'snow_hunter', name: 'Thợ săn tuyết', price: 150 }, { id: 'snowman', name: 'Ông già tuyết', price: 300 },
];
export const EMOTES = ['laugh', 'heart', 'thumb', 'wow']; // id icon pixel-art (client: ic_<id>)
