import { Schema, MapSchema, ArraySchema, type } from '@colyseus/schema';
import { C } from '@fe/shared';

export class NodeSchema extends Schema {
  @type('string') id = ''; @type('string') kind = '';
  @type('int16') x = 0; @type('int16') y = 0; @type('boolean') alive = true;
}
export class EnemySchema extends Schema {
  @type('string') id = ''; @type('string') kind = '';
  @type('int16') x = 0; @type('int16') y = 0; @type('int16') hp = 0; @type('int16') maxHp = 0;
}
export class PingSchema extends Schema {
  @type('string') id = ''; @type('string') type = ''; @type('string') owner = '';
  @type('int16') x = 0; @type('int16') y = 0;
}
export class PlayerSchema extends Schema {
  @type('string') name = ''; @type('string') skin = 'explorer';
  @type('int16') x = 0; @type('int16') y = 0;
  @type('float32') temp: number = C.BODY.max; @type('float32') stam: number = C.STAMINA.max;
  @type('float32') buff = 0; @type('float32') chan = 0;
  @type('boolean') isBot = false; @type('float32') torch = 0; @type('uint8') torchHits = 0;
  @type('uint16') ash = 0; @type('uint16') kills = 0; @type('uint16') wood = 0;
  @type('boolean') frozen = false; @type('boolean') dead = false; @type('boolean') connected = true;
  @type(['string']) inv = new ArraySchema<string>('', '');
}
export class RoomState extends Schema {
  @type('string') status = 'lobby'; // lobby | playing | over
  @type('string') code = ''; @type('string') host = ''; @type('string') result = '';
  @type('boolean') isPublic = false;
  @type('float32') countdown = 0; @type('float32') t = 0; @type('float32') fire: number = C.FIRE.start;
  @type('uint8') potIng = 0; @type('float32') potCook = 0; @type('boolean') potReady = false;
  @type('float32') fireLock = 0;
  @type({ map: EnemySchema }) enemies = new MapSchema<EnemySchema>();
  @type([PingSchema]) pings = new ArraySchema<PingSchema>();
  @type({ map: PlayerSchema }) players = new MapSchema<PlayerSchema>();
  @type([NodeSchema]) nodes = new ArraySchema<NodeSchema>();
}
