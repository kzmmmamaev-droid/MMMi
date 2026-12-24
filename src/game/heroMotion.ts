import {runSpring} from './runSpring';
import {NO_JUMP,type JumpPose} from './heroJump';
import {heroRunProfile} from './heroAvatar';
import {locomotionCadence} from './locomotionCadence';
import { Group, MathUtils, Object3D,Quaternion,Euler } from 'three';
import type { ArticulatedActor } from './models';
import type { HeroClassId } from './types';
import {swordArc,type SlashDirection} from './heroCombatPose';

const TAU = 2 * Math.PI;
const { damp, clamp, lerp, smoothstep } = MathUtils;
const gaits = {
  warrior: { stride: 3.34, lean: 0.24, swing: 0.51, flex: 0.81, lift: 0.22 },
  rogue: { stride: 3.45, lean: 0.29, swing: 0.7, flex: 1.04, lift: 0.28 },
  mage: { stride: 3.17, lean: 0.22, swing: 0.43, flex: 0.68, lift: 0.19 },
  necromancer: { stride: 3.26, lean: 0.24, swing: 0.48, flex: 0.8, lift: 0.21 },
};

// Subdivide the existing model without replacing gear or moving it in the bind pose.
function joint(parent: Object3D, y: number, name: string, part: (o: Object3D) => boolean) {
  const pivot = new Group();
  pivot.name = name;
  pivot.position.y = y;
  for (const child of [...parent.children]) {
    if (!part(child)) continue;
    child.position.y -= y;
    pivot.add(child);
  }
  parent.add(pivot);
  return pivot;
}

export class HeroMotion {
  private readonly torso: Group;
  private readonly elbows: Group[];
  private readonly ankles: Group[];
  private phase = 0;
  private run = 0;
  private forward = 1;
  private side = 0;
  private thrust = 0;
  private pelvisY = 0;
  private channel = 0;
  private readonly dagger?: Object3D;
  private readonly gait: typeof gaits.warrior;
  constructor(
    private actor: ArticulatedActor,
    private kind: HeroClassId,
  ) {
    this.gait = gaits[kind];
    this.torso = joint(actor.bodyGroup, 0.76, 'spine', (o) => o !== actor.leftLeg && o !== actor.rightLeg);
    this.elbows = [actor.leftArm, actor.rightArm].map((arm) =>
      joint(arm, -0.25, 'elbow', (o) => o.position.y < -0.21),
    );
    if (kind === 'rogue') this.dagger = this.elbows[0].children.find((part) => part.position.z > 0.2);
    this.ankles = [actor.leftKnee!, actor.rightKnee!].map((knee) =>
      joint(knee, -0.3, 'ankle', (o) => o.position.y < -0.278),
    );
  }

