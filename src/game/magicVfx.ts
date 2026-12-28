import * as THREE from 'three';

const LIMIT = 1600;
const HEAD_LIMIT = 480;
const CAPACITY = LIMIT + HEAD_LIMIT;
const SPACING = 0.21;
const clamp = THREE.MathUtils.clamp;
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
type Kind = 0 | 1 | 2 | 3; // glow, tongue of flame, ember, dust
type Quad = {
  x: number; y: number; z: number; width: number; height: number;
  dx: number; dz: number; spin: number; color: THREE.Color; opacity: number; kind: Kind; seed: number;
};
type Particle = Quad & { vx: number; vy: number; vz: number; age: number; life: number; gravity: number; growth: number };
type Position = { x: number; y: number; z: number };

// Four monochrome masks in a single texture: soft light, irregular flame,
// tapered ember and billowing dust. All four channels vanish at every edge.
export function makeMagicMasks(size = 128): THREE.DataTexture {
  const pixels = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const x = 2 * i / (size - 1) - 1, y = 2 * j / (size - 1) - 1;
    const r = Math.hypot(x, y);
    const edge = (1 - smooth(.79, .99, Math.max(Math.abs(x), Math.abs(y))));
    const glow = Math.exp(-4.3 * r * r) * (1 - smooth(.65, 1, r));
    const u = (x + 1) * .5;
    const ripple = .52 * Math.sin(x * 13 + y * 18) + .28 * Math.sin(x * 24 - y * 12) + .2 * Math.sin(x * 48 + y * 28);
    // Wide hot head on the right, two thin wandering tongues toward the left.
    const width = (.075 + .65 * Math.exp(-((x - .35) ** 2) * 3.8)) * smooth(0, .23, u);
    const curve = .12 * Math.sin(x * 7.5) * (1 - u);
    const primary = Math.exp(-(((y - curve) / Math.max(.035, width)) ** 2) * 1.8);
    const fork = .54 * Math.exp(-(((y + .24 * Math.sin(x * 4.7 + 1.5)) / Math.max(.04, width * .44)) ** 2) * 1.9);
    const flame = Math.max(primary, fork) * smooth(.015, .24, u) * (1 - smooth(.69, .99, u)) * (.76 + ripple * .22);
    const ember = Math.exp(-5.5 * (x * x + y * y)) * (1 - smooth(.5, .99, r));
    const cloud = Math.pow(Math.max(0, 1 - r + .11 * ripple), 1.65) * (1 - smooth(.62, .99, r));
    const offset = (j * size + i) * 4;
    [glow, flame, ember, cloud].forEach((value, k) => pixels[offset + k] = Math.round(clamp(value * edge, 0, 1) * 255));
  }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// A feathered, uneven crest for expanding magic waves at ground level.
function makeWaveMask(size=128): THREE.DataTexture {
  const pixels=new Uint8Array(size*size*4);
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=2*i/(size-1)-1,y=2*j/(size-1)-1,r=Math.hypot(x,y),a=Math.atan2(y,x);
    const crest=.79+.027*Math.sin(a*11)+.017*Math.sin(a*27);
    const band=Math.exp(-((r-crest)**2)*185);
    const mist=.28*Math.exp(-((r-.62)**2)*48);
    const fades=smooth(.42,.55,r)*(1-smooth(.91,1,r));
    const level=Math.round(clamp((band*(.81+.19*Math.sin(17*a))+mist)*fades,0,1)*255);
    const k=(j*size+i)*4;
    pixels[k]=pixels[k+1]=pixels[k+2]=level;pixels[k+3]=255;
  }
  const texture=new THREE.DataTexture(pixels,size,size);
  texture.minFilter=texture.magFilter=THREE.LinearFilter;
  texture.needsUpdate=true;
  return texture;
}

