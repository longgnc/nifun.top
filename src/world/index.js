import actorUrl from "../assets/garden/tingwan.glb?url";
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

export async function createWorld(canvas) {
  const gl = canvas.getContext("webgl2", {
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  if (!gl) throw new Error("WebGL 2 unavailable");
  const loader = new T.TextureLoader();
  const [house, rock, wood, trees, relief, actor] = await Promise.all([
    new GLTFLoader().loadAsync(studyUrl),
    loader.loadAsync(mineralUrl),
    loader.loadAsync(cedarUrl),
    new GLTFLoader().loadAsync(treesUrl),
    loader.loadAsync(reliefUrl),
    new GLTFLoader().loadAsync(actorUrl),
  ]);
  const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true });
  const soft = /swiftshader|llvmpipe/i.test(
    gl.getParameter(
      gl.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL || gl.RENDERER,
    ),
  );
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(27, 1, 0.055, 680);
  camera.layers.enable(1);
  scene.add(camera);
  const time = { value: 0 };
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  for (const map of [rock, wood, relief]) {
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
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
  const sky = atmosphere(scene, time);
  valley(scene, time, rock, wood, trees.scene, relief);
  const controls = pilot(camera, canvas, actor.scene, scene);
  const hover = new T.Vector2(),
    target = new T.Vector2();
  let day,
    quality = 1,
    slow = 0;
  return {
    controls,
    target,
    draw({ dt, amount, motion, expanded, light, ultra }) {
      if (day !== light) {
        sky.theme(light);
        day = light;
      }
      if (motion || expanded) time.value += dt;
      hover.lerp(target, 1 - Math.exp(-4 * dt));
      if (amount === 1 && !ultra && ++slow % 32 === 0) {
        quality = T.MathUtils.clamp(
          quality + (dt > 0.044 ? -0.14 : dt < 0.023 ? 0.06 : 0),
          0.56,
          1,
        );
      }
      const w = canvas.clientWidth || 1,
        h = canvas.clientHeight || 1;
      const ratio =
        ultra && amount === 1
          ? Math.min(3840 / w, 3840 / h)
          : Math.min(
              soft ? 0.85 : 2,
              devicePixelRatio * (expanded ? 1 : 1.42),
              Math.sqrt((expanded ? 2600000 : 720000) / (w * h)),
            ) * (expanded ? quality : 1);
      const width = Math.round(w * ratio),
        height = Math.round(h * ratio);
      if (canvas.width !== width || canvas.height !== height)
        renderer.setSize(width, height, false);
      const frame = controls.update(time.value, dt, amount, hover, expanded);
      sky.update(camera, frame.wake);
      renderer.render(scene, camera);
      return frame;
    },
    dispose() {
      sky.water.dispose();
      sky.channel.dispose();
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.aoMap?.dispose();
        o.material?.map?.dispose();
        o.material?.dispose();
        if (o.isInstancedMesh) o.dispose();
      });
      relief.dispose();
      rock.dispose();
      wood.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
