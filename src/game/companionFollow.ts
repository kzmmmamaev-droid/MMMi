/** Shared leash for skeletons and all class companions, in world metres. */
export const companionLeash={returnAt:8.5,settledAt:4.2,recallAt:16,enemyAt:11,stallSeconds:1.45} as const;
export type CompanionPoint={x:number,z:number};

export function shouldReturnToHero(distance:number,returning:boolean,connected:boolean){
  return distance>=companionLeash.returnAt||
    (returning&&distance>companionLeash.settledAt)||
    (!connected&&distance>companionLeash.settledAt);
}

/** Try a spread of formation slots near the owner. The caller tests local
 * terrain, walls and occupants; a failed search must not teleport into them. */
export function findCompanionLanding(hero:CompanionPoint,angle:number,clear:(x:number,z:number)=>boolean):CompanionPoint|null{
  for(const radius of [2.65,3.65,1.8,4.75,1.2,5.5]){
    for(let i=0;i<16;i++){
      const offset=i===0?0:Math.ceil(i/2)*Math.PI/8*(i%2?1:-1);
      const a=angle+offset,x=hero.x+Math.cos(a)*radius,z=hero.z+Math.sin(a)*radius;
      if(clear(x,z))return {x,z};
    }
  }
  return null;
}
