import assert from 'node:assert/strict';
import * as T from 'three';
import {DungeonEngine} from '../src/game/DungeonEngine';
import {HERO_CLASSES,type HeroClassId} from '../src/game/types';
import {heroRunCadence,heroRunProfile} from '../src/game/heroAvatar';

const proto=DungeonEngine.prototype as any;
function hero(kind:HeroClassId){
  return Object.assign(Object.create(proto),{
    heroClass:kind,floor:1,equipped:{},passives:{defense:0},playerX:0,playerZ:0,playerYaw:0,
    attackSwingTimer:0,strikePending:false,jumpTime:-1,attackHeld:false,cursorAimActive:false,swingDuration:.36,
    moveInputX:1,moveInputY:0,getArenaHalf:()=>1000,getGroundY:()=>0,movementInWorld:(x:number,z:number)=>({x,z}),
    wallBoxes:[],obstacles:[],barrels:[],heroActor:{root:new T.Group()},motion:{update(){}},
    playerLight:{position:new T.Vector3()},keyLight:{position:new T.Vector3(),target:{position:new T.Vector3()}},spawnParticles(){},
  });
}
for(const [kind,oldSpeed] of Object.entries({warrior:6.4,rogue:7.5,mage:6.6,necromancer:6.5}) as [HeroClassId,number][]){
  const h=hero(kind);
  assert.ok(Math.abs(HERO_CLASSES[kind].baseSpeed-oldSpeed*3)<1e-8);
  assert.ok(Math.abs(h.getMoveSpeed()-oldSpeed*3)<1e-8);
  for(const dt of [1/120,.05]){
    h.playerX=h.playerZ=0;
    for(let i=0;i<Math.round(1/dt);i++)h.updateHeroMovement(dt,i*dt);
    assert.ok(Math.abs(h.playerX-oldSpeed*3)<1e-7,kind+' open-space speed');
  }
  h.equipped={boots:{stats:{moveSpeed:20}}};
  assert.ok(Math.abs(h.getMoveSpeed()-oldSpeed*3*1.2)<1e-8);
  const max=h.getMoveSpeed(),profile=heroRunProfile(kind,max);
  assert.ok(heroRunCadence(max,profile.stride)<=2.5);
  // A thin wall and a post must not be tunneled through even at a boosted speed.
  h.playerX=0;h.playerZ=0;
  h.wallBoxes=[{minX:.8,maxX:.85,minZ:-3,maxZ:3}];
  for(let i=0;i<10;i++)h.updateHeroMovement(.05,i*.05);
  assert.ok(h.playerX<=.8-.72+1e-7,kind+' passed thin wall');
  h.wallBoxes=[];h.obstacles=[{x:1.3,z:0,radius:.1}];
  h.playerX=h.playerZ=0;
  for(let i=0;i<10;i++)h.updateHeroMovement(.05,i*.05);
  assert.ok(h.playerX<=1.3-.82+1e-7,kind+' passed obstacle');
  h.playerX=0;h.playerZ=0;h.obstacles=[];h.attackSwingTimer=.2;
  h.updateHeroMovement(.05,0);
  assert.equal(h.playerX,0,'movement during attack');
  console.log(kind,'speed',HERO_CLASSES[kind].baseSpeed,'20% gear speed',max,'safe collision and attack stop');
}
