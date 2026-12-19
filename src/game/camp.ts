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
export const belfry={x:124,z:-110};
// The interaction is in the open courtyard, outside the temple footprint.
export const templeScale=3;
export const templeHalfWidth=3.60*templeScale;
export const templeHalfDepth=5.50*templeScale;
export const templeClearingRadius=26;
export const templeEntrance={x:belfry.x,z:belfry.z+templeHalfDepth+2};
export const bellPath=[[94,-85],[111,-86],[120,-90],[templeEntrance.x,templeEntrance.z]];
export const villageName='Рейвенвуд';
export const storyTitle='Долг Рейвенвуда';
export const storyBossName='Сборщик долга';
export const storySites=[
  {x:94,z:-99,action:'Прочесть журнал старосты',goal:'Найдите журнал старосты в северном доме'},
  {x:94,z:-85,action:'Поднять ведро',goal:'Достаньте ключ из колодца на площади'},
  {x:111,z:-86,action:'Отпереть погреб',goal:'Найдите выжившую в восточном погребе'},
  {...templeEntrance,action:'Разбудить древний колокол',goal:'Доберитесь до храма на северо-востоке и вызовите Сборщика долга'},
];
export const storyNotes=[
  ['Запись старосты','«Наши предки заключили сделку с тем, кто жил за лесной туманной завесой: каждую зиму мы оставляли у звонницы серебряную монету, и лес не трогал нас. В этом году колокол потребовал не серебро, а наши имена. После первого удара люди начали исчезать прямо на улице. Я спрятал дочь Элин в восточном погребе. Ключ — в ведре колодца. Если кто-нибудь найдёт эту запись, спасите её».'],
  ['Ключ на дне','Ведро поднимается необычно тяжело. На дне лежит старый железный ключ, обмотанный красной нитью. В чёрной воде на миг проступают отражения людей, которых нет на площади. Из восточного погреба доносится тихий стук.'],
  ['Последняя надежда','Элин выходит из погреба и протягивает вам обломок колокольного языка. «Он забирает всех, чьи имена знает. Но твоего имени нет в договоре. Верни язык на место и ударь в колокол. Сборщик явится за новым должником. Одолей его — тогда старый договор потеряет силу».'],
  ['Свободный Рейвенвуд','Сборщик долга рассыпается в прах, и древний колокол умолкает. Над деревней рассеивается туман. Люди возвращаются на площадь, словно очнувшись от долгого сна. Староста обнимает Элин. Впервые за много лет Рейвенвуд больше никому ничего не должен.'],
];
export const bellReward=150;
