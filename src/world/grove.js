import { cx, cz, deckY } from "./festival.js";
import { orchardTree } from "./branches.js";
import { shrine, ward } from "./atlas.js";
import * as T from "three";
const { sin, cos, PI } = Math;
const v = (...xyz) => new T.Vector3(...xyz);
export function random(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// Render serrated lobes and secondary veins once. Each twig carries folded, independently oriented foliage.
export function leafMap(pine = false, cluster = false) {
  const c = document.createElement("canvas");
  const n = (c.width = c.height = cluster ? 512 : 256);
  const ctx = c.getContext("2d"),
    rand = random(632);
  function leaf() {
    if (pine) {
      for (let i = 0; i < 108; i++) {
        const x = rand() - 0.5,
          y = rand() * 0.57;
        ctx.strokeStyle = i % 2 ? "#e4ffc8" : "#acbf78";
        ctx.lineWidth = 0.012;
        ctx.beginPath();
        ctx.moveTo(0, 0.46 - y);
        ctx.quadraticCurveTo(x * 0.8, 0.31 - y, x, 0.15 - y);
        ctx.stroke();
      }
      return;
    }
    ctx.lineWidth = 0.014;
    ctx.strokeStyle = "#f3a459";
    ctx.beginPath();
    ctx.moveTo(0, 0.47);
    ctx.lineTo(0, 0.106);
    ctx.stroke();
    ctx.translate(0, 0.106);
    for (let j = -3; j <= 3; j++) {
      ctx.save();
      ctx.rotate(j * 0.605 + rand() * 0.055);
      const l = [0.58, 0.535, 0.419, 0.236][Math.abs(j)];
      ctx.scale(l, l);
      ctx.fillStyle = ["#ffefd4", "#fffceb", "#ffdbc6"][Math.abs(j) % 3];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (let k = 1; k <= 20; k++) {
        const t = k / 20;
        ctx.lineTo(Math.sin(Math.pow(t, 0.76) * PI) * 0.179 * (k % 2 ? 1 : 0.71), -t);
      }
      for (let k = 19; k >= 0; k--) {
        const t = k / 20;
        ctx.lineTo(-Math.sin(Math.pow(t, 0.76) * PI) * 0.179 * (k % 2 ? 0.97 : 0.72), -t);
      }
      ctx.fill();
      ctx.lineWidth = 0.01;
      ctx.strokeStyle = "#cc8d62";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -0.94);
      for (let k = 2; k < 8; k++) {
        const d = 0.135 * sin(k * 0.35);
        ctx.moveTo(-d, -k * 0.1 - 0.1);
        ctx.lineTo(0, -k * 0.1);
        ctx.lineTo(d, -k * 0.1 - 0.1);
      }
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.translate(n / 2, n / 2);
  ctx.scale(n, n);
  // A branch forks into sprays, leaving negative space between the tips.
  // Thin bright strokes on the sun-facing rim survive downsampling.
  if (cluster) {
    for (let i = 0; i < (pine ? 24 : 29); i++) {
      const a = i * 2.4,
        r = 0.11 + rand() * 0.24;
      const u = cos(a) * r,
        z = sin(a) * r * 0.89;
      ctx.save();
      ctx.translate(u, z);
      ctx.rotate(a + PI * 0.5);
      const span = 0.085 + rand() * 0.091;
      for (let j = 0; j < 49; j++) {
        const angle = j * 2.4,
          d = Math.sqrt(rand()) * span * 0.83;
        const l = span * (0.19 + rand() * 0.18);
        ctx.save();
        const x = d * cos(angle),
          y = d * sin(angle);
        ctx.translate(x, y);
        ctx.rotate(angle + rand() * 0.71);
        const lit = (rand() * 0.42 + 0.57 - 0.24 * z) * (0.94 + 0.06 * sin(i));
        ctx.fillStyle =
          "rgb(" +
          Math.round(lit * 244) +
          "," +
          Math.round(lit * 252) +
          "," +
          Math.round(lit * 219) +
          ")";
        ctx.beginPath();
        ctx.moveTo(-l * 0.42, 0);
        ctx.quadraticCurveTo(l * 0.54, l * (pine ? 0.45 : 0.87), l, 0);
        ctx.quadraticCurveTo(l * 0.46, -l * (pine ? 0.38 : 0.83), -l * 0.42, 0);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
  } else leaf();
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function crowns(pine, tips, cluster = false, sprays = 43) {
  const pos = [],
    colors = [],
    uv = [],
    indices = [],
    rand = random(pine ? 57 : 63);
  const near = Boolean(tips);
  const warm = new T.Color(pine ? 0x0a4239 : 0x922306),
    bright = new T.Color(pine ? 0xb2cc6d : 0xff8024);
  function leaf(x, y, z, size, a, tilt, col) {
    const k = pos.length / 3;
    const dir = v(cos(a), tilt, sin(a)).normalize().multiplyScalar(size);
    const side = v(-sin(a), rand() - 0.5, cos(a))
      .normalize()
      .multiplyScalar(size * 0.51);
    for (let j = 0; j < 2; j++)
      for (let i = -1; i <= 1; i++) {
        const q = v(x, y, z)
          .addScaledVector(dir, j - 0.47)
          .addScaledVector(side, i);
        q.y += i === 0 ? size * 0.089 : 0;
        pos.push(...q.toArray());
        uv.push((i + 1) / 2, j);
        colors.push(...col.toArray());
      }
    indices.push(k, k + 1, k + 3, k + 1, k + 4, k + 3, k + 1, k + 2, k + 4, k + 2, k + 5, k + 4);
  }
  if (near) {
    for (let i = 0; i < tips.length; i += 4) {
      const x = tips[i],
        y = tips[i + 1],
        z = tips[i + 2],
        angle = tips[i + 3];
      const tint = rand() * 0.52 + Math.min(0.48, y * 0.074);
      if (cluster) {
        const color = warm.clone().lerp(bright, tint);
        leaf(x, y, z, pine ? 0.68 : 0.43, angle + rand() * 3, rand() * 1.5 - 0.9, color);
        continue;
      }
      for (let j = 0; j < (pine ? 8 : 14); j++) {
        const a = angle + j * 2.4,
          d = rand() * 0.238;
        const color = warm
          .clone()
          .lerp(bright, Math.min(1, tint + rand() * 0.43 - 0.21))
          .multiplyScalar(0.65 + rand() * 0.93);
        leaf(
          x + cos(a) * d,
          y + rand() * 0.22 - d * 0.3,
          z + sin(a) * d,
          (pine ? 0.32 : 0.116) * (0.77 + rand() * 0.74),
          a,
          rand() * 1.46 - 0.96,
          color,
        );
      }
    }
  } else {
    for (let i = 0; i < sprays; i++) {
      const a = i * 2.4,
        h = i / sprays,
        d = (1 - h * (pine ? 0.74 : 0.51)) * (1.27 + 0.89 * rand()) + 0.26 * sin(11 * a);
      const color = warm
        .clone()
        .lerp(bright, h * 0.61 + 0.36 * rand())
        .multiplyScalar(0.41 + 0.91 * h + 0.35 * Math.max(0, cos(a)));
      if (pine) color.lerp(new T.Color(0x09403c), 0.24 * (1 - h));
      for (let j = 0; j < 2; j++)
        leaf(
          cos(a) * d,
          2.54 + h * (pine ? 4.98 : 4.24) + 0.32 * sin(7 * a) + 0.19 * cos(4 * a),
          sin(a) * d,
          (2.14 - h * 0.85) * (sprays === 43 ? 1.04 : sprays > 50 ? 0.44 : 1.49),
          a + j * 1.46,
          (j ? 0.38 : -0.45) + rand() * 1.83 - 1.06,
          color,
        );
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function wind(material, time, strength) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.windClock = time;
    shader.uniforms.downwash = time.downwash ?? {
      value: Array.from({ length: 4 }, () => new T.Vector4(0, 0, 1, 0)),
    };
    shader.vertexShader =
      "uniform vec4 downwash[4]; uniform float windClock;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
    vec3 windP=position;
    #ifdef USE_INSTANCING
      windP+=(instanceMatrix[3]).xyz;
    #endif
    float gust=sin(windP.z*1.7+windClock*1.9+windP.x)+.4*sin(windClock*3.4+windP.y*4.);
    transformed.x+=gust*${strength}*max(position.y,0.);
    transformed.y+=.009*gust;
    #ifdef USE_INSTANCING
      vec3 rootW=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      vec2 push=vec2(0.);
      for(int k=0;k<4;k++){
       if(downwash[k].w<=0.) continue;
       vec2 D=rootW.xz-downwash[k].xy;
       float w=downwash[k].w*max(0.,1.-dot(D,D)/downwash[k].z);
       push+=D*w*.14;
      }
      float blade=max(0.,position.y);
      vec3 localFlow=vec3(push.x,-.34*length(push),push.y)*mat3(instanceMatrix);
      transformed+=normalize(localFlow+vec3(.0001))*min(1.,length(push))*blade*${strength > 0.1 ? ".89" : ".115"};
    #endif
    `,
      );
  };
  material.customProgramCacheKey = () => String(strength);
  return material;
}
// Fade obstructions between the orbit camera and the player in dense groves.
function clearSightline(material, clearance) {
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => "grove-" + key;
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer);
    shader.uniforms.actorDepth = clearance;
    shader.fragmentShader =
      "uniform float actorDepth;\n" +
      shader.fragmentShader.replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
        if(actorDepth > 0.0){
          float radius = length(vViewPosition.xy) / max(.02,vViewPosition.z);
          float coverage = max(smoothstep(.36,.75,radius),smoothstep(actorDepth,actorDepth+.54,vViewPosition.z));
          coverage *= smoothstep(.45,1.2,vViewPosition.z);
          if(coverage < 1. && coverage <= fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837)))))discard;
        }`,
      );
  };
}
// Shared with the map baker so canopies match the world seed exactly.
export function forestLayout(height, blocked, spires, rand = random(8881)) {
  const groups = [
    [
      [6.99, 4.21, 1.12],
      [-6, -1, 0.8],
      [7, -7, 1.25],
      [-10, 10, 0.75],
      [-14, -8, 1.3],
    ],
    [
      [-7.8, 4.7, 0.71],
      [-5, 11, 0.41],
      [9, 1, 0.8],
      [12, 7, 0.84],
      [-11, 1.7, 0.91],
    ],
    [],
    [],
  ];
  for (let i = 0; i < 12100; i++) {
    const x = (rand() - 0.5) * 788,
      z = (rand() - 0.5) * 788;
    if (
      (z > 10 && z < 27 && x > 0 && x < 19) ||
      Math.hypot(x, z) < 20 ||
      height(x, z) < -13.9 ||
      (Math.hypot(x, z) > 115 &&
        (Math.abs(height(x + 1, z) - height(x - 1, z)) > 3.48 ||
          Math.abs(height(x, z + 1) - height(x, z - 1)) > 3.48)) ||
      blocked(x, z)
    )
      continue;
    const type = rand() > (Math.hypot(x, z) > 120 ? 0.18 : 0.31) ? 3 : 2;
    if (i >= 7610 && (Math.hypot(x, z) < 100 || Math.sin(x * 0.07 + z * 0.06) < -0.42)) continue;
    groups[type].push([x, z, 0.5 + rand() * (type % 2 ? 1.34 : 0.9)]);
  }
  const cluster = random(722);
  spires.length = 0;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 27; i++) {
      const x = -50 + side * (22 + cluster() * 39),
        z = -245 + cluster() * 61;
      const r = 2.4 + cluster() * 6.6;
      const top = Math.max(-4, height(x, z) + 8 + cluster() * 17);
      if (Math.hypot(x - shrine[0], z - shrine[1]) < r + 8.7) {
        for (let k = 0; k < 7; k++) cluster();
        continue;
      }
      spires.push([x, z, top, r]);
      for (let j = 0; j < 6; j++) {
        const a = j * 2.4;
        groups[j === 0 && cluster() < 0.15 ? 2 : 3].push([
          x + Math.cos(a) * r * 0.38,
          z + Math.sin(a) * r * 0.38,
          0.65 + cluster() * 1.44,
          top - 1.21,
        ]);
      }
    }
  }
  // Dense stands along water and sheltered slopes rather than a uniform grid.
  for (let n = 0; n < 640; n++) {
    const u = rand() * 660 - 330,
      v = rand() * 660 - 330;
    if (Math.hypot(u, v) < 72 || height(u, v) < -14) continue;
    for (let j = 0; j < 8; j++) {
      const x = u + rand() * 26 - 13,
        z = v + rand() * 26 - 13;
      if (
        blocked(x, z) ||
        height(x, z) < -13.85 ||
        Math.abs(height(x + 1, z) - height(x, z)) > 1.27
      )
        continue;
      groups[n % 9 === 0 ? 2 : 3].push([x, z, 0.45 + rand() * 1.13]);
    }
  }

  return groups;
}
export function northernTrees(groups, height, blocked) {
  const fire = random(7102);
  for (let i = 0; i < 2550; i++) {
    let d = 72 + fire() * 573,
      x = -50 + (fire() - 0.5) * 430;
    if (i < 390) {
      d = 237 + fire() * 99;
      x = -50 + (i % 2 ? -1 : 1) * (10 + fire() * 44);
    }
    if (i < 55) {
      d = 45 + fire() * 22;
      x = -50 + (i % 2 ? -1 : 1) * (9 + fire() * 26);
    }
    if (i === 0) {
      x = -42.3;
      d = 61;
    }
    const z = -368.27 - d,
      h = height(x, z);
    if (
      h < 21 ||
      (d > 459 && h > 151) ||
      blocked(x, z) ||
      Math.abs(x + 50) < 9 ||
      Math.abs(height(x + 1, z) - height(x - 1, z)) > 4.1
    )
      continue;
    groups[fire() < (d > 340 ? 0.63 : 0.13) ? 3 : 2].push([
      x,
      z,
      (i < 390 ? 1.45 : 0.76) + fire() * 0.97,
    ]);
  }
  for (let i = 0; i < 174; i++) {
    const side = i % 2 ? 1 : -1;
    const d = 224 + fire() * 112,
      x = -50 + side * (7.6 + fire() * 8.9),
      z = -368.27 - d;
    if (Math.abs(238 - d) < 5 || Math.abs(339 - d) < 5 || height(x, z) < 21) continue;
    groups[2].push([x, z, 1.98 + fire() * 1.64, height(x, z) - 0.74]);
  }
  for (const side of [-1, 1])
    for (let i = 0; i < 9; i++) {
      const z = -368.27 - 61 - i * 1.24;
      const x = -50 + side * (side === 1 ? 8.6 : 15) + side * fire() * 2;
      groups[2].push([x, z, 1.66 + fire() * 0.67, height(x, z) - 0.9]);
    }
  for (let i = 0; i < 280; i++) {
    const d = 208 + fire() * 137,
      x = -50 + (i % 2 ? -1 : 1) * (13 + fire() * 38),
      z = -368.27 - d;
    if (height(x, z) > 23 && !blocked(x, z)) groups[2].push([x, z, 0.65 + fire() * 1.21]);
  }
}
export async function grove(
  scene,
  time,
  height,
  blocked,
  trees,
  relief,
  branches,
  yieldUI,
  spires,
  register,
) {
  const rand = random(8881);
  const bark = new T.MeshStandardMaterial({
    color: 0x856048,
    map: relief,
    bumpMap: relief,
    bumpScale: 0.128,
    side: T.DoubleSide,
  });
  const clearance = { value: 0 };
  scene.userData.sightline = clearance;
  clearSightline(bark, clearance);
  const matrix = new T.Object3D();
  const groups = forestLayout(height, blocked, spires, rand);
  paintShadows();
  function paintShadows() {
    const n = 1536,
      canvas = document.createElement("canvas");
    canvas.width = canvas.height = n;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, n, n);
    ctx.scale(1.92, 1.92);
    ctx.translate(400, 400);
    for (const trees of groups)
      for (const [x, z, size] of trees) {
        const a = x + 0.84 * size,
          b = z - 0.74 * size,
          r = 3.65 * size;
        const grad = ctx.createRadialGradient(a, b, 0, a, b, r);
        grad.addColorStop(0, "rgba(0,0,0,.71)");
        grad.addColorStop(0.53, "rgba(0,0,0,.45)");
        grad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = grad;
        ctx.fillRect(a - r, b - r, r * 2, r * 2);
        ctx.save();
        ctx.translate(x + size * 2.9, z - size * 2.8);
        ctx.rotate(-0.76);
        ctx.scale(1.88, 0.73);
        const penumbra = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
        penumbra.addColorStop(0, "rgba(0,0,0,.63)");
        penumbra.addColorStop(0.61, "rgba(0,0,0,.45)");
        penumbra.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = penumbra;
        ctx.fillRect(-r, -r, r * 2, r * 2);
        ctx.restore();
      }
    for (const [x, z, , type] of ward) {
      ctx.save();
      ctx.translate(x, z);
      const span = type === 5 ? 10 : 5;
      for (let i = 6; i >= 0; i--) {
        ctx.fillStyle = "rgba(0,0,0,.115)";
        ctx.fillRect(-span - i * 0.32, -span - i * 0.32, 2 * span + i * 0.64, 2 * span + i * 0.64);
      }
      ctx.restore();
    }
    const map = new T.CanvasTexture(canvas);
    map.flipY = false;
    const ground = scene.getObjectByName("Valley");
    const uv = ground.geometry.attributes.uv.clone();
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + uv.getX(i) / 100, 0.5 + uv.getY(i) / 100);
    map.channel = 1;
    ground.geometry.setAttribute("uv1", uv);
    ground.material.aoMap = map;
  }
  northernTrees(groups, height, blocked);
  for (const group of groups) for (const [x, z, k] of group) register(x, z, 0.34 + 0.24 * k);
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) * Math.PI) / 6;
    groups[2 + (i % 2)].push([cx + 36 * Math.sin(a), cz + 36 * Math.cos(a), 1.72, deckY - 0.23]);
  }
  const sprays = [];
  for (const [index, places] of groups.entries()) {
    await yieldUI();
    const near = index < 2,
      pine = index % 2;
    const tree = trees.getObjectByName(pine ? "Pine" : "Acer");
    const leaves = wind(
      new T.MeshLambertMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        emissive: pine ? 0x070901 : 0x2b0802,
        map: near ? leafMap(pine) : sprays[pine],
        alphaTest: 0.32,
        alphaToCoverage: false,
      }),
      time,
      near ? 0.007 : 0.009,
    );
    if (!near) {
      const bend = leaves.onBeforeCompile;
      leaves.customProgramCacheKey = () => "canopy-daylight";
      leaves.onBeforeCompile = (s, r) => {
        bend(s, r);
        s.uniforms.daylight = scene.userData.daylight;
        const v = "varying float lightLeaf;\n";
        s.vertexShader =
          v +
          s.vertexShader.replace(
            "#include <project_vertex>",
            `
          vec3 dir=mat3(instanceMatrix)*position;
          lightLeaf=clamp(.44+.128*dot(dir.xz,vec2(-.83,.65))+.081*(position.y-4.),0.,1.);
          #include <project_vertex>`,
          );
        s.fragmentShader =
          v +
          "uniform float daylight;\n" +
          s.fragmentShader.replace(
            "#include <opaque_fragment>",
            `
          outgoingLight*=mix(vec3(.42,.71,.89),vec3(1.46,1.26,.91),lightLeaf);
          outgoingLight+=vec3(.145,.119,.042)*daylight*pow(lightLeaf,4.)*smoothstep(.46,.85,vMapUv.y);
          #include <opaque_fragment>`,
          );
      };
    }
    clearSightline(leaves, clearance);
    let clusters;
    if (near) {
      clusters = wind(leaves.clone(), time, 0.007);
      clusters.map = sprays[pine] = leafMap(pine, true);
      clearSightline(clusters, clearance);
    }
    const shapes = [
      near ? tree.geometry : orchardTree(pine),
      crowns(pine, near ? tree.userData.tips : null),
    ];
    // Additional sprays are confined to the near field. Their drooping silhouette
    // covers branch ends at eye level and leaves openings through the crown.
    if (!near) shapes.push(crowns(pine, null, false, 192));
    shapes.forEach((geo, i) => {
      const inst = new T.InstancedMesh(geo, i ? leaves : bark, places.length);
      if (near) {
        inst.userData = {
          detail: 18,
          proxy: i
            ? crowns(pine, tree.userData.tips, true)
            : branches.getObjectByName(tree.name).geometry,
          proxyMaterial: i ? clusters : bark,
        };
      }
      if (!near)
        inst.userData =
          i === 2
            ? { range: 23, reflect: false }
            : i
              ? { range: 361, detail: 112, proxy: crowns(pine, null, false, 15), reflect: false }
              : { range: 232, detail: 35, proxy: orchardTree(pine, true), reflect: false };
      inst.castShadow = i !== 2;
      inst.receiveShadow = near || i === 0;
      places.forEach(([x, z, size, alt], j) => {
        matrix.position.set(x, alt ?? height(x, z), z);
        matrix.rotation.y = x * 2;
        matrix.scale.set(
          size,
          size * (near ? (index === 1 ? 0.7 : 1) : 0.98 + 0.24 * sin(z)),
          size * (near ? 1 : 1 + 0.21 * cos(x)),
        );
        matrix.updateMatrix();
        inst.setMatrixAt(j, matrix.matrix);
        if (i) {
          const patch = 0.5 + 0.5 * sin(0.067 * x + 0.037 * z) * cos(0.033 * x - 0.074 * z);
          const tint = new T.Color().setHSL(
            0,
            0,
            near ? 0.8 + 0.2 * rand() : 0.76 + 0.17 * patch + 0.066 * rand(),
          );
          if (!near)
            tint.multiply(
              new T.Color(
                pine
                  ? [0xffefba, 0xd8ffc8, 0x94d0d1, 0xeaf1ae, 0x8fbdb2][j % 5]
                  : z < -368
                    ? [0xff7429, 0xff992d, 0xffed38, 0xff4b16, 0xffef91][j % 5]
                    : [0xffcab9, 0xffb268, 0xffdd9e][j % 3],
              ),
            );
          inst.setColorAt(j, tint);
        }
      });
      scene.add(inst);
    });
  }
}
