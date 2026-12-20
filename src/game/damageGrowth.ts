/** Growth above the initial combat values, not a nerf to starting attacks.
 * All offensive progression uses the same rate; health, mana, movement,
 * control effects and item rarity retain their own independent progression.
 */
export const DAMAGE_GROWTH_RATE=1/3;
export const damageGrowth=(bonus:number)=>bonus*DAMAGE_GROWTH_RATE;
export const damageRankMultiplier=(rank:number,perRank:number)=>1+damageGrowth((rank-1)*perRank);
export const damageItemMultiplier=(level:number,rarityMultiplier:number)=>
  (1+damageGrowth(Math.max(0,level-1)*.23))*rarityMultiplier;
