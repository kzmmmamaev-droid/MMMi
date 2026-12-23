import {useEffect,useRef,useState} from 'react';
import * as T from 'three';
import {mountMonsterAvatar,monsterCatalog,type Species} from '../game/monsterAvatar';
import type {ArticulatedActor} from '../game/models';

const creatures=(Object.keys(monsterCatalog) as Species[]).map(kind=>({kind,...monsterCatalog[kind],scale:1}));
const motions=[['idle','Стойка'],['creep','Медленный шаг'],['walk','Ходьба'],['attack','Атака'],['hurt','Получение урона']] as const;
type Motion=typeof motions[number][0];
export default function MonsterPreview(){
  const view=useRef<HTMLDivElement>(null),opts=useRef({motion:'idle' as Motion,angle:-24,selection:0});
  const [motion,setMotion]=useState<Motion>('idle'),[angle,setAngle]=useState(-24),[selection,setSelection]=useState(0);
  const [status,setStatus]=useState('Загрузка моделей…');
  useEffect(()=>{opts.current={motion,angle,selection};},[motion,angle,selection]);
  useEffect(()=>{
    const parent=view.current!;let disposed=false;
    const scene=new T.Scene();scene.background=new T.Color(0x171a1b);
    const camera=new T.PerspectiveCamera(36,1,.1,80);
    let renderer:T.WebGLRenderer;
    try{renderer=new T.WebGLRenderer({antialias:true});}catch{setStatus('WebGL недоступен');return;}
    renderer.setPixelRatio(Math.min(2,window.devicePixelRatio));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
    renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.3;
    parent.appendChild(renderer.domElement);
    const hemi=new T.HemisphereLight(0xddedf1,0x4a3828,2.1);scene.add(hemi);
    const key=new T.DirectionalLight(0xffe6c6,3);key.position.set(1,7,5);key.castShadow=true;
    key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-7;key.shadow.camera.right=7;key.shadow.camera.top=5;key.shadow.camera.bottom=-5;key.shadow.normalBias=.018;scene.add(key);
    const rim=new T.DirectionalLight(0x8db6ce,1.9);rim.position.set(-4,3,-4);scene.add(rim);
    const ground=new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshStandardMaterial({color:0x24292a,roughness:.96}));
    ground.rotation.x=-Math.PI/2;ground.position.y=-.018;ground.receiveShadow=true;scene.add(ground);
    const rigs=creatures.map(({kind,scale})=>{
      const root=new T.Group(),bodyGroup=new T.Group();bodyGroup.scale.setScalar(scale);root.add(bodyGroup);scene.add(root);
      const dummy=new T.Group();bodyGroup.add(dummy);
      const actor:ArticulatedActor={root,bodyGroup,leftArm:dummy,rightArm:dummy,leftLeg:dummy,rightLeg:dummy,weaponPivot:dummy,hitMeshes:[]};
      const pedestal=new T.Mesh(new T.CylinderGeometry(1.45,1.45,.06,64),new T.MeshStandardMaterial({color:0x394040,roughness:.94}));pedestal.position.y=-.048;pedestal.receiveShadow=true;root.add(pedestal);
      return {actor,visual:mountMonsterAvatar(actor,kind),pedestal};
    });
    Promise.all(rigs.map(r=>r.visual.ready)).then(results=>{if(!disposed)setStatus(results.every(Boolean)?'': 'Не все модели загрузились. Обновите страницу.');});
    function resize(){
      const w=Math.max(1,parent.clientWidth),h=Math.max(1,parent.clientHeight);
      renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();
    }
    const observer=new ResizeObserver(resize);observer.observe(parent);resize();
    let frame=0,started=performance.now(),previous:Motion='idle';
    const animate=()=>{
      if(disposed)return;frame=requestAnimationFrame(animate);
      const {motion,angle,selection}=opts.current;
      if(previous!==motion){started=performance.now();previous=motion;}
      const t=(performance.now()-started)/1000,cycle=t%2.1;
      const wind=motion==='attack'&&cycle<.63?cycle/.63:0;
      const swing=motion==='attack'&&cycle>=.63&&cycle<1.17?(cycle-.63)/.54:1;
      const hurt=motion==='hurt'?Math.max(0,1-(t%1.8)*3):0;
      const spread=selection<0?3.5:0;
      rigs.forEach(({actor,visual},i)=>{
        actor.root.visible=selection<0||selection===i;
        actor.root.position.x=selection<0?(i%5-2)*3.25:0;
        actor.root.position.z=selection<0?(Math.floor(i/5)-.5)*3.9:0;
        actor.root.rotation.y=T.MathUtils.degToRad(angle);
        const heavy=creatures[i].kind==='golem'||creatures[i].kind==='demon';
        visual.animate(t,t*(motion==='creep'?4.4:5.4)*(heavy?(motion==='creep'?.42:1/2.4):creatures[i].kind==='goblin'?.66:1),motion==='walk'?1:motion==='creep'?.25:0,swing,hurt,wind);
      });
      const fitWidth=selection<0?18.5:2.9;
      const distance=Math.max(selection<0?13.4:5.0,fitWidth/(2*Math.tan(T.MathUtils.degToRad(18))*camera.aspect));
      camera.position.set(0,1.5+distance*(selection<0?.45:.21),distance);camera.lookAt(0,selection<0?1.25:creatures[selection].height*.54,0);
      renderer.render(scene,camera);
    };
    animate();
    return ()=>{disposed=true;cancelAnimationFrame(frame);observer.disconnect();rigs.forEach(r=>{r.visual.dispose();r.pedestal.geometry.dispose();(r.pedestal.material as T.Material).dispose();});ground.geometry.dispose();(ground.material as T.Material).dispose();renderer.dispose();parent.removeChild(renderer.domElement);};
  },[]);
  const button=(active:boolean)=>'rounded-md border px-3 py-2 text-sm transition '+(active?'border-amber-400/80 bg-amber-900/35 text-amber-100':'border-stone-700 bg-stone-900 text-stone-300 hover:border-stone-400');
  return <main className="min-h-screen bg-[#111415] text-stone-100 flex flex-col">
    <header className="mx-auto w-full max-w-6xl px-5 pt-6 pb-3 flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="text-xl font-semibold tracking-wide text-amber-100">Тёмный Предел — монстры</h1><p className="text-sm text-stone-400 mt-1">Текстурированные модели · проверка анимаций</p></div>
      <a className="text-sm text-amber-200 hover:text-amber-50" href="./">Вернуться в игру</a>
    </header>
    <div className="max-w-6xl mx-auto w-full px-5 flex flex-wrap gap-2 pb-3">
      <button className={button(selection===-1)} onClick={()=>setSelection(-1)}>Все</button>
      {creatures.map((c,i)=><button key={c.kind} className={button(selection===i)} onClick={()=>setSelection(i)}>{c.name}</button>)}
    </div>
    <div ref={view} className="w-full flex-1 min-h-[350px] h-[55vh] md:h-[65vh] overflow-hidden relative" aria-label="3D просмотр монстров">
      {status&&<div className="absolute inset-0 flex items-center justify-center pointer-events-none text-stone-200 z-10">{status}</div>}
    </div>
    <section className="w-full max-w-6xl mx-auto px-5 py-5 flex flex-wrap justify-between items-center gap-5">
      <div className="flex flex-wrap gap-2">{motions.map(([id,label])=><button key={id} className={button(motion===id)} onClick={()=>setMotion(id)}>{label}</button>)}</div>
      <label className="flex items-center gap-3 text-sm text-stone-400">Поворот <input className="accent-amber-400" type="range" min="-180" max="180" value={angle} onChange={e=>setAngle(+e.target.value)}/></label>
    </section>
  </main>;
}
