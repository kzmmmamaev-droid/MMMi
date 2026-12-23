# Run: blender -b --python scripts/rig-imported-monsters.py -- /path/to/asset-workdir
# Place the original ten GLB files in asset-workdir/raw. Output: rigged/*.glb.
# Blender batch rigging for the supplied character sheets; world axes X right,
# Y back, Z up. Hand fitted landmarks and separate rigid weapon weights.
import bpy, math, os, glob, json
from mathutils import Vector, Quaternion
from collections import defaultdict
from math import sin,cos,pi
V=Vector
import sys
BASE=os.path.abspath(sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else 'new_mobs')
# name, body center X, pelvis, chest, neck, head, shoulder x/y/z, elbow, wrist, hip x/y/z,knee,ankle (offset from center x)
defs={
12:('lich',-.07,(0,.07,.19),(0,.045,.45),(0,.01,.65),(0,-.045,.76),(.21,.02,.56),(.43,.025,.55),(.65,.015,.55),(.13,.06,.12),(.15,.06,-.27),(.17,.05,-.62)),
13:('demon',0,(0,.04,-.15),(0,.01,.14),(0,-.025,.30),(0,-.085,.37),(.29,.005,.23),(.57,.00,.22),(.82,-.005,.20),(.15,.03,-.20),(.23,-.025,-.43),(.23,.015,-.65)),
14:('lich2',-.035,(0,.075,.19),(0,.045,.45),(0,.015,.65),(0,-.05,.77),(.23,.025,.56),(.44,.025,.55),(.69,.01,.55),(.13,.06,.12),(.15,.06,-.27),(.18,.05,-.61)),
15:('goblin',.075,(0,.045,-.07),(0,.035,.16),(0,-.02,.27),(0,-.08,.40),(.22,.015,.28),(.46,.005,.28),(.73,-.005,.27),(.15,.025,-.13),(.19,-.015,-.40),(.22,.025,-.65)),
16:('ghoul',0,(0,.105,-.16),(0,-.005,-.015),(0,-.08,.105),(0,-.19,.175),(.22,-.015,.15),(.53,-.035,.13),(.82,-.04,.115),(.12,.10,-.18),(.135,.02,-.40),(.16,.12,-.57)),
17:('golem',0,(0,.06,-.15),(0,.035,.11),(0,-.055,.27),(0,-.15,.28),(.31,.005,.22),(.60,-.01,.22),(.82,-.04,.18),(.19,.035,-.19),(.23,-.015,-.40),(.22,.02,-.64)),
18:('orc',-.155,(0,.055,-.10),(0,.025,.13),(0,-.035,.25),(0,-.06,.31),(.22,.01,.185),(.43,.015,.18),(.65,.0,.175),(.135,.025,-.155),(.18,-.015,-.35),(.20,.015,-.53)),
}
quad={
20:('wolf',-.015,(-.40,.19),(.39,.04),(.24,-.38,-.24),(.22,-.42,-.62),(.20,.27,-.23),(.20,.48,-.59),(-.58,.27),(-.73,.34),(.68,.02),(.92,-.31)),
21:('bear',-.03,(-.37,.15),(.52,.12),(.28,-.38,-.23),(.27,-.42,-.53),(.28,.49,-.23),(.29,.66,-.52),(-.62,.31),(-.86,.28),(.75,.10),(.87,.07))
}
def comp_groups(mesh,pts):
 par=list(range(len(pts)))
 def root(i):
  while par[i]!=i:par[i]=par[par[i]];i=par[i]
  return i
 def merge(i,j):
  i,j=root(i),root(j)
  if i!=j:par[j]=i
 seen={}
 for i,v in enumerate(pts):
  k=tuple(round(x,5) for x in v)
  if k in seen:merge(i,seen[k])
  else:seen[k]=i
 for e in mesh.edges:merge(*e.vertices)
 groups=defaultdict(list)
 for i in range(len(pts)):groups[root(i)].append(i)
 return sorted(groups.values(),key=len,reverse=True)
def segment_dist(p,a,b):
 d=b-a;u=max(0,min(1,(p-a).dot(d)/max(d.length_squared,1e-8)))
 return (p-a-d*u).length_squared
