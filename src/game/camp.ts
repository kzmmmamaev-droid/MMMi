import {tribalQuests,type QuestResident} from './tribalQuests';
export const camp = {x:0,z:2};
// Sanctuary includes a quiet buffer well beyond the visible fire.
export const campSafeRadius=18;
export const residents = [
  {id:'merchant',name:'Мира',role:'Торговка',x:82,z:-88.6,cloth:0x328c84},
  {id:'smith',name:'Бран',role:'Кузнец',x:106,z:-90.6,cloth:0xa04429},
  {id:'hunter',name:'Радан',role:'Следопыт',x:-1.55,z:-.95,cloth:0x556934},
] as const;
export type Resident = typeof residents[number] | QuestResident;
export const hunt = {goal:5,reward:60};
export const expeditionReward=150;
export const offers = {
  orcChief:{npc:tribalQuests.orc.npc.id,title:tribalQuests.orc.title,cost:0,detail:tribalQuests.orc.story},
  goblinKing:{npc:tribalQuests.goblin.npc.id,title:tribalQuests.goblin.title,cost:0,detail:tribalQuests.goblin.story},
  potion:{npc:'merchant',title:'Зелье здоровья',cost:15,detail:'Один флакон в пояс'},
  ring:{npc:'merchant',title:'Перстень дозора',cost:55,detail:'+16 ОЗ',stats:{maxHp:16},icon:'ring_iron_signet'},
  falcon:{npc:'merchant',title:'Кольцо сокола',cost:60,detail:'+4% шанс крита',stats:{critChance:4},icon:'ring_claw_ruby'},
  fang:{npc:'merchant',title:'Кольцо клыка',cost:85,detail:'+0,5% вампиризм',stats:{lifeSteal:.5},icon:'ring_crimson_cord'},
  axe:{npc:'merchant',title:'Печать палача',cost:60,detail:'+10% урон крита',stats:{critDamage:10},icon:'ring_obsidian_facet'},
  wind:{npc:'merchant',title:'Кольцо ветра',cost:55,detail:'+5% скорость бега',stats:{moveSpeed:5},icon:'ring_thorn_twig'},
  moon:{npc:'merchant',title:'Лунное кольцо',cost:55,detail:'+14 маны',stats:{maxMana:14},icon:'ring_crescent_moon'},
  stone:{npc:'merchant',title:'Каменный обод',cost:55,detail:'+5 брони',stats:{armor:5},icon:'ring_carved_bone'},
  forge:{npc:'smith',title:'Закалка оружия',cost:75,detail:'+4 к урону оружия в руках. Один раз для каждого оружия.'},
  ravenwood:{npc:'hunter',title:'Спасти жителей Рейвенвуда',cost:0,detail:'Из Рейвенвуда давно нет вестей. Найди дневник в северном доме и выясни, куда исчезли жители.'},
  expedition:{npc:'hunter',title:'Из глубин',cost:0,detail:'Пройди три этажа любого подземелья. Поднимись по последней лестнице и вернись ко мне.'},
  quest:{npc:'hunter',title:'Очистить тропы',cost:0,detail:'Убей монстров в лесу или под землёй и вернись за наградой.'},
} as const;
export type Offer = keyof typeof offers;
export const previousForestRadius=390;
export const forestRadius=previousForestRadius*2;
export const trails = [
  {x:-48,z:-34,floor:1,plans:[1,2,5],title:'Склеп Серого Камня',color:0x62f5d0,
   bends:[[-10,-6],[-25,-9],[-36,-19],[-52,-23]],grade:'Легко',factor:.88},
  {x:103,z:114,floor:3,plans:[3,6,7],title:'Базальтовые Копи',color:0xff9948,
   bends:[[9,18],[27,32],[44,54],[69,63],[77,91],[105,99]],grade:'Средне',factor:1},
  {x:-269,z:-218,floor:4,plans:[4,8,10],title:'Мшистые Руины',color:0xd09aff,
   bends:[[-18,9],[-46,18],[-79,-8],[-115,-51],[-145,-47],[-172,-88],[-190,-139],[-238,-163],[-253,-204],[-275,-206]],grade:'Тяжело',factor:1.28},
].map(g=>({...g,road:[[camp.x,camp.z],...g.bends,[g.x,g.z+2]]}));