const vertex = /* glsl */`
  attribute vec3 center;
  attribute vec2 extent;
  attribute vec3 heading;
  attribute vec3 tint;
  attribute vec3 paint;
  varying vec2 vUV;
  varying vec3 vTint;
  varying vec3 vPaint;
  #include <fog_pars_vertex>
  void main() {
    vUV = uv;
    vTint = tint;
    vPaint = paint;
    vec4 mvPosition = modelViewMatrix * vec4(center, 1.0);
    vec2 screen = (modelViewMatrix * vec4(heading.x, 0.0, heading.y, 0.0)).xy;
    float angle = heading.z;
    if (dot(screen, screen) > .0001) angle += atan(screen.y, screen.x);
    vec2 corner = position.xy * extent;
    float s = sin(angle), c = cos(angle);
    mvPosition.xy += mat2(c,s,-s,c) * corner;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;
const fragment = /* glsl */`
  uniform sampler2D masks;
  varying vec2 vUV;
  varying vec3 vTint;
  varying vec3 vPaint;
  #include <fog_pars_fragment>
  void main() {
    vec4 m = texture2D(masks, vUV);
    float kind = vPaint.y;
    float a = m.r;
    float heat = .16;
    if(kind > .5 && kind < 1.5) { a = m.g; heat = smoothstep(.3,.75,a)*.7; }
    else if(kind > 1.5 && kind < 2.5) { a = m.b; heat = smoothstep(.1,.8,a)*.8; }
    else if(kind > 2.5) { a = m.a; heat = 0.0; }
    a *= vPaint.x;
    #ifdef USE_FOG
      #ifdef FOG_EXP2
        a *= exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
      #else
        a *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
      #endif
    #endif
    if(a < .002) discard;
    vec3 rgb = mix(vTint, vec3(1.0,.95,.81), heat);
    gl_FragColor = vec4(rgb,1.0);
    #include <colorspace_fragment>
    // Emissive particles add light, while ordinary dust covers the background.
    // Premultiplied output keeps transparent borders free of dark/bright squares.
    gl_FragColor.rgb *= a;
    gl_FragColor.a = a * (kind > 2.5 ? .85 : .07);
  }
