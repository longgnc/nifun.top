import { structures } from "./skyFlight.js";
import { patrol } from "./patrol.js";
import { fixedMount } from "./roster.js";
import { carrier } from "./carriers.js";
import { avatarCache, meter } from "./streaming.js";
import { names, dragons, isRider } from "./companions.js";
import { optics } from "./optics.js";
import { gardenContext } from "./context";
import branchUrl from "../assets/garden/branches.glb?url";
import { visibility } from "./visibility";
import { resolution, renderSize } from "./resolution";
import { traveller } from "./traveller";
import treesUrl from "../assets/garden/trees.glb?url";
import reliefUrl from "../assets/garden/bark.webp";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import studyUrl from "../assets/garden/study.glb?url";
import cedarUrl from "../assets/garden/cedar.webp";
import mineralUrl from "../assets/garden/mineral.webp";
import { atmosphere } from "./atmosphere";
import { valley } from "./valley";
import { motion as loadMotion } from "./dancePose.js";
import { residentsAt } from "./npcs.js";
import { visitors } from "./peers.js";
import { pilot } from "./roam";

export async function createWorld(canvas, { gl, soft } = gardenContext(canvas), report, signal) {
  if (!gl) throw new Error("WebGL 2 unavailable");
  const files = avatarCache(new GLTFLoader());
  signal?.addEventListener("abort", files.dispose, { once: true });
  const first = meter(report);
  first.set(0.03);
  function model(url, weight) {
    const update = first.part(url, weight);
    return new GLTFLoader()
      .loadAsync(url, (e) => {
        if (e.total) update((e.loaded / e.total) * 0.93);
      })
      .then((g) => {
        update(1);
        return g;
      });
  }
  async function loadMap(url) {
    if (!window.createImageBitmap) return new T.TextureLoader().loadAsync(url);
    const image = await new T.ImageBitmapLoader()
      .setOptions({ imageOrientation: "flipY", colorSpaceConversion: "none" })
      .loadAsync(url);
    const map = new T.Texture(image);
    map.needsUpdate = true;
    return map;
  }
  const last = localStorage.getItem("nifun-rider");
  const initial = Object.hasOwn(names, last) ? last : "riko";
  const beasts = new Map();
  let kind = localStorage.getItem("nifun-dragon") === "cloud" ? "cloud" : "mystic";
  async function fetchDragon(k, progress) {
    if (!beasts.has(k)) {
      const data = await files.get(k, progress);
      const b = carrier(data, k);
      beasts.set(k, b);
      b.root.visible = false;
      scene.add(b.root);
    }
    return beasts.get(k);
  }
  async function equipRig(id, task, share) {
    const mountKey = fixedMount[id] ?? (isRider(id) ? kind : null),
      needsMount = !!mountKey,
      special = id === "cord";
    const [actor, weapon, beast] = await Promise.all([
      files.get(id, task.part(id, share * (needsMount ? 0.38 : special ? 0.9 : 1))),
      special ? files.get("lance", task.part("lance", share * 0.1)) : null,
      needsMount ? fetchDragon(mountKey, task.part(mountKey, share * 0.62)) : null,
    ]);
    if (signal?.aborted) throw new Error("World disposed");
    const a = traveller(actor, scene, id, weapon);
    if (beast) a.summon(beast);
    return { a, actor };
  }
  const scene = new T.Scene();
  const [house, rock, wood, trees, relief, equipped, branches] = await Promise.all([
    model(studyUrl, 0.062),
    loadMap(mineralUrl),
    loadMap(cedarUrl),
    model(treesUrl, 0.125),
    loadMap(reliefUrl),
    equipRig(initial, first, 0.332),
    model(branchUrl, 0.168),
  ]);
  first.set(0.7);
  const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: false });
  let sections = 0;
  const yieldUI = () => {
    first.set(Math.min(0.88, 0.7 + 0.012 * ++sections));
    return window.scheduler?.yield?.() ?? new Promise((resolve) => setTimeout(resolve, 0));
  };
  const camera = new T.PerspectiveCamera(27, 1, 0.055, 680);
  camera.layers.enable(1);
  scene.add(camera);
  const time = {
    value: 0,
    downwash: { value: Array.from({ length: 4 }, () => new T.Vector4(0, 0, 1, 0)) },
  };
  renderer.shadowMap.enabled = !soft;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  for (const map of [rock, wood, relief]) {
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
    renderer.initTexture(map);
    await yieldUI();
  }
  house.scene.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true;
    const m = o.material;
    if (["cedar", "larch", "heart", "lacquer"].includes(m.name)) {
      m.map = m.bumpMap = wood;
      m.bumpScale = 0.018;
    } else if (["stone", "slate", "cap", "lime"].includes(m.name)) {
      m.map = m.bumpMap = rock;
      m.bumpScale = 0.064;
    }
  });
  scene.add(house.scene);
  scene.userData.structures = structures();
  house.scene.updateMatrixWorld(true);
  house.scene.traverse((o) => {
    if (o.isMesh) scene.userData.structures.add(o.geometry, o.matrixWorld.clone());
  });
  const sky = atmosphere(scene, time, soft);
  await valley(scene, time, rock, trees.scene, relief, branches.scene, yieldUI, soft);
  const lens = soft ? null : optics(renderer);
  const select = visibility(scene, soft);
  const flyby = patrol(scene, time.downwash, files);
  await yieldUI();
  const riders = new Map([[initial, equipped.a]]);
  const guests = visitors(scene, files, soft);
  const controls = pilot(camera, canvas, riders.get(initial), scene);
  let disposed = false;
  async function switchRider(id, progress) {
    if (!Object.hasOwn(names, id) || disposed) return;
    const task = meter(progress);
    task.set(0.03);
    if (!riders.has(id)) {
      const { a, actor } = await equipRig(id, task, 0.86);
      a.hide();
      task.set(0.89);
      await renderer.compileAsync(actor.scene, camera, scene);
      riders.set(id, a);
    }
    if (disposed) return;
    if (isRider(id)) riders.get(id).summon(await fetchDragon(kind));
    controls.equip(riders.get(id));
    localStorage.setItem("nifun-rider", id);
    task.set(1);
  }
  const hover = new T.Vector2(),
    target = new T.Vector2();
  const adjust = resolution(soft);
  let day;
  // Prewarm the rider, including her hidden sword, in the actual output color
  // space. The canvas stays covered by the poster until the first garden draw.
  // Reflector uses a linear render target. Precompile those shader variants
  // too, or the first reflection of the rider stalls the camera animation.
  first.set(0.9);
  if (!soft) {
    renderer.setRenderTarget(sky.water.getRenderTarget());
    await renderer.compileAsync(scene, sky.water.camera);
    renderer.setRenderTarget(null);
    await renderer.compileAsync(scene, camera);
    first.set(0.96);
    await yieldUI();
    renderer.setSize(48, 32, false);
    camera.position.set(0, 1, 5);
    camera.aspect = 1.5;
    camera.updateProjectionMatrix();
    sky.water.visible = sky.channel.visible = false;
    select(camera, 1);
    lens.draw(scene, camera, 48, 32, true);
    await yieldUI();
    camera.layers.disable(1);
    camera.layers.enable(2);
    renderer.setRenderTarget(sky.water.getRenderTarget());
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    camera.layers.disable(2);
    camera.layers.enable(1);
    sky.water.visible = true;
    await yieldUI();
  }
  return {
    initial,
    switchRider,
    get dragon() {
      return kind;
    },
    async switchDragon(k, progress) {
      if (!Object.hasOwn(dragons, k) || disposed) return;
      const b = await fetchDragon(k, progress);
      if (disposed) return;
      kind = k;
      controls.summon(b);
      localStorage.setItem("nifun-dragon", kind);
      progress?.(1);
    },
    controls,
    target,
    draw({
      dt,
      elapsed,
      amount,
      motion,
      expanded,
      light,
      stageCamera = true,
      quality,
      switching,
      peers,
      residents,
      mapOpen,
    }) {
      scene.userData.stageCamera = stageCamera;
      if (day !== light) {
        scene.userData.daylight = Number(light);
        sky.theme(light);
        day = light;
      }
      if (motion || expanded) time.value += dt;
      hover.lerp(target, 1 - Math.exp(-4 * dt));
      const clock =
        (performance.now() + (residents?.offset ?? Date.now() - performance.now())) / 1000;
      const stage = expanded ? controls.prepare(clock, residents, peers) : null;
      if (stage) {
        const { song, next, time } = controls.festival.track;
        loadMotion(song);
        if (song.length - time < 5) loadMotion(next);
      }
      const crowd =
        stage ??
        (expanded && residents?.ready
          ? residentsAt(residents, (performance.now() + residents.offset) / 1000, [
              controls.position,
              ...Array.from(peers?.values() ?? [], (p) => p.pose),
            ])
          : []);
      controls.setResidents(crowd);
      // Keep one backing store throughout the CSS transition.
      // Keep motion and network events alive while the opaque map covers WebGL.
      if (mapOpen && expanded && amount === 1) {
        const frame = controls.update(time.value, dt, amount, hover, true);
        frame.tags = [];
        frame.resolution = gl.drawingBufferWidth + " × " + gl.drawingBufferHeight;
        return frame;
      }
      const full = amount === 1;
      const transition = amount > 0 && !full;
      const w = transition ? window.innerWidth : canvas.clientWidth || 1,
        h = transition ? window.innerHeight : canvas.clientHeight || 1;
      const scale = full ? adjust(elapsed, quality === "auto") : soft ? 0.55 : 1;
      const ratio =
        Math.min(
          soft ? 0.85 : 2,
          devicePixelRatio * (amount > 0 ? 1 : 1.42),
          Math.sqrt((amount > 0 ? 2600000 : 720000) / (w * h)),
        ) * scale;
      const { width, height } = full
        ? renderSize(w, h, devicePixelRatio, quality, scale)
        : { width: Math.round(w * ratio), height: Math.round(h * ratio) };
      if (canvas.width !== width || canvas.height !== height)
        renderer.setSize(width, height, false);
      const frame = controls.update(time.value, dt, amount, hover, expanded);
      frame.tags = guests.draw(
        frame.acoustics ? peers : null,
        camera,
        time.value,
        dt,
        frame.acoustics ? crowd : [],
      );
      frame.flight = flyby(expanded ? clock : null, camera);
      scene.userData.autumn(camera.position);
      scene.userData.festivalUpdate(camera.position, frame.music);
      sky.update(camera, frame.wake, amount > 0, renderer);
      select(
        camera,
        soft ? 0.12 : full ? Math.max(0.48, Math.min(scale, Math.max(width, height) / 2280)) : 1.05,
      );
      if (lens) lens.draw(scene, camera, width, height, light);
      else renderer.render(scene, camera);
      files.warm(elapsed, full && expanded && !switching && !soft);
      first.set(1);
      frame.resolution = gl.drawingBufferWidth + " × " + gl.drawingBufferHeight;
      return frame;
    },
    dispose() {
      disposed = true;
      guests.clear();
      files.dispose();
      scene.userData.mineralField.dispose();
      lens?.dispose();
      sky.water.dispose();
      sky.channel.dispose();
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.aoMap?.dispose();
        o.material?.map?.dispose();
        o.material?.normalMap?.dispose();
        o.material?.emissiveMap?.dispose();
        o.skeleton?.dispose();
        o.material?.dispose();
        if (o.isInstancedMesh) o.dispose();
      });
      for (const map of [rock, wood, relief]) map.image.close?.();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
