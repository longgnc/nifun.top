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
  const sword = weapon ? lance(weapon) : mount(id),
    trail = wake(id, scene);
  rig.scale.setScalar({ riko: 14, keqing: 1.06, tang: 1.11, cord: 0.94, yu: 0.93 }[id]);
  body.add(rig);
  root.add(body, sword.root);
  const updateCloth = wardrobe(rig, id);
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
  function play(name, rate, dt) {
    const next = actions[name] || actions[name.split("_")[0]] || actions.IdleC;
    if (next !== current) {
      const sync =
        current && /^(Walk|Run)/.test(name) && /^(Walk|Run)/.test(current.getClip().name);
      const once = [
        "Jump",
        "Cutepose",
        "Angpose",
        "Damage",
        "DieA",
        "DieB",
        "DanceA",
        "DanceB",
        "Pray",
        "AttackA",
        "SkillA",
        "SkillG",
        "Laugh",
        "Yawn",
        "Shy",
        "SitA",
        "Cast",
        "Talk",
      ].includes(name);
      next.clampWhenFinished = once;
      next
        .reset()
        .setLoop(once ? T.LoopOnce : T.LoopRepeat, once ? 1 : Infinity)
        .setEffectiveWeight(1)
        .play();
      if (sync) next.time = (current.time / current.getClip().duration) * next.getClip().duration;
      if (current) {
        current.fadeOut(0.17);
        next.fadeIn(0.17);
      }
      current = next;
    }
    for (const action of Object.values(actions)) {
      if (action === current) continue;
      if (!action.enabled && action.isScheduled()) action.stop();
    }
    current.setEffectiveTimeScale(rate);
    mixer.update(dt);
  }
  function perform(name) {
    if (!actions[name] || gesture === "Jump") return;
    gesture = name;
    left = name === "Jump" ? 1.02 : Math.max(1.25, actions[name].getClip().duration);
  }
  function pose(frame) {
    const { dt, t, pos, angle, phase, speed, ground, bank, forward, right, run } = frame;
    root.visible = shadow.visible = true;
    left -= dt;
    if (left <= 0 || phase > 0 || ((forward || right) && gesture !== "Jump")) gesture = "";
    let clip = gesture || "IdleC",
      rate = 1;
    if (gesture === "Jump") rate = actions.Jump.getClip().duration / 1.03;
    else if (!gesture && !phase && (forward || right)) {
      const fast = run && forward >= 0;
      clip =
        forward < 0
          ? "Walk_back"
          : (fast ? "Run" : "Walk") + (!forward && right ? (right > 0 ? "_R" : "_L") : "");
      rate = clip === "Walk_back" ? 1.5 : fast ? 1.18 : 1.25;
    }
    if (beast && phase > 0.22) {
      clip = "Ride";
      rate = 1;
    }
    play(clip, rate, dt);
    const lift = smoothstep(phase, 0.08, 0.78),
      hop = Math.sin(Math.PI * smoothstep(phase, 0.13, 0.94));
    const glide = phase * Math.min(1, speed / 24);
    lean = damp(lean, glide * 0.19, 5, dt);
    root.position.copy(pos);
    root.rotation.set(0, angle, bank * 0.38, "YXZ");
    body.position.set(0.024 * lift, hop * 0.35 + 0.014 * lift, 0);
    body.rotation.x = hop * 0.09;
    updateCloth({ ...frame, gesture, lean });
    shadow.position.set(pos.x, ground + 0.019, pos.z);
    shadow.material.uniforms.opacity.value =
      (0.52 / (1 + Math.abs(pos.y - ground))) * (gesture === "Jump" ? 0.38 : 1);
    const draw = smoothstep(phase, 0, 0.61);
    if (beast) {
      if (beast.root.parent !== root) root.add(beast.root);
      const y = beast.step(frame);
      const sit = smoothstep(phase, 0.16, 0.78);
      body.position.y += sit * (y - 0.72);
      body.rotation.z = bank * 0.5 * sit;
      body.rotation.x = beast.root.rotation.x * sit;
    }
    sword.root.visible = !beast && (phase > 0.001 || !!weapon);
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
      sword.flow(t, glide, bank, phase);
    }
    if (!beast) trail.update(frame);
    const cycle = current.time / current.getClip().duration;
    return {
      stride: /^(Walk|Run)/.test(clip) ? Math.floor(cycle * 2) : -1,
      jumping: gesture === "Jump",
      mount: beast?.kind || id,
      wing: beast && phase > 0.35 ? beast.wing : -1,
    };
  }
  return {
    id,
    get riding() {
      return !!beast;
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
