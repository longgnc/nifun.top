// Sample the same two poses the browser blends. Keep imported bone axes
// independent of Blender's glTF bone-orientation heuristic.
import { readFileSync } from "node:fs";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { equipment } from "../../src/world/gear.js";
const file = readFileSync("public/assets/avatars/wukong.glb");
const len = file.readUInt32LE(12);
const doc = JSON.parse(file.subarray(20, 20 + len));
// Keep the binary payload and all nodes, drop only texture references.
doc.materials = doc.materials.map(() => ({}));
const json = JSON.stringify(doc);
const packed = new Uint8Array(file);
const chunk = packed.subarray(20, 20 + len);
chunk.fill(32);
chunk.set(new TextEncoder().encode(json));
const { scene, animations } = await new GLTFLoader().parseAsync(packed.buffer, "");
const body = new T.Group();
body.add(scene);
const update = equipment(scene, body, "wukong"),
  hand = scene.getObjectByName("Bip01_R_Hand");
function sample() {
  const bones = {};
  hand.traverse((b) => {
    bones[b.name.replace("Bip01_R_", "Bip01 R ")] = b
      .getWorldQuaternion(new T.Quaternion())
      .toArray();
  });
  return bones;
}
const rest = sample();
const mixer = new T.AnimationMixer(scene);
mixer.clipAction(animations.find((a) => a.name === "IdleC")).play();
const frames = [];
for (let i = 1; i <= 90; i++) {
  update.restore();
  mixer.setTime(i / 30);
  update(0, "IdleC", i / 30, i > 8 && i <= 50, 0.72 / 22);
  frames.push(sample());
}
console.log(JSON.stringify({ rest, frames }));
