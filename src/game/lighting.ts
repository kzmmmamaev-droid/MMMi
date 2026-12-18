import * as T from 'three';

// One linear scene pass, a small highlight buffer, and one display transform.
// The HUD is DOM content and never participates in bloom or grading.
const vertexShader = `
  varying vec2 tex;
  void main() {
    tex = uv;
    gl_Position = vec4(position.xy,0.,1.);
  }`;
const bright = `
  uniform sampler2D source;
  uniform vec2 pixel;
  varying vec2 tex;
  vec3 highlight(vec2 offset) {
    vec3 c = texture2D(source,tex+offset*pixel).rgb;
    float peak = max(c.r,max(c.g,c.b));
    return min(c,vec3(3.0))*smoothstep(.48,1.08,peak);
  }
  void main(){
    vec3 sum = highlight(vec2(-1.,-1.))+highlight(vec2(1.,-1.))
             + highlight(vec2(-1.,1.))+highlight(vec2(1.,1.));
    gl_FragColor=vec4(sum*.25,1.);
  }`;
const soften = `
  uniform sampler2D source;
  uniform vec2 pixel;
  varying vec2 tex;
  void main(){
    vec2 d=pixel*1.35;
    vec3 c=texture2D(source,tex).rgb*4.;
    c+=texture2D(source,tex+d).rgb+texture2D(source,tex-d).rgb;
    c+=texture2D(source,tex+vec2(d.x,-d.y)).rgb+texture2D(source,tex+vec2(-d.x,d.y)).rgb;
    gl_FragColor=vec4(c*.125,1.);
  }`;
