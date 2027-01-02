import {questForResident} from '../game/tribalQuests';
import {highRoad,branch,bellPath,villageRoads,tribalRoads,tribalVillages,graveyard,storySites,cellar,trails,forestRadius,storyCompleteStage} from '../game/camp';
import {houseSites,houseAccessRoads} from '../game/houses';
import {minimapView} from '../game/minimapZoom';
import type {HudSnapshot} from '../game/types';

export function WorldMap({hud,zoom}:{hud:HudSnapshot;zoom:number}){
 const forest=hud.floorInfo.floor===0;
 const view=minimapView(zoom,hud.playerNormPos.x,hud.playerNormPos.z);
 const marker=(size:number)=>size/zoom;
 const floorRects=hud.minimapWalls.filter(w=>w.kind==='floor');
 const passageRects=hud.minimapWalls.filter(w=>w.kind==='passage');
 const wallRects=hud.minimapWalls.filter(w=>w.kind!=='floor'&&w.kind!=='passage');
 return (<svg viewBox={`${view.x} ${view.z} ${view.size} ${view.size}`} className="w-full h-full pointer-events-none">
              <rect
                x="-1"
                y="-1"
                width="2"
                height="2"
                fill="rgba(28, 22, 34, 0.72)"
                stroke="rgba(168, 162, 158, 0.28)"
                strokeWidth={marker(.04)}
              />
              {forest && <circle cx="0" cy=".01" r={42/forestRadius} fill="none" stroke="#997a55" strokeWidth={marker(.018)} strokeDasharray={`${marker(.04)} ${marker(.04)}`} />}
              {forest && trails.map(g=><polyline key={g.floor} fill="none"
                points={g.road.map(([x,z])=>[x/forestRadius,z/forestRadius].join(',')).join(' ')}
                stroke={'#'+g.color.toString(16)} strokeWidth={Math.max(.004,marker(.031))} strokeDasharray={`${marker(.055)} ${marker(.03)}`} />)}
              {floorRects.map((w, idx) => (
                <rect
                  key={`mf_${idx}`}
                  x={w.x - w.w / 2}
                  y={w.z - w.d / 2}
                  width={w.w}
                  height={w.d}
                  fill="rgba(96, 84, 72, 0.56)"
                />
              ))}
              {passageRects.map((w, idx) => (
                <rect
                  key={`mp_${idx}`}
                  x={w.x - w.w / 2}
                  y={w.z - w.d / 2}
                  width={w.w}
                  height={w.d}
                  fill="rgba(245, 158, 11, 0.45)"
                />
              ))}
              {wallRects.map((w, idx) => (
                <rect
                  key={`mw_${idx}`}
                  x={w.x - w.w / 2}
                  y={w.z - w.d / 2}
                  width={w.w}
                  height={w.d}
                  fill="rgba(168, 162, 158, 0.78)"
                />
              ))}
              {forest&&zoom>=3&&houseSites.map((h,i)=><g key={'house'+i} transform={`translate(${h.x/forestRadius} ${h.z/forestRadius}) rotate(${(h.turn??0)*-90})`}>
                <rect x={-h.w/2/forestRadius} y={-h.d/2/forestRadius} width={h.w/forestRadius} height={h.d/forestRadius} fill="#b9a489" stroke="#352a20" strokeWidth={marker(.006)}/>
              </g>)}
              {forest&&zoom>=3&&houseAccessRoads.map((road,i)=><polyline key={'access'+i} fill="none" stroke="#9e8a65" strokeWidth={Math.max(.001,marker(.006))} points={road.map(([x,z])=>[x/forestRadius,z/forestRadius].join(',')).join(' ')}/>)}
              {hud.minimap.map((dot, idx) =>
                dot.kind === 'chest' ? (
                  <rect
                    key={idx}
                    x={dot.x - marker(.06)}
                    y={dot.z - marker(.06)}
                    width={marker(.12)}
                    height={marker(.12)}
                    rx={marker(.02)}
                    fill="#fb923c"
                  />
                ) : (
                  <circle
                    key={idx}
                    cx={dot.x}
                    cy={dot.z}
                    r={marker(
                      dot.kind === 'boss'
                        ? 0.12
                        : dot.kind === 'miniboss'
                        ? 0.095
                        : dot.kind === 'exit'
                        ? 0.10
                        : dot.kind === 'portal'
                        ? (forest ? 0.074 : 0.11)
                        : forest && dot.kind === 'enemy' ? 0.032 : 0.062
                    )}
                    fill={
                      dot.kind === 'boss'
                        ? '#f97316'
                        : dot.kind === 'miniboss'
                        ? '#f43f5e'
                        : dot.kind === 'elite'
                        ? '#facc15'
                        : dot.kind === 'loot'
                        ? '#fbbf24'
                        : dot.kind === 'exit'
                        ? '#84ffb3'
                        : dot.kind === 'portal'
                        ? forest ? (dot.x < 0 ? '#62f5d0' : dot.x > 0 ? '#d09aff' : '#ff9948') : '#38bdf8'
                        : dot.kind === 'ally'
                        ? '#2dd4bf'
                        : '#ef4444'
                    }
                  />
                )
              )}
              {forest&&<circle cx="0" cy="0" r=".99" fill="none" stroke="#7f9a77" strokeWidth={marker(.018)}/>}
              {forest&&tribalRoads.map((road,i)=><polyline key={'tribal-road'+i} fill="none" stroke="#a39373" strokeWidth={Math.max(.003,marker(.019))} points={road.map(([x,z])=>[x/forestRadius,z/forestRadius].join(',')).join(' ')}/>)}
              {forest&&villageRoads.map((road,i)=><polyline key={'vroad'+i} fill="none" stroke="#ad9171" strokeWidth={Math.max(.0017,marker(.009))} points={road.map(([x,z])=>[x/forestRadius,z/forestRadius].join(',')).join(' ')}/>)}
              {forest&&<rect x={(graveyard.x-graveyard.halfWidth)/forestRadius} y={(graveyard.z-graveyard.halfDepth)/forestRadius} width={graveyard.halfWidth*2/forestRadius} height={graveyard.halfDepth*2/forestRadius} rx=".006" fill="#6e76644c" stroke="#8e9885" strokeWidth={Math.max(.001,marker(.008))}/>}
              {forest&&[highRoad,branch,...(hud.bellStage>0?[bellPath]:[])].map((road,i)=>
                <polyline key={'road'+i} fill="none" stroke={i?'#ffcd61':'#c3a683'} strokeWidth={Math.max(.004,marker(.026))}
                  points={road.map(([x,z])=>[x/forestRadius,z/forestRadius].join(',')).join(' ')}/>)}
              {forest&&hud.bellStage===storyCompleteStage&&!hud.catacombsCleared&&<circle cx={cellar.x/forestRadius} cy={cellar.z/forestRadius} r={marker(.035)} fill="none" stroke="#f8c46b" strokeWidth={marker(.012)} />}
              {forest&&hud.bellStage>=0&&hud.bellStage<storyCompleteStage&&<circle cx={storySites[hud.bellStage].x/forestRadius} cy={storySites[hud.bellStage].z/forestRadius}
                r={marker(.056)} fill="#ffca52" stroke="#382014" strokeWidth={marker(.018)}/>}
              {forest&&tribalVillages.map(v=><g key={v.id} transform={`translate(${v.x/forestRadius} ${v.z/forestRadius}) scale(${1/zoom})`}>
                <title>{v.name}</title>
                <rect x="-.065" y="-.065" width=".13" height=".13" rx=".024" fill={'#'+v.color.toString(16)} stroke="#2d201a" strokeWidth=".015"/>
                <text x="0" y=".031" textAnchor="middle" fontSize=".092" fontWeight="bold" fill="#211e17">{v.id==='goblin'?'Г':'О'}</text>
              </g>)}
              {forest&&zoom>=3&&(hud.villageQuestNpcs??[]).map(n=>{const id=questForResident(n.id),stage=id?hud.tribalQuests[id]:undefined;return <g key={n.id} transform={`translate(${n.x/forestRadius} ${n.z/forestRadius}) scale(${marker(.055)})`}><title>{n.name}</title><circle r=".69" fill="#322314" stroke="#f1bc64" strokeWidth=".14"/><text y=".35" fontSize="1" fontWeight="bold" textAnchor="middle" fill="#ffe5a0">{stage==='return'?'?':stage==='complete'?'✓':'!'}</text></g>})}
              {/* Player Indicator */}
              <g transform={`translate(${hud.playerNormPos.x} ${hud.playerNormPos.z}) rotate(${hud.playerNormPos.cameraHeading*180/Math.PI}) scale(${marker(forest ? .078 : .12)})`}>
                <path d="M 0 -1 L .68 .68 L -.68 .68 Z" fill="#ffffff" stroke="#181319" strokeWidth=".15" strokeLinejoin="round" />
              </g>
            </svg>);
}
