import { basketball } from "./basketball.js";
import { equipment } from "./gear.js";
import { isGroundRider } from "./roster.js";
import { isRider } from "./companions.js";
import { choreography, danceByClip } from "./dancePose.js";
import { jumpSample, jumpPose } from "./jump.js";
import { ridingPose } from "./riding.js";
import { gait } from "./moves.js";
import * as T from "three";
import { lance } from "./companions.js";
import { mount } from "./blades.js";
import { wardrobe } from "./wardrobe.js";
import { wake } from "./wake.js";

export function traveller(gltf, scene, id, weapon) {
  const rig = gltf.scene,
    body = new T.Group(),
    root = new T.Group();
  let beast;
  const hasSeat = isGroundRider(id) || id === "kun" || isRider(id);
  const sword =
      hasSeat || id === "wukong" ? { root: new T.Group() } : weapon ? lance(weapon) : mount(id),
    trail = wake(id, scene);
  rig.scale.setScalar({ riko: 14, keqing: 1.06, tang: 1.11, cord: 0.94, yu: 0.93 }[id] ?? 1);
  body.add(rig);
  root.add(body, sword.root);
  const ball = id === "kun" ? basketball(root, body) : null;
  const gear = equipment(rig, body, id);
  const dancing = choreography(rig, body, id);
  const hand = weapon && rig.getObjectByName("Bip01_R_Hand"),
    grip = new T.Vector3();
  const ride = hasSeat ? ridingPose(body, rig, id) : null;
  const updateCloth = wardrobe(rig, id);
  const bend = jumpPose(rig, body, id);
  const mixer = new T.AnimationMixer(rig);
  const actions = Object.fromEntries(
    gltf.animations.map((clip) => [clip.name, mixer.clipAction(clip)]),
  );
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1.25, 0.94),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { opacity: { value: 0.5 } },
      vertexShader:
        "varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 p;uniform float opacity;void main(){gl_FragColor=vec4(.048,.02,.013,opacity*(1.-smoothstep(.02,.5,distance(p,vec2(.5)))));}",
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  scene.add(root, shadow);
  let current = null,
    gesture = "",
    left = 0,
    lean = 0;
  const { damp, smoothstep } = T.MathUtils;
  function play(name, rate, dt, remoteTime, loop) {
    const next = actions[name] || actions[name.split("_")[0]] || actions.IdleC;
    if (next !== current) {
      const sync =
        current && /^(Walk|Run)/.test(name) && /^(Walk|Run)/.test(current.getClip().name);
      const once = !!gesture && !loop;
      next.clampWhenFinished = once;
      next
        .reset()
        .setLoop(once ? T.LoopOnce : T.LoopRepeat, once ? 1 : Infinity)
        .setEffectiveWeight(1)
        .play();
      if (sync) next.time = (current.time / current.getClip().duration) * next.getClip().duration;
      if (current) {
        const fade = name === "Jump" ? 0.069 : current.getClip().name === "Jump" ? 0.095 : 0.17;
        current.fadeOut(fade);
        next.fadeIn(fade);
      }
      current = next;
    }
    for (const action of Object.values(actions)) {
      if (action === current) continue;
      if (!action.enabled && action.isScheduled()) action.stop();
    }
    if (remoteTime !== undefined) {
      const duration = current.getClip().duration;
      current.time =
        gesture && !loop ? Math.min(remoteTime, duration - 0.0001) : remoteTime % duration;
      current.paused = false;
    }
    current.setEffectiveTimeScale(remoteTime === undefined ? rate : 0);
    mixer.update(dt);
  }
  function perform(name) {
    if (!actions[name]) return;
    if (current === actions[name]) current.reset();
    gesture = name;
    left = Math.max(0.35, actions[name].getClip().duration);
  }
  function pose(frame) {
    const { dt, t, pos, angle, phase, speed, ground, bank, forward, right, run } = frame;
    root.visible = shadow.visible = true;
    left -= dt;
    const song = danceByClip.get(frame.clip);
    gear?.restore?.();
    dancing.restore();
    if (song) gesture = "";
    const jumpTime = frame.clip === "Jump" ? frame.remoteTime : (frame.jumpTime ?? -1);
    if (left <= 0 || phase > 0 || forward || right || jumpTime >= 0) gesture = "";
    let clip = gesture || "IdleC",
      rate = 1;
    if (!gesture && !phase && (forward || right)) {
      clip = gait(id, forward, right, run);
      rate = clip === "Walk_back" ? 1.5 : run ? 1.18 : 1.25;
    }
    if (id === "wukong" && phase > 0.15) clip = "IdleC";
    if (beast && ride && phase > 0.22) {
      clip = "Ride";
      rate = 1;
    }
    if (frame.clip && Object.hasOwn(actions, frame.clip)) {
      clip = frame.clip;
      gesture = /^(IdleC|Walk|Run|Ride)/.test(clip) ? "" : clip;
    }
    bend.restore?.();
    if (jumpTime >= 0) clip = "Jump";
    play(
      clip,
      rate,
      dt,
      jumpTime >= 0
        ? Math.min(
            actions.Jump.getClip().duration - 0.0001,
            jumpSample(id, jumpTime) * actions.Jump.getClip().duration,
          )
        : frame.remoteTime,
      frame.npc,
    );
    const lift = smoothstep(phase, 0.08, 0.78),
      hop = Math.sin(Math.PI * smoothstep(phase, 0.13, 0.94));
    const glide = phase * Math.min(1, speed / 24);
    lean = damp(lean, glide * 0.19, 5, dt);
    root.position.copy(pos);
    root.rotation.set(0, angle, bank * 0.38, "YXZ");
    body.position.set(0.024 * lift, hop * 0.35 + 0.014 * lift, 0);
    body.rotation.set(hop * 0.09, 0, 0);
    bend(jumpTime);
    if (song) dancing.sample(song, frame.remoteTime);
    updateCloth({ ...frame, gesture, lean: beast ? 0 : lean });
    shadow.position.set(pos.x, ground + 0.019, pos.z);
    shadow.material.uniforms.opacity.value =
      (id === "wukong" ? 0.52 * (1 - phase) : 0.52) /
      (1 + Math.abs(pos.y - ground) * (jumpTime >= 0 ? 0.61 : 1));
    shadow.scale.setScalar(jumpTime >= 0 ? 1 + 0.17 * smoothstep(pos.y - ground, 0, 1.5) : 1);
    const draw = smoothstep(phase, 0, 0.61);
    if (beast && !song) {
      if (beast.root.parent !== root) root.add(beast.root);
      beast.step(frame);
      ride?.(beast, frame);
    }
    if (song && beast) beast.root.visible = false;
    ball?.(song, frame.remoteTime);
    gear?.(phase, clip, current.time, song, dt);
    sword.root.visible =
      !hasSeat && id !== "wukong" && !song && !beast && (phase > 0.001 || !!weapon);
    if (sword.root.visible) {
      sword.root.scale.setScalar(draw);
      sword.root.position.set(
        Math.sin(draw * Math.PI) * 0.93,
        -0.047 + 0.8 * (1 - draw),
        -0.6 * (1 - draw),
      );
      sword.root.rotation.set(
        (1 - draw) * 1.36,
        (1 - draw) * Math.PI,
        Math.sin(t * 3) * 0.008 * draw,
      );
      if (hand) {
        root.worldToLocal(hand.getWorldPosition(grip));
        grip.x -= 0.032;
        grip.z += 0.04;
      }
      const attack = /^Attack|^Skill/.test(clip)
        ? Math.sin((Math.PI * current.time) / current.getClip().duration) * 1.21
        : 0;
      sword.flow(t, glide, bank, phase, grip, attack);
    }
    if (!beast && !hasSeat && id !== "wukong") trail.update(frame);
    const cycle = current.time / current.getClip().duration;
    return {
      clip: song?.clip ?? current.getClip().name,
      time: song ? frame.remoteTime : jumpTime >= 0 ? jumpTime : current.time,
      stride: /^(Walk|Run)/.test(clip) ? Math.floor(cycle * 2) : -1,
      mount: beast?.kind || id,
      wing: beast && phase > 0.35 ? beast.wing : -1,
    };
  }
  return {
    id,
    get riding() {
      return isRider(id);
    },
    get groundMount() {
      return isGroundRider(id);
    },
    summon(b) {
      if (beast?.root.parent === root) root.remove(beast.root);
      beast = b;
      trail.reset();
    },
    pose,
    perform,
    hide() {
      trail.reset();
      root.visible = shadow.visible = false;
      gesture = "";
    },
  };
}