`;

export class MagicVfx {
  readonly root: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly texture = makeMagicMasks();
  readonly waveMask = makeWaveMask();
  private readonly particles: Particle[] = [];
  private readonly heads: Quad[] = [];
  private readonly colors = new Map<number, THREE.Color>();
  private readonly buffers: Record<string, THREE.InstancedBufferAttribute> = {};
  private recycled = 0;

  constructor() {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));
    geometry.setIndex([0,1,2,0,2,3]);
    for (const [name,n] of Object.entries({ center:3, extent:2, heading:3, tint:3, paint:3 })) {
      const attr = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY*n),n);
      attr.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute(name,attr);
      this.buffers[name] = attr;
    }
    geometry.instanceCount = 0;
    const material = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {masks:{value:null}}]),
      vertexShader:vertex, fragmentShader:fragment, fog:true, transparent:true,
      depthWrite:false, depthTest:true, toneMapped:false, blending:THREE.CustomBlending,
      blendSrc:THREE.OneFactor, blendDst:THREE.OneMinusSrcAlphaFactor,
    });
    material.uniforms.masks.value = this.texture;
    this.root = new THREE.Mesh(geometry,material);
    this.root.name = 'Soft spell fire and sparks';
    this.root.frustumCulled = false; // centres are supplied by instance attributes
    this.root.renderOrder = 2;
    this.root.visible = false;
  }

  private color(hex:number) {
    let c = this.colors.get(hex);
    if (!c) { c = new THREE.Color(hex); this.colors.set(hex,c); }
    return c;
  }

  private add(p:Particle) {
    if (this.particles.length < LIMIT) this.particles.push(p);
    else this.particles[this.recycled++ % LIMIT] = p;
  }

  private puff(pos:Position, color:THREE.Color, kind:Kind, width:number,height:number,opacity:number,
    life:number, vx:number,vy:number,vz:number,gravity:number,growth:number, dx=0,dz=0,spin=0) {
    this.add({...pos,color,kind,width,height,opacity,life,age:0,vx,vy,vz,gravity,growth,dx,dz,spin,seed:Math.random()});
  }

  burst(x:number,y:number,z:number,hex:number,count:number,speed:number, dusty=false) {
    const color=this.color(hex);
    for(let i=0;i<Math.min(count,80);i++){
      const angle=Math.random()*Math.PI*2, power=speed*(.25+Math.random()*.75);
      const vx=Math.cos(angle)*power,vz=Math.sin(angle)*power;
      const isWisp = i%4===0;
      const width=dusty?.33+Math.random()*.33:isWisp?.44+Math.random()*.28:.14+Math.random()*.20;
      this.puff({x,y,z},color,dusty?3:isWisp?1:2,width,dusty?width:isWisp?width*.78:width*.46,
        dusty?.47:isWisp?.48:.93,.25+Math.random()*.32,vx,(dusty?.45:1.2)+Math.random()*2.9,vz,
        dusty?1.3:8,dusty?1.1:isWisp?.8:-.25,vx,vz,Math.random()*.8-.4);
    }
  }

  arcGlow(x:number,y:number,z:number,hex:number) {
    // Short, soft luminous envelope around the spirit's lightning channel.
    this.puff({x,y,z},this.color(hex),0,.57,.57,.50,.16+Math.random()*.06,
      (Math.random()-.5)*.24,.25,(Math.random()-.5)*.24,0,.7);
  }

  impact(x:number,y:number,z:number,hex:number) {
    const c=this.color(hex);
    this.puff({x,y,z},c,0,1.05,1.05,.8,.18,0,0,0,0,3.8);
    this.burst(x,y,z,hex,11,4.5);
  }

  beginFrame(){this.heads.length=0;}

  bolt(pos:Position,vx:number,vz:number,hex:number,age:number,energetic:boolean,fireball=false) {
    if(this.heads.length+4>HEAD_LIMIT)return;
    const c=this.color(hex), len=Math.hypot(vx,vz)||1, dx=vx/len,dz=vz/len;
    const pulse=1+.09*Math.sin(age*31)+.05*Math.cos(age*53);
    const width=(energetic?1:.8)*pulse;
    const add=(offset:number,w:number,h:number,kind:Kind,opacity:number,spin=0)=>{
      this.heads.push({x:pos.x+dx*offset,y:pos.y,z:pos.z+dz*offset,
        width:w*width,height:h*width,dx,dz,kind,opacity,spin,color:c,seed:0});
    };
    if(fireball){
      add(0,1.95,1.95,0,.86);
      add(-.26,2.4,1.38,1,.95,Math.sin(age*20)*.15);
      add(0,1.15,1.15,0,1);
      add(.05,.70,.70,2,1.0);return;
    }
    add(-.27,1.4,.96,0,.58);
    add(-.46,2.1,.9,1,.91,Math.sin(age*21)*.12);
    add(-.16,1.22,.57,1,1,Math.cos(age*29)*.1);
    add(.03,.52,.45,2,1);
  }

  // Emit at a fixed distance rather than once per frame: no dotted gaps at
  // high speed or at low frame rates. Each detached wisp fades in world space.
  trail(from:Position,to:Position,vx:number,vz:number,hex:number,carry:number,energetic:boolean): number {
    const dist=Math.hypot(to.x-from.x,to.y-from.y,to.z-from.z);
    if(dist<1e-5)return carry;
    const len=Math.hypot(vx,vz)||1, dx=vx/len,dz=vz/len,c=this.color(hex);
    const step=energetic?SPACING:SPACING*1.35;
    for(let d=step-carry,n=0;d<=dist && n<28;d+=step,n++){
      const u=d/dist, jitter=(Math.random()-.5)*.24;
      const pos={x:THREE.MathUtils.lerp(from.x,to.x,u)-dz*jitter,
        y:THREE.MathUtils.lerp(from.y,to.y,u)+(Math.random()-.5)*.18,
        z:THREE.MathUtils.lerp(from.z,to.z,u)+dx*jitter};
      const spin=(Math.random()-.5)*.55;
      this.puff(pos,c,1,.78+Math.random()*.38,.48+Math.random()*.23,.57,.19+Math.random()*.15,
        -dx*.65-dz*jitter*4,.32+Math.random()*.5,-dz*.65+dx*jitter*4,-.5,.85,dx,dz,spin);
      if(Math.random()<.54){
        this.puff(pos,c,2,.19+Math.random()*.25,.095,.85,.23+Math.random()*.20,
          -dx*(1+Math.random()*2)-dz*jitter*9,.4+Math.random()*1.7,-dz*(1+Math.random()*2)+dx*jitter*9,2.6,-.35,dx,dz,spin);
      }
    }
    return (carry+dist)%step;
  }

  update(dt:number) {
    let index=0;
    const write=(q:Quad,fade:number,scale:number)=>{
      const b=this.buffers;
      b.center.setXYZ(index,q.x,q.y,q.z);
      b.extent.setXY(index,q.width*scale,q.height*scale);
      b.heading.setXYZ(index,q.dx,q.dz,q.spin);
      b.tint.setXYZ(index,q.color.r,q.color.g,q.color.b);
      b.paint.setXYZ(index,q.opacity*fade,q.kind,q.seed);
      index++;
    };
    for(let i=this.particles.length-1;i>=0;i--){
      const p=this.particles[i];
      p.age+=dt;
      if(p.age>=p.life){
        // Swap-remove without shifting the particle pool.
        this.particles[i]=this.particles[this.particles.length-1];
        this.particles.pop();
        continue;
      }
      p.vy-=p.gravity*dt;
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
      p.spin+=dt*(p.seed-.5)*1.8;
      const t=p.age/p.life;
      write(p,Math.pow(1-t,1.65),Math.max(.4,1+p.growth*t));
    }
    for(const q of this.heads)write(q,1,1);
    this.root.geometry.instanceCount=index;
    this.root.visible=index>0;
    if(index)for(const attr of Object.values(this.buffers)){
      attr.clearUpdateRanges();
      attr.addUpdateRange(0,index*attr.itemSize);
      attr.needsUpdate=true;
    }
  }

  reset(){
    this.particles.length=0;this.heads.length=0;this.recycled=0;
    this.root.geometry.instanceCount=0;this.root.visible=false;
  }
  dispose(){
    this.reset();this.root.removeFromParent();
    this.root.geometry.dispose();this.root.material.dispose();this.texture.dispose();this.waveMask.dispose();this.colors.clear();
  }
}
