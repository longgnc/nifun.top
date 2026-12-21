import { names, dragons, isRider, dragon } from "./companions.js";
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
import { pilot } from "./roam";

export async function createWorld(canvas, { gl, soft } = gardenContext(canvas)) {
  if (!gl) throw new Error("WebGL 2 unavailable");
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
  async function fetchDragon(k) {
    if (!beasts.has(k)) {
      const data = await getRider(k);
      const b = dragon(data, k);
      beasts.set(k, b);
      b.root.visible = false;
      scene.add(b.root);
    }
    return beasts.get(k);
  }
  async function equipRig(actor, id) {
    const special = id === "cord" ? await getRider("lance") : null;
    const a = traveller(actor, scene, id, special);
    if (isRider(id)) a.summon(await fetchDragon(kind));
    return a;
  }
  const getRider = (id) =>
    new GLTFLoader().loadAsync(
      "/assets/avatars/" + (id === "keqing" ? "thunder" : id) + ".glb?v=autumn1",
    );
  const [house, rock, wood, trees, relief, actor, branches] = await Promise.all([
    new GLTFLoader().loadAsync(studyUrl),
    loadMap(mineralUrl),
    loadMap(cedarUrl),
    new GLTFLoader().loadAsync(treesUrl),
    loadMap(reliefUrl),
    getRider(initial),
    new GLTFLoader().loadAsync(branchUrl),
  ]);
  const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: false });
  const yieldUI = () =>
    window.scheduler?.yield?.() ?? new Promise((resolve) => setTimeout(resolve, 0));
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(27, 1, 0.055, 680);
  camera.layers.enable(1);
  scene.add(camera);
  const time = { value: 0 };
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
  const sky = atmosphere(scene, time, soft);
  await valley(scene, time, rock, trees.scene, relief, branches.scene, yieldUI, soft);
  const lens = soft ? null : optics(renderer);
  const select = visibility(scene, soft);
  await yieldUI();
  const riders = new Map([[initial, await equipRig(actor, initial)]]);
  const controls = pilot(camera, canvas, riders.get(initial), scene);
  let disposed = false;
  async function switchRider(id) {
    if (!Object.hasOwn(names, id) || disposed) return;
    if (!riders.has(id)) {
      const gltf = await getRider(id);
      if (disposed) {
        gltf.scene.traverse((m) => m.material?.map?.image?.close?.());
        return;
      }
      const next = await equipRig(gltf, id);
      next.hide();
      riders.set(id, next);
      await renderer.compileAsync(gltf.scene, camera, scene);
    }
    if (disposed) return;
    if (isRider(id)) riders.get(id).summon(await fetchDragon(kind));
    controls.equip(riders.get(id));
    localStorage.setItem("nifun-rider", id);
  }
  const hover = new T.Vector2(),
    target = new T.Vector2();
  const adjust = resolution(soft);
  let day;
  // Prewarm the rider, including her hidden sword, in the actual output color
  // space. The canvas stays covered by the poster until the first garden draw.
  // Reflector uses a linear render target. Precompile those shader variants
  // too, or the first reflection of the rider stalls the camera animation.
  if (!soft) {
    renderer.setRenderTarget(sky.water.getRenderTarget());
    await renderer.compileAsync(scene, sky.water.camera);
    renderer.setRenderTarget(null);
    await renderer.compileAsync(scene, camera);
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
    async switchDragon(k) {
      if (!Object.hasOwn(dragons, k) || disposed) return;
      const b = await fetchDragon(k);
      if (disposed) return;
      kind = k;
      controls.summon(b);
      localStorage.setItem("nifun-dragon", kind);
    },
    controls,
    target,
    draw({ dt, elapsed, amount, motion, expanded, light, quality }) {
      if (day !== light) {
        sky.theme(light);
        day = light;
      }
      if (motion || expanded) time.value += dt;
      hover.lerp(target, 1 - Math.exp(-4 * dt));
      // Keep one backing store throughout the CSS transition.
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
      scene.userData.autumn(camera.position);
      sky.update(camera, frame.wake, amount > 0, renderer);
      select(
        camera,
        soft ? 0.12 : full ? Math.max(0.48, Math.min(scale, Math.max(width, height) / 2280)) : 1.05,
      );
      if (lens) lens.draw(scene, camera, width, height, light);
      else renderer.render(scene, camera);
      frame.resolution = gl.drawingBufferWidth + " × " + gl.drawingBufferHeight;
      return frame;
    },
    dispose() {
      disposed = true;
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
