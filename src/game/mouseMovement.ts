/** MouseEvent.buttons contains both buttons, unlike PointerEvent.button.
 * While orbiting, the left button is a movement modifier, not an attack.
 * Releasing the right button first must not turn a held left into an attack. */
export const LEFT=1,RIGHT=2;
export function mouseTransition(previous:number,buttons:number,pressed=false){
 const next=buttons&3;
 const run=next===3,orbit=Boolean(next&RIGHT);
 return {buttons:next,run,orbit,
  startAttack:pressed&&(next&LEFT)!==0&&(previous&LEFT)===0&&!orbit,
  stopAttack:((previous&LEFT)!==0&&(next&LEFT)===0)||(run&&previous!==3)};
}
export function combinedMovement(keys:ReadonlySet<string>,joy:{x:number;y:number},mouseButtons:number){
 let x=0,y=0;
 if(keys.has('KeyA')||keys.has('ArrowLeft'))x--;
 if(keys.has('KeyD')||keys.has('ArrowRight'))x++;
 if(keys.has('KeyW')||keys.has('ArrowUp'))y--;
 if(keys.has('KeyS')||keys.has('ArrowDown'))y++;
 return {x:Math.abs(joy.x)>.05?joy.x:x,
  y:(mouseButtons&3)===3?-1:Math.abs(joy.y)>.05?joy.y:y};
}
