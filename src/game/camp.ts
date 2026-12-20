export const camp = {x:0,z:2};
export const residents = [
  {id:'merchant',name:'Мира',role:'Торговка',x:82,z:-88.6,cloth:0x328c84},
  {id:'smith',name:'Бран',role:'Кузнец',x:106,z:-90.6,cloth:0xa04429},
  {id:'hunter',name:'Радан',role:'Следопыт',x:-1.55,z:-.95,cloth:0x556934},
] as const;
export type Resident = typeof residents[number];
export const hunt = {goal:5,reward:60};
export const expeditionReward=150;
export const offers = {
  potion:{npc:'merchant',title:'Зелье здоровья',cost:15,detail:'Один флакон в пояс'},
  ring:{npc:'merchant',title:'Перстень дозора',cost:55,detail:'+16 ОЗ',stats:{maxHp:16},icon:'ring_iron_signet'},
  falcon:{npc:'merchant',title:'Кольцо сокола',cost:60,detail:'+4% шанс крита',stats:{critChance:4},icon:'ring_claw_ruby'},
  fang:{npc:'merchant',title:'Кольцо клыка',cost:85,detail:'+0,5% вампиризм',stats:{lifeSteal:.5},icon:'ring_crimson_cord'},
  axe:{npc:'merchant',title:'Печать палача',cost:60,detail:'+10% урон крита',stats:{critDamage:10},icon:'ring_obsidian_facet'},
  wind:{npc:'merchant',title:'Кольцо ветра',cost:55,detail:'+5% скорость бега',stats:{moveSpeed:5},icon:'ring_thorn_twig'},
  moon:{npc:'merchant',title:'Лунное кольцо',cost:55,detail:'+14 маны',stats:{maxMana:14},icon:'ring_crescent_moon'},
  stone:{npc:'merchant',title:'Каменный обод',cost:55,detail:'+5 брони',stats:{armor:5},icon:'ring_carved_bone'},
  forge:{npc:'smith',title:'Закалка оружия',cost:75,detail:'+4 к урону оружия в руках. Один раз для каждого оружия.'},
  expedition:{npc:'hunter',title:'Из глубин',cost:0,detail:'Пройди три этажа любого подземелья. Поднимись по последней лестнице и вернись ко мне.'},
  quest:{npc:'hunter',title:'Очистить тропы',cost:0,detail:'Убей монстров в лесу или под землёй и вернись за наградой.'},
} as const;
export type Offer = keyof typeof offers;
export const forestRadius=195;
export const trails = [
  {x:-35,z:-18,floor:1,plans:[1,2,5],title:'Склеп Серого Камня',color:0x62f5d0,
   bends:[[-10,-6],[-22,-7],[-31,-12]],grade:'Легко',factor:.88},
  {x:0,z:-50,floor:3,plans:[3,6,7],title:'Базальтовые Копи',color:0xff9948,
   bends:[[2,-12],[-5,-25],[3,-39]],grade:'Средне',factor:1},
  {x:49,z:-30,floor:4,plans:[4,8,10],title:'Мшистые Руины',color:0xd09aff,
   bends:[[12,-7],[23,-21],[39,-20]],grade:'Тяжело',factor:1.28},
].map(g=>({...g,road:[[camp.x,camp.z],...g.bends,[g.x,g.z+2]]}));

export const terrainSize=forestRadius*2+30;
export const highRoad=[[0,193],[-9,158],[4,124],[1,87],[-6,63],[2,43],[-2,27],[0,2],[12,-7],[23,-21],[29,-40],[26,-57],[13,-80],[20,-110],[8,-140],[14,-164],[4,-193]];
export const branch=[[29,-40],[47,-48],[63,-66],[76,-73],[77,-83],[91,-85]];
export const village={x:94,z:-85};
export const villageRadius=39;
export const villageRoads=[
  [[68,-83],[77,-83],[94,-85],[111,-86]],
  [[75,-99],[75,-88],[77,-83],[77,-68],[81,-65],[94,-65],[114,-69],[123,-72]],
  [[74,-101],[86,-103],[94,-105],[103,-103],[111,-100]],
  [[94,-85],[94,-92],[94,-95]],
  [[94,-85],[94,-76],[94,-65]],
];
export const belfry={x:124,z:-110};
// The interaction is in the open courtyard, outside the temple footprint.
export const templeScale=2.55;
export const templeHalfWidth=3.60*templeScale;
export const templeHalfDepth=5.50*templeScale;
export const templeClearingRadius=23;
export const templeEntrance={x:belfry.x,z:belfry.z+templeHalfDepth+2};
export const bellPath=[[94,-85],[111,-86],[120,-90],[templeEntrance.x,templeEntrance.z]];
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
  ['Жители спасены','Жители вышли из погреба и вернулись в свои дома.'],
];
export const bellReward=150;
