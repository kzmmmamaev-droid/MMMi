import type {LootItem} from './types';

export type TribalQuestId='orc'|'goblin';
export type TribalQuestStage='available'|'active'|'return'|'complete';
export type TribalQuestProgress=Record<TribalQuestId,TribalQuestStage>;
export const freshTribalQuests=():TribalQuestProgress=>({orc:'available',goblin:'available'});

export const tribalQuests={
  orc:{
    npc:{id:'scribe',name:'Эльда',role:'Хранительница имён'},
    offer:'orcChief',title:'Имена, выкованные в железе',target:'Вождь орков',direction:'далеко на северо-востоке',
    greeting:'Ты слышишь, как ветер шевелит ветви? Иногда он произносит имена. Не всякое имя стоит забывать.',
    story:'Когда я составляла список погибших для кладбища, один орк пришёл ночью и продиктовал мне имена своих соплеменников. Их убил собственный вождь за отказ служить ему. Он повелел выбить имена на железных табличках и приковать их к своим воротам — чтобы даже мёртвые оставались его рабами. Орк ушёл и больше не вернулся. Убей вождя. Тогда я наконец смогу записать эти имена среди свободных, а не пленников.',
    questions:[
      {question:'Зачем ты записываешь имена орков?',answer:'Потому что смерть не делает человека правым, а орка — неправым. У всех есть кто-то, кто ждёт их возвращения.'},
      {question:'Откуда у тебя этот амулет?',answer:'Это грузик от весов моего отца. Он говорил, что совесть весит больше золота. Мне кажется, теперь он пригодится тебе.'},
    ],
    reward:{id:'quest_eldas_oath',name:'Амулет последнего имени',slot:'amulet',rarity:'legendary',material:'silver_ash',iconId:'amulet_rune_hammer',level:7,stats:{armor:35,maxHp:120,lifeSteal:3},value:420,flavor:'Имена тех, кого не позволили забыть, выгравированы на серебре.'},
    thanks:'Сегодня я оставлю ворота кладбища открытыми. Пусть ветер унесёт эти имена домой.',
  },
  goblin:{
    npc:{id:'carter',name:'Терен',role:'Бывший обозный'},
    offer:'goblinKing',title:'Король, укравший тишину',target:'Король гоблинов',direction:'далеко на юго-западе',
    greeting:'Если услышишь в лесу звон монет, сперва посмотри, откуда дует ветер. Я однажды этого не сделал.',
    story:'Мой обоз исчез не от разбойников. Гоблины нашли колокольчик, который заставлял людей идти на его звон даже во сне. Их король собирал у дороги путников, как пастух собирает овец. Я выжил лишь потому, что накануне оглох от грохота колеса. С тех пор по ночам слышу этот звон во сне. Найди короля гоблинов и покончи с ним. Мой перстень — всё, что осталось от обоза. Я отдам его тому, кто вернёт дороге тишину.',
    questions:[
      {question:'Почему ты не вернулся к обозу?',answer:'Вернулся. На дороге стояли наши пустые повозки. Лошади спокойно жевали траву. Ни следов борьбы, ни голосов. Вот это и страшно.'},
      {question:'Что за перстень ты носишь?',answer:'Им отмечали груз, который следовало доставить любой ценой. Теперь я знаю, что не всякая цена стоит груза.'},
    ],
    reward:{id:'quest_terens_silence',name:'Перстень безмолвной дороги',slot:'ring',rarity:'legendary',material:'infernal_gold',iconId:'ring_obsidian_facet',level:5,stats:{critChance:12,critDamage:35,moveSpeed:8,maxMana:65},value:350,flavor:'Камень поглощает тихий звон металла; путник слышит только собственные шаги.'},
    thanks:'Впервые за много ночей я, пожалуй, усну без этого проклятого звона.',
  },
} as const satisfies Record<TribalQuestId,{npc:{id:string;name:string;role:string};offer:string;title:string;target:string;direction:string;greeting:string;story:string;questions:readonly {question:string;answer:string}[];reward:LootItem;thanks:string}>;
export type QuestResident=typeof tribalQuests[TribalQuestId]['npc'];
export const tribalQuestIds=['orc','goblin'] as const;
export function questForOffer(offer:string){return tribalQuestIds.find(id=>tribalQuests[id].offer===offer);}
export function questForResident(resident:string){return tribalQuestIds.find(id=>tribalQuests[id].npc.id===resident);}
export function creditTribalQuest(progress:TribalQuestProgress,id:TribalQuestId):boolean{
  if(progress[id]!=='active')return false;
  progress[id]='return';return true;
}
export function claimTribalQuest(progress:TribalQuestProgress,id:TribalQuestId):LootItem|undefined{
  if(progress[id]!=='return')return;
  progress[id]='complete';return structuredClone(tribalQuests[id].reward);
}
