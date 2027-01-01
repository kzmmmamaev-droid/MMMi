import type {HeroClassId,SkillKey} from '../game/types';

const rows:Record<HeroClassId,number>={warrior:0,rogue:1,mage:2,necromancer:3};
const columns:Record<SkillKey,number>={skill1:0,skill2:1,skill3:2,skill4:3,skill5:4,skill6:3};
const atlas=()=>new URL('./assets/menu-v1/skills.webp',document.baseURI).href;
export function SkillArt({hero,skill,className=''}:{hero:HeroClassId;skill:SkillKey;className?:string}){
 return <span aria-hidden="true" className={'skill-art '+className}
   style={{backgroundImage:`url("${atlas()}")`,backgroundPosition:`${columns[skill]*25}% ${rows[hero]*100/3}%`}}/>;
}
