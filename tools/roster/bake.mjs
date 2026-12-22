import { Buffer } from "node:buffer";
import { readFileSync, writeFileSync } from "node:fs";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { choreography, skeleton } from "../../src/world/dancePose.js";
import { program } from "../../src/world/festival.js";
import shots from "../../src/world/shots.js";
async function loadModel(path) {
  const bin = readFileSync(path);
  const json = JSON.parse(bin.subarray(20, 20 + bin.readUInt32LE(12)));
  for (const m of json.materials)
    for (const p of [m, m.pbrMetallicRoughness || {}])
      for (const field of Object.keys(p)) if (field.endsWith("Texture")) delete p[field];
  const payload = bin.subarray(28 + bin.readUInt32LE(12));
  const jsonText = new TextEncoder().encode(JSON.stringify(json));
  const text = new Uint8Array(Math.ceil(jsonText.length / 4) * 4).fill(32);
  text.set(jsonText);
  const blob = new Uint8Array(28 + text.length + payload.length);
  const header = new DataView(blob.buffer);
  [0x46546c67, 2, blob.length, text.length, 0x4e4f534a].forEach((v, i) =>
    header.setUint32(i * 4, v, true),
  );
  blob.set(text, 20);
  header.setUint32(20 + text.length, payload.length, true);
  header.setUint32(24 + text.length, 0x004e4942, true);
  blob.set(payload, 28 + text.length);

  return new GLTFLoader().parseAsync(blob.buffer, "");
}
for (const id of ["Hoops", "Kua"]) {
  const file = "public/assets/avatars/kun.glb";
  const { scene } = await loadModel(file);
  const body = new T.Group();
  body.add(scene);
  const dancer = choreography(scene, body, "kun"),
    song = program.find((d) => d.id === id);
  const data = new Int16Array(
    readFileSync("public/assets/festival/" + id + ".bin").buffer.slice(0),
  );
  const source = readFileSync(file);
  const n = source.readUInt32LE(12);
  const g = JSON.parse(source.subarray(20, 20 + n));
  const chunks = [source.subarray(28 + n)];
  let offset = chunks[0].length;
  const append = (a, type, count) => {
    g.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: a.byteLength });
    offset += a.byteLength;
    chunks.push(Buffer.from(a.buffer));
    g.accessors.push({ bufferView: g.bufferViews.length - 1, componentType: 5126, type, count });
    return g.accessors.length - 1;
  };
  const count = data.length / 80;
  const keys = Float32Array.from({ length: count }, (_, i) => i / 30);
  const input = append(keys, "SCALAR", count);
  Object.assign(g.accessors[input], { min: [0], max: [keys.at(-1)] });
  const clip = { name: id, channels: [], samplers: [] };
  g.animations = [clip];
  const root = g.nodes.length;
  g.nodes.push({ name: "Performance", children: g.scenes[0].nodes });
  g.scenes[0].nodes = [root];
  const rows = skeleton("kun").map((name) => ({
    node: g.nodes.findIndex((o) => o.name?.replaceAll(" ", "_") === name),
    bone: scene.getObjectByName(name),
    path: "rotation",
    values: new Float32Array(count * 4),
  }));
  rows.push({ node: root, path: "translation", values: new Float32Array(count * 3) });
  for (let f = 0; f < count; f++) {
    body.position.setScalar(0);
    dancer.sample(song, f / 30, data);
    for (const r of rows) {
      if (r.bone) r.bone.quaternion.toArray(r.values, f * 4);
      else body.position.toArray(r.values, f * 3);
    }
    dancer.restore();
  }
  for (const { node, path, values } of rows) {
    if (node < 0) throw Error("missing joint");
    const output = append(values, path === "translation" ? "VEC3" : "VEC4", count);
    clip.channels.push({ sampler: clip.samplers.length, target: { node, path } });
    clip.samplers.push({ input, output, interpolation: "LINEAR" });
  }
  g.buffers[0].byteLength = offset;
  let text = JSON.stringify(g);
  text += " ".repeat((4 - (Buffer.byteLength(text) % 4)) % 4);
  const l = Buffer.byteLength(text);
  writeFileSync(
    "../tmp/courtyard/" + id + ".glb",
    Buffer.concat([
      Buffer.from(new Uint32Array([0x46546c67, 2, 28 + l + offset, l, 0x4e4f534a]).buffer),
      Buffer.from(text),
      Buffer.from(new Uint32Array([offset, 0x004e4942]).buffer),
      ...chunks,
    ]),
  );
  console.log(id, count);
}
writeFileSync("../tmp/courtyard/cuts.json", JSON.stringify(shots));