  update(
    dt: number,
    time: number,
    dx: number,
    dz: number,
    yaw: number,
    progress: number,
    combo: number,
    skill: boolean,
    slashDirection:SlashDirection=1,
    jump:JumpPose=NO_JUMP,
  ) {
    const a = this.actor,
      gait = this.gait;
    const rogue = this.kind === 'rogue',
      warrior = this.kind === 'warrior';
    const ranged = !rogue && !warrior;
    const distance = Math.hypot(dx, dz);
    const speed = Math.min(30, distance / Math.max(0.001, dt));
    const pace = smoothstep(speed, 0, 6.2);
    this.run = damp(this.run, Math.min(1, speed / 2), 16, dt);
    const run = this.run*(1-jump.weight);
    if (distance > 0.00001) {
      this.forward = damp(this.forward, (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / distance, 18, dt);
      this.side = damp(this.side, (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / distance, 18, dt);
    }
    const profile=heroRunProfile(this.kind,speed);
    const maxStride = lerp(1.38, gait.stride, pace)*(1+.17*profile.fast)*(1+Math.min(.30,Math.max(0,speed/(rogue?7.5:6.4)-1)*.6));
    const cadence=locomotionCadence(speed,Math.min(maxStride,2*lerp(.325,.405,profile.fast)/profile.stance));
    const stride=cadence.distance;
    this.phase = (this.phase + cadence.cycles*dt*(1-jump.weight)) % 1;
    const cycle = TAU * (this.phase - 0.115);
    const swing = -Math.sin(cycle) * run;
    const breath = Math.sin(time * 2.7) * (1 - run);
    // Gather, drive through the target, then let the weapon decelerate.
    const wind = smoothstep(progress, 0, 0.24) * (1 - smoothstep(progress, 0.24, 0.46));
    const hit = smoothstep(progress, 0.22, 0.46) * (1 - smoothstep(progress, 0.5, 0.96));
    const follow = smoothstep(progress, 0.39, 0.66) * (1 - smoothstep(progress, 0.66, 1));
    const sweep = wind - 0.92 * follow;
    const reverse = warrior&&!skill?slashDirection<0:combo===0;
    const offhand = rogue && reverse && !skill && !a.shieldPivot?.visible;
    const strength = skill ? 1.12 : combo === 2 ? 1 : 0.87;
    // The staff is used as a physical weapon for basic attacks; only spells use the channel pose.
    const casting = ranged && skill;
    this.channel = damp(this.channel, casting && progress < 1 ? 1 : 0, casting && progress < 1 ? 17 : 8, dt);
    const strike = hit * strength * (casting ? 0.35 : 1);
    const twist = (offhand || (reverse && !casting) ? -1 : 1) * sweep * strength;
    const pulse = casting ? 0.44 : 1;
    this.thrust = damp(this.thrust, strike * pulse, 26, dt);
    const weight = this.thrust;
    const dip = (1 + Math.cos(cycle * 2)) * 0.5;
    const compression = run * (0.016 + 0.036 * dip) + 0.044 * weight + 0.026 * wind * pulse;
    a.bodyGroup.position.set(
      0.03 * Math.cos(cycle) * run + 0.035 * twist,
      -0.009 - compression + 0.005 * breath,
      0.092 * weight - 0.033 * wind * pulse,
    );
    const support=profile.stance,reach=Math.min(lerp(.325,.405,profile.fast),stride*support*.5);
    const fast=smoothstep(speed,3.8,rogue?7.5:6.4);
    const spring=runSpring(this.phase,support,pace,fast)*run*(1-.65*hit);
    // Keep the planted ankle at its nominal ground-relative height as the
    // support knee compresses. With neither foot planted the pelvis follows
    // the existing flight arc, blending continuously into the next landing.
    for(let i=0;i<2;i++){
      const phase=(this.phase+i*.5)%1,sign=i===0?-1:1;
      if(phase>=support)continue;
      const u=phase/support;
      const travel=run*reach*(1-2*u);
      const brace=(1-run)*(.085*weight+.048*wind*pulse);
      const z=travel*this.forward-sign*brace-a.bodyGroup.position.z;
      const side=travel*this.side+sign*brace*.5-a.bodyGroup.position.x;
      const knee=MathUtils.degToRad(22+23*Math.sin(Math.PI*u)**1.4);
      const len2=.34**2+.30**2+2*.34*.30*Math.cos(knee);
      const down=Math.sqrt(Math.max(0,len2-z*z-side*side));
      a.bodyGroup.position.y=lerp(a.bodyGroup.position.y,down-.64,run);
    }
    this.pelvisY=damp(this.pelvisY,a.bodyGroup.position.y+spring,38,dt);
    a.bodyGroup.position.y=this.pelvisY-.10*jump.crouch-.025*jump.tuck;
    this.torso.rotation.set(
      0.018 + .16*jump.crouch+.10*jump.tuck+gait.lean * run + 0.028 * run * Math.cos(2 * cycle) + 0.18 * weight - 0.105 * wind * pulse,
      -0.16 * swing + 0.53 * twist * pulse - 0.18 * strike * (offhand ? -1 : 1),
      -0.047 * Math.cos(cycle) * run - 0.092 * twist * pulse,
      'YXZ',
    );
    if (a.headGroup) {
      a.headGroup.rotation.x = -this.torso.rotation.x * 0.62;
      a.headGroup.rotation.y = -this.torso.rotation.y * 0.61;
    }
    if (a.cape) {
      a.cape.rotation.x =
        0.12 + run * (0.37 + 0.09 * Math.sin(cycle * 2 - 0.55)) + 0.16 * weight + 0.025 * breath;
      a.cape.rotation.z = -this.torso.rotation.y * 0.36;
    }

    for (let i = 0; i < 2; i++) {
      const sign = i === 0 ? -1 : 1;
      const hip = i === 0 ? a.leftLeg : a.rightLeg;
      const knee = i === 0 ? a.leftKnee! : a.rightKnee!;
      const arm = i === 0 ? a.leftArm : a.rightArm;
      const phase = (this.phase + i * 0.5) % 1;
      // Stance tracks world travel. During recovery the heel lifts before the knee extends.
      const flight = clamp((phase - support) / (1 - support), 0, 1);
      const track =
        phase < support
          ? 1 - (2 * phase) / support
          : -1 + 2 * smoothstep(flight, 0.13, 0.86) - 0.15 * Math.sin(TAU * flight);
      const lift = Math.sin(Math.PI * flight) ** 2 * (1 + 0.36 * Math.sin(TAU * flight));
      const travel = run * reach * track;
      const brace = (1 - run) * (0.085 * weight + 0.048 * wind * pulse);
      const z = travel * this.forward - sign * brace - a.bodyGroup.position.z + (i===1?.11:-.07)*jump.tuck;
      const side = travel * this.side + sign * brace * 0.5 - a.bodyGroup.position.x;
      let down = 0.64 + a.bodyGroup.position.y - lift * run * lerp(0.07, gait.lift, pace) - spring - (i===1?.19:.14)*jump.tuck;
      // Solve hip and knee against a fixed ankle target (thigh .34, shin .30).
      const u=phase<support?phase/support:flight;
      const desired=phase<support?18:
        22+76*Math.sin(Math.PI*u)**1.2;
      const desiredRad=MathUtils.degToRad(desired)*run;
      const maxLen2=.34**2+.30**2+2*.34*.30*Math.cos(desiredRad);
      down=Math.min(down,Math.sqrt(Math.max(.01,maxLen2-z*z-side*side)));
      const vertical = Math.hypot(down, side);
      const len=clamp(Math.hypot(vertical,z),.14,.63995);
      const bend=Math.acos(clamp((len*len-.34**2-.30**2)/(.68*.30),-1,1));
      const pitch = -Math.atan2(z, vertical) - Math.atan2(0.3 * Math.sin(bend), 0.34 + 0.3 * Math.cos(bend));
      const roll = Math.atan2(side, down);
      hip.rotation.set(pitch, 0, roll, 'ZXY');
      knee.rotation.x = bend;
      this.ankles[i].rotation.set(-pitch - bend + 0.69 * lift * run, 0, -roll, 'XYZ');

      const drive = -sign * swing;
      const active = offhand ? i === 0 : i === 1;
      const shield = !!a.shieldPivot?.visible && i === 0;
      const focus = this.kind === 'necromancer' && i === 0;
      const pump = gait.swing * (1+.22*fast) * (shield ? 0.54 : ranged && i === 1 ? 0.68 : 1);
      let shoulder = 0.06 + pump * drive + 0.25 * run + 0.024 * breath+.22*jump.crouch-.42*jump.tuck;
      if (ranged) shoulder -= this.channel * (i === 1 ? 0.49 : 0.27);
      let elbow = -(shield ? 0.61 : focus ? 0.68 : 0.29) - run * (gait.flex - 0.29) + 0.15 * drive;
      elbow-=.30*jump.crouch+.48*jump.tuck;
      let turn = sign * 0.12;
      if (active) {
        shoulder += 0.48 * wind * pulse - (casting ? 0.76 : 1.22) * strike - 0.28 * follow;
        elbow += -0.49 * wind * pulse + (0.13 + 0.28 * run) * hit;
        turn += sign * (reverse && !offhand ? -1 : 1) * (casting ? 0.18 : 0.86) * sweep;
      } else {
        shoulder += (shield ? -0.36 : 0.39) * strike - 0.22 * wind;
        elbow -= 0.28 * hit;
        turn += sign * 0.21 * hit;
      }
      arm.rotation.set(
        shoulder,
        turn,
        sign * (0.15 + 0.075 * run + 0.19 * wind * pulse + 0.12 * hit * pulse),
        'YXZ',
      );
      if(warrior&&!skill&&i===1){
        const arc=swordArc(progress,slashDirection);
        arm.rotation.y=lerp(arm.rotation.y,arc.handAngle,arc.weight);
        arm.rotation.x=lerp(arm.rotation.x,-1.02+arc.handHeight,arc.weight);
      }
      this.elbows[i].rotation.x = elbow;
      if (i === 0 && this.dagger) {
        this.dagger.rotation.x = Math.PI / 2 - (shoulder + elbow) * 0.88 - 0.16;
      }
      if (i === 1) {
        // Keep the grip stable as the elbow folds. Blade sweeps through the aim line.
        a.weaponPivot.rotation.set(
          -(shoulder + elbow) * 0.88 - (ranged ? 0.06 : 0.28) - 0.52 * wind * pulse + 0.36 * hit * pulse,
          active ? (casting ? 0.08 : 0.42) * sweep : 0,
          -0.13 - 0.18 * follow * pulse,
          'YXZ',
        );
        if(warrior&&!skill&&progress<1){
          const arc=swordArc(progress,slashDirection);
          a.weaponPivot.parent!.updateWorldMatrix(true,false);
          const world=a.root.getWorldQuaternion(new Quaternion()).multiply(new Quaternion().setFromEuler(new Euler(arc.bladePitch,arc.bladeAngle,.10*slashDirection,'YXZ')));
          const local=a.weaponPivot.parent!.getWorldQuaternion(new Quaternion()).invert().multiply(world);
          a.weaponPivot.quaternion.slerp(local,arc.weight);
        }
      }
    }
  }
}
