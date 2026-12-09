import * as T from 'three';
import { bindGardenerArms, poseArms } from './gardener-arms.ts';
import { bindGardenerLegs, poseLegs } from './gardener-legs.ts';
import { innerEdge } from '../campaign/bridge/crossing.ts';
import { type Player } from '../core/player.ts';
import { scene } from './scenery.ts';
export function gardener(model: T.Group, prop: T.Object3D) {
  const rig = new T.Group(),
    body = new T.Group();
  const sidestep = { value: 0 },
    feet = { value: new T.Vector2() },
    stride = { value: 0 },
    phase = { value: 0 },
    tool = { value: 0 },
    airborne = { value: 0 };
  const legs: T.Mesh[] = [];
  const hip =
    new T.Box3().setFromObject(model).getSize(new T.Vector3()).z / model.scale.y > 0.72 ? 0.36 : 0.44;
  model.traverse((object) => {
    if (!(object instanceof T.Mesh)) return;
    bindGardenerLegs(object, hip);
    bindGardenerArms(object, hip < 0.4);
    legs.push(object);
    const configure = (source: T.MeshStandardMaterial) => {
      const skin = source.clone();
      skin.customProgramCacheKey = () => 'stormglass-gardener-contacts-v3';
      skin.onBeforeCompile = (shader, renderer) => {
        source.onBeforeCompile(shader, renderer);
        Object.assign(shader.uniforms, { stride, phase, tool, airborne, feet, sidestep });
        shader.vertexShader =
          'uniform vec2 feet; uniform float sidestep, stride, phase, tool, airborne;\n' + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float side = sign(position.z);
          float leg = 1.0-smoothstep(0.12,0.43,position.y);
          float cycle = sin(phase)*side;
          transformed.y += leg*(side < 0. ? feet.x : feet.y);
          transformed.z += cycle*stride*leg*.12*sidestep;`,
        );
      };
      return skin;
    };
    object.material = Array.isArray(object.material)
      ? object.material.map(configure)
      : configure(object.material);
  });
  model.rotation.y = -Math.PI / 2;
  rig.add(body);
  body.add(model, prop);
  scene.add(rig);
  const shadow = new T.Mesh(
    new T.CircleGeometry(0.34, 26),
    new T.MeshBasicMaterial({ color: 0x162322, opacity: 0.34, transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.y = 0.76;
  scene.add(shadow);
  return {
    rig,
    body,
    shadow,
    prop,
    stride,
    phase,
    tool,
    airborne,
    feet,
    sidestep,
    legs,
    flight: 0,
    impact: 0,
    lastVertical: 0,
    wasFlying: false,
  };
}

export type Gardener = ReturnType<typeof gardener>;
// Mesh clones share the character's skin uniforms; only one campaign scene is drawn at a time.
export function copyRig(actor: Gardener, parent: T.Object3D) {
  const rig = actor.rig.clone(true),
    body = rig.children[0] as T.Group;
  const prop = body.children[actor.body.children.indexOf(actor.prop)];
  const shadow = actor.shadow.clone();
  parent.add(rig, shadow);
  const legs: T.Mesh[] = [];
  body.traverse((part) => {
    if (part instanceof T.Mesh && part.geometry.userData.gardenerLegs) legs.push(part);
  });
  return { ...actor, rig, body, prop, shadow, legs, flight: 0, impact: 0, lastVertical: 0, wasFlying: false };
}

export function gait(
  actor: Gardener,
  speed: number,
  vertical: number,
  usingTool: boolean,
  dt: number,
  flying = Math.abs(vertical) > 0.025,
) {
  actor.sidestep.value = 0;
  actor.feet.value.set(0, 0);
  const intensity = Math.min(1, Math.abs(speed) / 2.2);
  actor.stride.value = T.MathUtils.damp(actor.stride.value, intensity, 14, dt);
  actor.phase.value += dt * (intensity > 0 ? Math.min(22, Math.max(5, Math.abs(speed) * 3.55)) : 4);
  actor.tool.value = T.MathUtils.damp(actor.tool.value, usingTool ? 1 : 0, 12, dt);
  actor.airborne.value = Math.min(1, Math.abs(vertical) * 0.4);
  actor.flight = T.MathUtils.damp(actor.flight, flying ? 1 : 0, flying ? 20 : 29, dt);
  actor.impact =
    actor.wasFlying && !flying
      ? T.MathUtils.clamp(-actor.lastVertical * 0.22, 0.25, 1)
      : actor.impact * Math.exp(-13 * dt);
  poseLegs(actor.legs, actor.phase.value, actor.stride.value, actor.flight, vertical, actor.impact);
  poseArms(actor.legs, actor.phase.value, actor.stride.value, actor.tool.value, actor.prop.visible);
  actor.lastVertical = vertical;
  actor.wasFlying = flying;
}
export function moveRig(
  actor: ReturnType<typeof gardener>,
  p: Pick<Player, 'x' | 'y' | 'z' | 'facing' | 'moving' | 'velocity'>,
  _time: number,
  usingTool: boolean,
  dt: number,
  climbing = false,
  relativeSpeed?: number,
  flying = Math.abs(p.velocity) > 0.025,
) {
  const speed = p.moving
    ? Math.hypot(
        p.x - actor.rig.position.x,
        p.z - actor.rig.position.z,
        climbing ? p.y - actor.rig.position.y : 0,
      ) / Math.max(dt, 0.001)
    : 0;
  actor.rig.position.set(p.x, p.y, p.z);
  actor.rig.rotation.y +=
    Math.atan2(Math.sin(p.facing - actor.rig.rotation.y), Math.cos(p.facing - actor.rig.rotation.y)) *
    Math.min(1, dt * 15);
  gait(actor, relativeSpeed ?? speed, p.velocity, usingTool, dt, flying);
  actor.body.position.y = 0;
  actor.body.rotation.x = 0.07 * actor.stride.value - 0.045 * actor.tool.value;
  actor.body.rotation.z = Math.sin(actor.phase.value) * actor.stride.value * 0.038;
  actor.prop.rotation.x = -actor.tool.value * 0.23;
  actor.shadow.visible = Math.abs(p.x) >= innerEdge;
  actor.shadow.position.set(p.x, 0.012, p.z);
}
