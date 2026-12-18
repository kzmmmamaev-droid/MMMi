export const camp = {x:0,z:2};
export const residents = [
  {id:'merchant',name:'Мира',role:'Торговка',x:-2.85,z:2.4,cloth:0x328c84},
  {id:'smith',name:'Бран',role:'Кузнец',x:2.85,z:2.4,cloth:0xa04429},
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
export const forestRadius=65;
export const trails = [
  {x:-35,z:-18,floor:1,plans:[1,2,5],title:'Склеп Серого Камня',color:0x62f5d0,
   bends:[[-10,-6],[-22,-7],[-31,-12]],grade:'Легко',factor:.88},
  {x:0,z:-50,floor:3,plans:[3,6,7],title:'Базальтовые Копи',color:0xff9948,
   bends:[[2,-12],[-5,-25],[3,-39]],grade:'Средне',factor:1},
  {x:49,z:-30,floor:4,plans:[4,8,10],title:'Мшистые Руины',color:0xd09aff,
   bends:[[12,-7],[23,-21],[39,-20]],grade:'Тяжело',factor:1.28},
].map(g=>({...g,road:[[camp.x,camp.z],...g.bends,[g.x,g.z+2]]}));