def make(id):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.gltf(filepath=BASE+f'/raw/model ({id}).glb')
 mesh=next(o for o in bpy.context.scene.objects if o.type=='MESH')
 bpy.context.view_layer.objects.active=mesh;mesh.select_set(True);bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
 pts=[v.co.copy() for v in mesh.data.vertices]; groups=comp_groups(mesh.data,pts)
 weapon=set(groups[1]) if id in [12,14,15,18] else set()
 body=[pts[i] for i in range(len(pts)) if i not in weapon];ground=min(p.z for p in body)
 center=defs[id][1] if id in defs else quad[id][1] if id in quad else 0
 offset=V((center,0,ground))
 points={}
 def pt(v):return V(v)-offset
 def add(name,a,b,parent=None):
  points[name]=(pt(a),pt(b),parent)
 # Root translated in Z only, pelvis/body remains distinct.
 add('Root',(center,0,ground),(center,0,ground+.12))
 arms=[];legs=[];special=[]; robe=id in [12,14]
 if id in defs:
  name,center,h,c,n,hd,sh,el,wr,hip,kn,ank=defs[id]
  def C(v,s=1):return (center+v[0]*s,v[1],v[2])
  add('Hips',C(h),C(c),'Root');add('Chest',C(c),C(n),'Hips');add('Neck',C(n),C(hd),'Chest')
  add('Head',C(hd),(center,hd[1],max(p.z for p in body)),'Neck')
  for s,side in [(1,'L'),(-1,'R')]:
   shoulder,elbow,wrist=map(lambda x:C(x,s),(sh,el,wr))
   tip=(center+s*(wr[0]+.10),wr[1],wr[2])
   add('UpperArm'+side,shoulder,elbow,'Chest');add('Forearm'+side,elbow,wrist,'UpperArm'+side);add('Hand'+side,wrist,tip,'Forearm'+side)
   arms.append((s,side))
   if robe:
    add('Hem'+side,C((.10,.06,.15),s),C((.23,.12,ground+.06),s),'Hips')
   else:
    a,b,c0=map(lambda x:C(x,s),(hip,kn,ank)); end=(c0[0],c0[1]-.12,ground+.025)
    add('Thigh'+side,a,b,'Hips');add('Shin'+side,b,c0,'Thigh'+side);add('Foot'+side,c0,end,'Shin'+side)
    legs.append(('Thigh'+side,'Shin'+side,'Foot'+side,s,False))
  if weapon:
   side='R' if id==15 else 'L';s=-1 if side=='R' else 1
   wpts=[pts[i] for i in weapon];mn=V(tuple(min(p[k] for p in wpts) for k in range(3)));mx=V(tuple(max(p[k] for p in wpts) for k in range(3)))
   grip=(mn+mx)/2;grip.z=mn.z+(mx.z-mn.z)*(.48 if robe else .24 if id==15 else .38)
   wrist=V(C(wr,s)); hand=wrist+V((s*.045,0,0))
   inv=Quaternion(V((0,1,0)),math.radians(-s*(66 if robe else 72)))
   # Tilt the weapon forward in relaxed grip, leaving room by the shoulder.
   carry=Quaternion(V((1,0,0)),math.radians(13 if robe else 30))
   for i in weapon:pts[i]=hand+inv@carry@(pts[i]-grip)
 elif id in quad:
  name,center,front,back,fk,fa,hk,ha,neck,head,tail,end=quad[id]
  F=lambda yz:(center,yz[0],yz[1])
  add('Body',F(back),F(front),'Root');add('Neck',F(front),F(neck),'Body')
  add('Head',F(neck),F(head),'Neck');add('Tail',F(tail),F(end),'Body')
  for s,side in [(1,'L'),(-1,'R')]:
   for prefix,hyz,k,ank in [('Front',front,fk,fa),('Hind',back,hk,ha)]:
    hip=(center+s*k[0],hyz[0],hyz[1]);knee=(center+s*k[0],k[1],k[2]);ankle=(center+s*ank[0],ank[1],ank[2]);toe=(ankle[0],ankle[1]-.13,ground+.02)
    a,b,c0=prefix+'Upper'+side,prefix+'Lower'+side,prefix+'Paw'+side
    add(a,hip,knee,'Body');add(b,knee,ankle,a);add(c0,ankle,toe,b)
    legs.append((a,b,c0,s,prefix=='Front'))
 else:
  name='spider';add('Body',(0,.30,.03),(0,-.27,.05),'Root');add('Head',(0,-.27,.05),(0,-.52,-.10),'Body')
  # Three visible articulated walking legs per side in the supplied mesh.
  joints=[
   ((-.20,-.31,.015),(-.32,-.53,-.03),(-.40,-.72,-.30),(-.44,-.87,-.54)),
   ((-.22,-.18,-.025),(-.43,-.23,-.08),(-.70,-.31,-.29),(-.95,-.47,-.54)),
   ((-.22,.055,-.055),(-.44,.05,-.12),(-.70,.21,-.33),(-.97,.49,-.54)),
   ((.20,-.31,.015),(.37,-.49,-.035),(.53,-.64,-.29),(.65,-.77,-.54)),
   ((.21,-.18,-.025),(.40,-.23,-.08),(.62,-.28,-.30),(.90,-.34,-.54)),
   ((.22,.05,-.055),(.45,.06,-.12),(.66,.16,-.33),(.97,.22,-.54))]
  for j,chain in enumerate(joints):
   side='L' if j>=3 else 'R';s=1 if j>=3 else -1
   a,b,c0=f'Leg{j}Upper',f'Leg{j}Middle',f'Leg{j}Tip'
   add(a,chain[0],chain[1],'Body');add(b,chain[1],chain[2],a);add(c0,chain[2],chain[3],b)
   special.append((a,b,c0,s,j))
 for v,p in zip(mesh.data.vertices,pts):v.co=p-offset
 # Fit each vertex with only plausible neighboring chains; same position
 # gives same weights on UV seams. Weapons always have one rigid influence.
 rigdata=bpy.data.armatures.new(name+'Skeleton');rig=bpy.data.objects.new(name+'Rig',rigdata)
 bpy.context.collection.objects.link(rig);bpy.context.view_layer.objects.active=rig;rig.select_set(True);mesh.select_set(False)
 bpy.ops.object.mode_set(mode='EDIT')
 for n,(a,b,par) in points.items():
  bone=rigdata.edit_bones.new(n);bone.head=a;bone.tail=b
  if par:bone.parent=rigdata.edit_bones[par]
 bpy.ops.object.mode_set(mode='OBJECT')
 vg={n:mesh.vertex_groups.new(name=n) for n in points if n!='Root'}
 def allowed(p):
  x,y,z=p;side='L' if x>=0 else 'R';ax=abs(x)
  if id in defs:
   sh,el,wr=defs[id][6:9]; sz=sh[2]-ground;hz=defs[id][2][2]-ground
   if id==15 and z+ground>.345:return ['Head']
   if id==16 and z+ground>.20 and ax<.21:return ['Head','Neck']
   if ax>sh[0]*.90 and (z>sz-.15 or (robe and ax>sh[0]*1.36 and z>hz-.19)):
    return ['Chest','UpperArm'+side,'Forearm'+side,'Hand'+side] if ax<sh[0]*1.24 else ['UpperArm'+side,'Forearm'+side,'Hand'+side]
   if z< hz-.035:
    return ['Hips','Hem'+side] if robe else ['Hips','Thigh'+side,'Shin'+side,'Foot'+side]
   return ['Hips','Chest','Neck','Head']+(['Hem'+side] if robe else [])
  if id in quad:
   front,back=quad[id][2:4];frontness='Front' if y<(front[0]+back[0])/2 else 'Hind'
   if z<.62 and abs(x)>.10:
    return ['Body',frontness+'Upper'+side,frontness+'Lower'+side,frontness+'Paw'+side] if z>.42 else [frontness+'Upper'+side,frontness+'Lower'+side,frontness+'Paw'+side]
   return ['Body','Neck','Head','Tail']
  return ['Body','Head'] if ax<.28 else ['Body']+[n for a,b,c,s,j in special if s==(1 if x>=0 else -1) for n in (a,b,c)]
 weights=[]
 for i,v in enumerate(mesh.data.vertices):
  p=v.co
  if i in weapon:
   weights.append({'Hand'+('R' if id==15 else 'L'):1});continue
  dist=sorted((segment_dist(p,*points[n][:2]),n) for n in allowed(p))
  best=dist[0][0]; selected=dist[:3]
  # Decay sharply beyond the nearest segment, avoiding cross-limb bridges.
  width=.068 if id in defs else .076
  vals=[(n,math.exp(-(d-best)/(width*width))) for d,n in selected if d-best<width*width*4]
  total=sum(w for n,w in vals)
  weights.append({n:w/total for n,w in vals})
 # Weld weight neighborhoods across UV splits (without modifying geometry/UVs).
 neighbors=[set() for _ in pts];seen={}; aliases=defaultdict(list)
 for i,p in enumerate(pts):
  k=tuple(round(q,5) for q in p);aliases[k].append(i)
 for e in mesh.data.edges:
  a,b=e.vertices;neighbors[a].add(b);neighbors[b].add(a)
 for group in aliases.values():
  nb=set().union(*(neighbors[i] for i in group))
  for i in group:neighbors[i]=nb
 for repeat in range(3):
  result=[]
  for i,w in enumerate(weights):
   if i in weapon or (id==15 and mesh.data.vertices[i].co.z+ground>.345):result.append(w);continue
   nb=neighbors[i];combined={n:v*.55 for n,v in w.items()}
   for j in nb:
    if j in weapon:continue
    for n,v in weights[j].items():combined[n]=combined.get(n,0)+v*.45/max(1,len(nb))
   vals=sorted(combined.items(),key=lambda x:-x[1])[:4];total=sum(v for n,v in vals)
   result.append({n:v/total for n,v in vals})
  weights=result
 if id==12:
  from mathutils.kdtree import KDTree
  tree=KDTree(len(groups[0]))
  for i in groups[0]:tree.insert(mesh.data.vertices[i].co,i)
  tree.balance()
  for group in groups[2:]:
   for i in group:
    _,j,_=tree.find(mesh.data.vertices[i].co);weights[i]=weights[j].copy()
 for i,w in enumerate(weights):
  for n,v in w.items():vg[n].add([i],v,'REPLACE')
 mesh.parent=rig; mod=mesh.modifiers.new('Skin','ARMATURE');mod.object=rig;mod.use_deform_preserve_volume=False
 # Downsample the supplied textures, retain color and PBR maps. GLB exporter
 # JPEG-compresses color; generated normal/roughness maps remain supported.
 for im in bpy.data.images:
  if im.size[0]>768 or im.size[1]>768:
   ratio=768/max(im.size);im.scale(max(1,round(im.size[0]*ratio)),max(1,round(im.size[1]*ratio)));im.pack()
 # Rotation in rest-model axes, converted into each bone's local frame.
 bones=rig.pose.bones;basis={n:rigdata.bones[n].matrix_local.to_quaternion() for n in points}
 def delta(n, axis,deg):return Quaternion(V(axis),math.radians(deg))
 def setq(n,q):
  b=basis[n];bones[n].rotation_quaternion=b.inverted()@q@b
 def rot(n,x=0,y=0,z=0):setq(n,delta(n,(1,0,0),x)@delta(n,(0,1,0),y)@delta(n,(0,0,1),z))
 def solve(a,b,c,phase,reach,lift,rootZ,quadpole=False):
  hip=points[a][0];knee=points[b][0];ank=points[c][0];d1=knee-hip;d2=ank-knee;l1=d1.length;l2=d2.length
  u=phase%1; stance=.62
  z=reach*(1-2*u/stance) if u<stance else reach*(-1+2*(u-stance)/(1-stance))
  vert=0 if u<stance else lift*sin(pi*(u-stance)/(1-stance))
  target=ank+V((0,-z,vert-rootZ));d=target-hip;length=max(abs(l1-l2)+.001,min(l1+l2-.001,d.length));axis=d.normalized()
  pole=V((0,1 if quadpole else -1,0));pole=(pole-axis*pole.dot(axis)).normalized()
  along=(l1*l1+length*length-l2*l2)/(2*length);bend=math.sqrt(max(0,l1*l1-along*along));k=hip+axis*along+pole*bend
  q1=d1.rotation_difference(k-hip);q2=d2.rotation_difference(hip+axis*length-k)
  setq(a,q1);setq(b,q1.inverted()@q2);setq(c,q2.inverted())
 def pose(clip,t):
  for b in bones:b.rotation_mode='QUATERNION';b.rotation_quaternion=(1,0,0,0);b.location=(0,0,0)
  travel=clip in ('Walk','Creep');amp=1 if clip=='Walk' else .34 if clip=='Creep' else 0
  stride=sin(t*2*pi);breath=sin(t*2*pi);wind=hit=0
  if clip=='Attack':
   wind=sin(pi*min(1,t/.5)) if t<.5 else 0
   # windup reaches its maximum immediately before the hit
   wind=max(0,1-abs(t-.36)/.36)
   hit=max(0,1-abs(t-.52)/.48)
  hurt=sin(pi*t) if clip=='Hurt' else 0
  rootZ=0
  if id in defs:
   if not robe:
    rootZ=-.025*amp+.012*amp*cos(t*4*pi)
    for a,b,c,s,_ in legs:
     reach=(.20 if id in [13,17] else .15)*amp
     solve(a,b,c,t+(0 if s==1 else .5),reach,(.10 if id in [13,17] else .085)*amp,rootZ)
   else:
    rootZ=.018*sin(2*pi*t)+.014*amp*sin(4*pi*t)
    for s,side in arms:rot('Hem'+side,2.1*breath+4*amp*stride*s,3*amp*stride*s,0)
   rot('Chest',2*breath*(1-amp)+5*amp-14*wind+18*hit-9*hurt,0,6*stride*amp+18*wind-17*hit)
   rot('Neck',-3*amp+3*hurt,0,0);rot('Head',2*breath+3*amp-8*hit,0,4*breath*(1-amp))
   for s,side in arms:
    lower=66 if robe else 72 if id in [15,18] else 69 if id==17 else 77
    arm= (21 if id not in [17,13] else 16)*stride*s*amp+2*breath
    arm+=(-58 if robe else -80)*wind+(38 if robe else 48)*hit
    # In Blender, positive rotation about X sends a hanging arm forward.
    rot('UpperArm'+side,-arm,s*(lower-13*wind-8*hit),0)
    rot('Forearm'+side,0,0,-s*(10+20*wind+10*hit+8*amp*max(0,stride*s)))
    rot('Hand'+side,0,0,-s*4)
  elif id in quad:
   rootZ=-.015*amp+.008*amp*cos(4*pi*t)
   for a,b,c,s,front in legs:
    stagger=(0 if (s==1)==front else .5)
    solve(a,b,c,t+stagger,(.20 if id==20 else .18)*amp,.075*amp,rootZ,front)
   rot('Neck',2*breath-10*wind+15*hit-6*hurt,0,4*stride*amp);rot('Head',2*breath-12*wind+18*hit,0,2*stride)
   rot('Tail',5*breath,0,12*breath+10*stride*amp)
  else:
   rootZ=.008*amp*cos(4*pi*t)
   for a,b,c,s,j in special:
    phase=(t+((j%3+(s==1))%2)*.5)%1
    sw=sin(phase*2*pi);up=max(0,-cos(phase*2*pi))
    rot(a,0,-s*5*up*amp,s*15*sw*amp);rot(b,0,-s*12*up*amp,s*5*sw*amp);rot(c,0,s*10*up*amp,0)
   rot('Head',2*breath-10*wind+17*hit,0,3*stride*amp)
  bones['Root'].location=basis['Root'].inverted()@V((0,0,rootZ))
 rig.animation_data_create()
 clips=[('Idle',3),('Creep',1),('Walk',1),('Attack',1),('Hurt',.5)]
 for clip,duration in clips:
  action=bpy.data.actions.new(clip);rig.animation_data.action=action
  num=round(duration*24)
  for f in range(num+1):
   pose(clip,f/num)
   for b in bones:
    b.keyframe_insert('rotation_quaternion',frame=f+1,group=b.name);b.keyframe_insert('location',frame=f+1,group=b.name)
  rig.animation_data.action=None
  track=rig.animation_data.nla_tracks.new();track.name=clip;track.strips.new(clip,1,action);track.mute=True
 rig.animation_data.action=None
 # Export one NLA track per named clip. Blender omits muted tracks, so unmute.
 for track in rig.animation_data.nla_tracks:track.mute=False
 scene=bpy.context.scene;scene.render.fps=24
 os.makedirs(BASE+'/rigged',exist_ok=True)
 bpy.ops.export_scene.gltf(filepath=BASE+'/rigged/'+name+'.glb',export_format='GLB',export_animations=True,export_animation_mode='NLA_TRACKS',export_image_format='JPEG',export_jpeg_quality=85,export_yup=True,export_apply=True)
 print('DONE',id,name,len(points),len(pts),flush=True)
 # Render actual relaxed walk pose (no NLA override) from front / side for review.
 for tr in rig.animation_data.nla_tracks:tr.mute=True
 scene.frame_set(1);pose('Walk',.18);bpy.context.view_layer.update()
 scene.render.engine='BLENDER_WORKBENCH';scene.display.shading.light='STUDIO';scene.display.shading.color_type='TEXTURE';scene.display.shading.show_cavity=True
 scene.render.resolution_x=360;scene.render.resolution_y=360;scene.render.resolution_percentage=100
 cam=bpy.data.objects.new('Camera',bpy.data.cameras.new('Camera'));scene.collection.objects.link(cam);scene.camera=cam;cam.data.type='ORTHO';cam.data.ortho_scale=2.45
 mid=V((0,0,(max(p.z for p in body)-ground)*.5))
 cam.location=mid+V((3,-6,1.3));cam.rotation_euler=(mid-cam.location).to_track_quat('-Z','Y').to_euler()
 scene.render.filepath=BASE+'/rigged/'+name+'-walk.png';bpy.ops.render.render(write_still=True)
for id in range(12,22):
 try:make(id)
 except Exception:
  import traceback;traceback.print_exc();raise