export const terrainSize=forestRadius*2+30;
export const highRoad=[[-28,761],[-45,710],[-9,648],[19,589],[-19,523],[4,451],[17,382],[-23,342],[-37,291],[9,248],[0,193],[-9,158],[4,124],[1,87],[-6,63],[2,43],[-2,27],[0,2],[12,-7],[23,-21],[29,-40],[26,-57],[13,-80],[20,-110],[8,-140],[14,-164],[4,-193],[-17,-242],[12,-282],[39,-325],[15,-380],[-12,-442],[8,-506],[42,-572],[16,-638],[-9,-701],[26,-761]];
export const branch=[[29,-40],[47,-48],[63,-66],[76,-73],[77,-83],[91,-85]];
export const tribalVillages=[
  {id:'goblin',name:'Деревня гоблинов',x:-438,z:208,halfWidth:25,halfDepth:22,clearing:40,color:0x9abb50},
  {id:'orc',name:'Деревня орков',x:500,z:-385,halfWidth:66,halfDepth:54,clearing:102,color:0xc88165},
] as const;
export type TribalVillage=typeof tribalVillages[number];
export function inTribalClearing(x:number,z:number,padding=0){
  return tribalVillages.some(v=>Math.hypot(x-v.x,z-v.z)<v.clearing+padding);
}
export function tribalVillageAt(x:number,z:number){
  return tribalVillages.find(v=>Math.abs(x-v.x)<=v.halfWidth+1&&Math.abs(z-v.z)<=v.halfDepth+1);
}
// Connect the settlements to the original network with navigable forest tracks.
export const tribalRoads:number[][][]=[
  [[0,193],[-58,204],[-115,231],[-185,214],[-263,250],[-335,241],[-398,208],[-438,208]],
  [[39,-325],[98,-343],[182,-319],[258,-360],[358,-395],[429,-385],[500,-385]],
  ...tribalVillages.flatMap(v=>[
    [[v.x-v.halfWidth-5,v.z],[v.x+v.halfWidth+5,v.z]],
    [[v.x,v.z-v.halfDepth-5],[v.x,v.z+v.halfDepth+5]]
  ])
];
export const village={x:94,z:-85};
export const villageRadius=125;
// Separate churchyard behind the north side of the cathedral.
export const belfry={x:246,z:-119};
export const graveyard={x:belfry.x,z:belfry.z-39,halfWidth:15,halfDepth:12,clearing:23};
export const cemeteryHeight=9;
export const villageRoads=[
  [[68,-83],[77,-83],[94,-85],[111,-86]],
  [[75,-99],[75,-88],[77,-83],[77,-68],[81,-65],[94,-65],[114,-69],[123,-72]],
  [[74,-101],[86,-103],[94,-105],[103,-103],[111,-100]],
  [[94,-85],[94,-92],[94,-95]],
  [[94,-85],[94,-76],[94,-65],[94,-48],[94,-36]],
  [[48,-75],[62,-75],[77,-68],[81,-65]],
  [[53,-108],[67,-108],[75,-104],[86,-103]],
  [[72,-122],[92,-122],[106,-129],[110,-130],[122,-137],[133,-142]],
  [[123,-72],[135,-72],[143,-63],[146,-55],[147,-45]],
  [[50,-52],[72,-52],[94,-48],[113,-51],[132,-53],[147,-45]],
  [[120,-90],[113,-91],[113,-110],[113,-126],[122,-137]],
  [[147,-45],[159,-60],[164,-70],[166,-86],[171,-86]],
  [[50,-52],[37,-47],[27,-65],[28,-93],[39,-113],[53,-108]],
  [[72,-122],[61,-144],[83,-153],[106,-153],[122,-137]],
  [[94,-36],[94,-20],[124,-20],[147,-45]],
  [[171,-86],[185,-74],[183,-50],[166,-36],[147,-45]],
  [[171,-86],[200,-88],[204,-110],[204,-145]],
  [[111,-86],[120,-90],[134,-91]],
];
// The interaction is in the open courtyard, outside the temple footprint.
export const templeScale=2.55;
export const templeHalfWidth=3.60*templeScale;
export const templeHalfDepth=5.50*templeScale;
export const templeClearingRadius=34;
export const templeHillHeight=12;
export const templeHillMargin=8.0;
export const templeHillSlope=36.0;
export const templeEntrance={x:belfry.x,z:belfry.z+templeHalfDepth+2};
export const bellPath=[[171,-86],[200,-88],[templeEntrance.x,templeEntrance.z]];
// The churchyard remains behind the relocated cathedral; its lane skirts the nave.
export const cemeteryPath=[[templeEntrance.x,templeEntrance.z],[belfry.x-21,templeEntrance.z],[belfry.x-21,belfry.z-25],[graveyard.x,graveyard.z+graveyard.halfDepth]];
villageRoads.push(cemeteryPath);
export const villageName='Рейвенвуд';
export const storyTitle='Спасти жителей Рейвенвуда';
export const storyBossName='Монстр';
export const storyCombatStage=2;
export const storyCompleteStage=4;
export const storySites=[
  {x:94,z:-99,action:'Прочесть дневник',goal:'Найдите дневник в северном доме'},
  {x:94,z:-85,action:'Поднять ведро',goal:'Достаньте ключ от погреба из ведра в колодце'},
  {...templeEntrance,action:'',goal:'Победите монстра у храма'},
  {x:111,z:-86,action:'Открыть погреб',goal:'Вернитесь в деревню и откройте погреб'},
];
export const storyNotes=[
  ['Найден дневник','«В деревню пришёл монстр. Мы спрятались в погребе. Ключ от погреба лежит в ведре в колодце».'],
  ['Ключ найден','В ведре лежал ключ от погреба. Сначала нужно победить монстра у храма.'],
  ['Монстр побеждён','Теперь можно открыть погреб и выпустить жителей.'],
  ['Жители спасены','Жители вышли из погреба. Пока они прятались, они заметили, что одна стена шатается. За ней может быть проход. Спуститесь в погреб и проверьте.'],
];
export const cellar={x:111,z:-86};
export const cellarExit={x:0,z:7.6};
export const cellarRoute={...cellar,floor:11,plans:[11,12,13],title:'Катакомбы Рейвенвуда',color:0xb8a58d,bends:[],grade:'Средне',factor:1.04,road:[] as number[][]};
export const bellReward=150;