const finish = `
  varying vec2 tex;
  uniform sampler2D source, glow;
  uniform float bloom;
  void main(){
    vec3 c = texture2D(source,tex).rgb;
    float luma=dot(c,vec3(.2126,.7152,.0722));
    float low=1.-smoothstep(.015,.24,luma);
    float warmth=smoothstep(.04,.65,c.r-c.b);
    c*=mix(vec3(1.),vec3(.79,.96,1.14),low*(1.-warmth));
    c+=vec3(.0005,.0015,.0035)*low;
    c*=mix(vec3(1.),vec3(1.055,1.01,.935),warmth);
    c+=texture2D(glow,tex).rgb*bloom;
    vec2 p=tex*2.-1.;
    c*=1.-.235*smoothstep(.22,1.85,dot(p,p));
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

function pass(fragmentShader:string, source:T.Texture, display=false){
  return new T.ShaderMaterial({
    vertexShader,fragmentShader,depthTest:false,depthWrite:false,toneMapped:display,
    uniforms:{source:{value:source},pixel:{value:new T.Vector2()}},
  });
}

export class SceneLighting {
  private sceneRT:T.WebGLRenderTarget;
  private brightRT:T.WebGLRenderTarget;
  private softRT:T.WebGLRenderTarget;
  private scene=new T.Scene();
  private camera=new T.Camera();
  private quad:T.Mesh<T.PlaneGeometry,T.ShaderMaterial>;
  private extract:T.ShaderMaterial;
  private blur:T.ShaderMaterial;
  private grade:T.ShaderMaterial;
  private bounce=[new T.PointLight(0xff995d,0,6,1.65),new T.PointLight(0xff995d,0,6,1.65)];
  private lastSource=new T.Vector3(Infinity,0,0);
  private lastShadow=-Infinity;
  private tier=0;
  private frames=0;
  private totalMs=0;
  private badWindows=0;
  private goodWindows=0;
  private debug?:HTMLDivElement;
  private mobile=matchMedia('(pointer:coarse)').matches;
  private first=true;
  private frame=0;
  private size=new T.Vector2();

  constructor(private renderer:T.WebGLRenderer, world:T.Scene, private key:T.DirectionalLight,
              private local:T.PointLight,private software:boolean){
    world.add(...this.bounce);
    // r187 folds PCFSoftShadowMap into PCFShadowMap. Radius is in shadow texels.
    renderer.shadowMap.type=T.PCFShadowMap;
    key.shadow.radius=1.65;
    key.shadow.intensity=.76;
    key.shadow.normalBias=.035;
    key.shadow.bias=-.00022;
    local.castShadow=!software;
    local.shadow.mapSize.set(256,256);
    local.shadow.camera.near=.17;
    local.shadow.camera.far=14;
    local.shadow.autoUpdate=false;
    local.shadow.bias=-.001;
    local.shadow.normalBias=.045;
    local.shadow.radius=1.4;
    local.shadow.intensity=.62;
    const type=renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType;
    this.sceneRT=new T.WebGLRenderTarget(1,1,{type});
    this.brightRT=new T.WebGLRenderTarget(1,1,{type,depthBuffer:false});
    this.softRT=new T.WebGLRenderTarget(1,1,{type,depthBuffer:false});
    this.extract=pass(bright,this.sceneRT.texture);
    this.blur=pass(soften,this.brightRT.texture);
    this.grade=pass(finish,this.sceneRT.texture,true);
    this.grade.uniforms.glow={value:this.softRT.texture};
    this.grade.uniforms.bloom={value:.21};
    this.quad=new T.Mesh(new T.PlaneGeometry(2,2),this.grade);
    this.quad.frustumCulled=false;
    this.scene.add(this.quad);
    if(new URLSearchParams(location.search).get('fps')==='1'){
      this.debug=document.createElement('div');
      this.debug.style.cssText='position:fixed;bottom:6px;left:50%;transform:translateX(-50%);z-index:90;pointer-events:none;background:#090914ce;color:#ffd88b;font:12px monospace;padding:4px 8px;border-radius:6px;white-space:nowrap';
      this.debug.textContent='FPS …';
      document.body.appendChild(this.debug);
    }
    this.resize();
  }

  resize(){
    const r=this.renderer;
    r.getSize(this.size);
    const cap=this.software?1:this.mobile?1.35:1.75;
    const budget=this.software?580000:this.mobile?1030000:2100000;
    const limit=Math.sqrt(budget/Math.max(1,this.size.x*this.size.y));
    const scale=[1,.85,.72,.64][this.tier];
    r.setPixelRatio(Math.max(.45,Math.min(devicePixelRatio,cap,limit)*scale));
    r.getDrawingBufferSize(this.size);
    const w=Math.max(1,this.size.x),h=Math.max(1,this.size.y);
    this.sceneRT.setSize(w,h);
    this.brightRT.setSize(Math.ceil(w/4),Math.ceil(h/4));
    this.softRT.setSize(Math.ceil(w/8),Math.ceil(h/8));
    this.extract.uniforms.pixel.value.set(1/w,1/h);
    this.blur.uniforms.pixel.value.set(1/this.brightRT.width,1/this.brightRT.height);
    this.first=true;
  }

  // Approximate a diffuse floor reflection with a virtual source above the lit patch.
  // Estimate incident flux at the floor using distance falloff and a warm stone/soil albedo.
  updateFire(lights:T.PointLight[],inForest:boolean,ground:(x:number,z:number)=>number,now:number){
    for(let i=0;i<2;i++){
      const l=lights[i],b=this.bounce[i];
      if(!l.intensity){b.intensity=0;continue;}
      const {x,y,z}=l.position;
      const base=ground(x,z);
      const h=Math.max(.6,y-base);
      const reflected=l.intensity/Math.pow(h,l.decay)*(inForest?.19:.33);
      b.position.set(x,base+.58,z);
      b.intensity=Math.min(2.4,reflected*1.5);
      b.distance=inForest?8:6;
    }
    const l=this.local;
    if(this.software)return;
    const changed=!this.lastSource.equals(l.position);
    const refresh=now-this.lastShadow>[.08,.14,.23,.35][this.tier];
    if(this.first || (l.intensity>0 && (changed||refresh))){
      l.shadow.needsUpdate=true;
      this.lastSource.copy(l.position);
      this.lastShadow=now;
    }
  }

  // Use real frame intervals, not the simulation's clamped delta. Hysteresis avoids scaling every frame.
  sample(ms:number){
    if(document.hidden||ms<=0||ms>1000)return;
    this.totalMs+=ms; this.frames++;
    if(this.totalMs<1200)return;
    const fps=this.frames*1000/this.totalMs;
    this.frames=this.totalMs=0;
    if(this.debug)this.debug.textContent=fps.toFixed(1)+' FPS · '+this.size.x+'×'+this.size.y;
    if(this.software)return;
    this.badWindows=fps<58?this.badWindows+1:0;
    this.goodWindows=fps>=59.8?this.goodWindows+1:0;
    if((this.badWindows>=2&&this.tier<3)||(this.goodWindows>=15&&this.tier>0)){
      this.tier+=this.badWindows>=2?1:-1;
      this.goodWindows=this.badWindows=0;
      this.resize();
    }
  }

  render(world:T.Scene,camera:T.Camera){
    const r=this.renderer;
    this.key.shadow.autoUpdate=this.tier<2;
    if(this.tier>=2)this.key.shadow.needsUpdate=this.first||this.frame%(this.tier===3?3:2)===0;
    r.setRenderTarget(this.sceneRT);
    r.render(world,camera);
    // Reuse a low-frequency glow buffer under load, then disable glow at the lowest tier.
    if(this.first || this.tier<2 || (this.tier===2 && this.frame%2===0)){
      this.quad.material=this.extract;
      r.setRenderTarget(this.brightRT);
      r.render(this.scene,this.camera);
      this.quad.material=this.blur;
      r.setRenderTarget(this.softRT);
      r.render(this.scene,this.camera);
    }
    this.grade.uniforms.bloom.value=this.tier===3?0:.21;
    this.quad.material=this.grade;
    r.setRenderTarget(null);
    r.render(this.scene,this.camera);
    this.frame++;this.first=false;
  }
  dispose(){
    this.debug?.remove();
    this.key.shadow.dispose();this.local.shadow.dispose();
    this.sceneRT.dispose();this.brightRT.dispose();this.softRT.dispose();
    this.extract.dispose();this.blur.dispose();this.grade.dispose();this.quad.geometry.dispose();
  }
}
