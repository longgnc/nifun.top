import * as T from "three";
import { bank, seam, stream } from "./pass.js";
import { leafMap } from "./grove.js";
const { sin, cos, PI } = Math;
export function weather(scene, time, soft, random) {
  const sky = scene.userData.daylight;
  const root = new T.Group();
  root.name = "Autumn mist";
  scene.add(root);
  const z = (d) => -d - seam;
  const sheet = new T.PlaneGeometry(1, 1, 28, 214);
  const p = sheet.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const d = 110 + (0.5 - p.getY(i)) * 437;
    p.setXYZ(
      i,
      bank(d) + p.getX(i) * (0.5 + 0.5 * T.MathUtils.smoothstep(d, 246, 340)) * 41,
      19.94,
      z(d),
    );
  }
  sheet.computeVertexNormals();
  const noise = `
 float hash(vec2 p){return fract(sin(dot(p,vec2(12.717,73.41)))*4781.63);}
 float n(vec2 p){vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
 return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);}
 `;
  function surface(frag) {
    return new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { clock: time, day: sky },
      vertexShader: `varying vec2 v;varying vec3 w;void main(){v=uv;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
      fragmentShader: `varying vec2 v;varying vec3 w;uniform float clock,day;${noise}
 void main(){${frag}
 float farFade=smoothstep(61.,155.,distance(w,cameraPosition));
 if(farFade>.998)discard;
 color=mix(color,vec3(.116,.236,.283),farFade);
 gl_FragColor=vec4(color*mix(vec3(.09,.13,.24),vec3(1.),day),1.);
 #include <colorspace_fragment>
 }`,
    });
  }
  root.add(
    new T.Mesh(
      sheet,
      surface(`
 vec2 q=w.xz*vec2(.9,3.)-vec2(clock*.35,clock*4.6);
 float r=n(q*.27)+.48*n(q*1.73)+.25*n(q*4.);
 float f=pow(1.-abs(normalize(cameraPosition-w).y),3.);
 vec3 color=mix(vec3(.008,.15,.162),vec3(.16,.48,.54),.44*r+f*.64);
 color+=vec3(.32,.55,.62)*smoothstep(1.2,1.52,r);
 color+=vec3(.3,.64,.7)*smoothstep(.32,.5,abs(v.x-.5))*r;`),
    ),
  );
  const waterfall = surface(`
 vec2 q=vec2(v.x*38.,v.y*6.+clock*2.9);
 float vein=n(q)*.66+.42*n(q*3.8)+.28*n(q*9.+clock);
 float a=smoothstep(.51,.67,vein+(.5-abs(v.x-.5))*1.95);
 if(a<.18)discard;
 vec3 color=mix(vec3(.13,.41,.49),vec3(.77,.94,1.08),.63*vein+.31*(1.-smoothstep(0.,.26,v.y)));
 `);
  const mist = document.createElement("canvas");
  mist.width = mist.height = 256;
  const c = mist.getContext("2d");
  for (let i = 0; i < 720; i++) {
    const a = random() * 6.28,
      r = Math.sqrt(random()) * 0.78,
      x = 128 + 124 * r * cos(a),
      y = 128 + 115 * r * sin(a),
      b = 9 + random() * 26;
    const g = c.createRadialGradient(x, y, 0, x, y, b);
    g.addColorStop(0, "rgba(255,255,255," + 0.114 * (1 - r) + ")");
    g.addColorStop(1, "rgba(195,212,233,0)");
    c.fillStyle = g;
    c.fillRect(x - b, y - b, b * 2, b * 2);
  }
  const pixels = c.getImageData(0, 0, 256, 256);
  const field = Float32Array.from({ length: 65536 }, () => random());
  function cloud(x, y) {
    const k = Math.floor(x),
      j = Math.floor(y),
      v = x - k,
      w = y - j;
    const sample = (i, l) => field[(i & 255) + ((l & 255) << 8)];
    return (
      (1 - w) * ((1 - v) * sample(k, j) + v * sample(k + 1, j)) +
      w * ((1 - v) * sample(k, j + 1) + v * sample(k + 1, j + 1))
    );
  }
  for (let i = 0; i < 65536; i++) {
    const x = i % 256,
      y = i >> 8;
    let f = 0;
    for (let j = 1; j <= 6; j++)
      f += (cloud(x / (64 >> j), y / (64 >> j)) - 0.5) * Math.pow(0.65, j - 1);
    const shade = 0.68 + 0.32 * (1 - y / 256) + f * 0.25;
    const alpha = pixels.data[4 * i + 3];
    pixels.data.set(
      [
        Math.min(255, shade * 295),
        Math.min(255, shade * 268),
        Math.min(255, shade * 241 + 10),
        Math.min(255, alpha * (1 + 1.24 * f)),
      ],
      4 * i,
    );
  }
  c.putImageData(pixels, 0, 0);
  const map = new T.CanvasTexture(mist);
  const fogs = [];
  function puff(x, y, d, w, h, water) {
    const m = new T.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false });
    const mesh = new T.Sprite(m);
    mesh.scale.set(w, h, 1);
    root.add(mesh);
    fogs.push({ mesh, x, y, d, water });
  }
  for (let i = 0; i < 9; i++) {
    const d = 365 + i * 18,
      side = i % 2 ? 1 : -1,
      x = stream(d) + side * 15.5;
    const h = 37 + random() * 20;
    const g = new T.PlaneGeometry(1, 1, 18, 44),
      v = g.attributes.position;
    for (let j = 0; j < v.count; j++) {
      const t = v.getY(j) + 0.5,
        k = d + v.getX(j) * (9 + 5 * (1 - t));
      v.setXYZ(
        j,
        stream(k) +
          side * (9.6 + 19 * t * t * t * t * t * t * t * t + 0.28 * sin(5 * v.getX(j) * PI)),
        19.7 + h * t,
        z(k),
      );
    }
    root.add(new T.Mesh(g, waterfall));
    for (let j = 0; j < 6; j++)
      puff(x + (random() - 0.5) * 7, 20 + random() * 4, d + random() * 10 - 5, 12, 8, true);
  }
  for (let i = 0; i < 218; i++)
    puff(
      random() * 610 - 305,
      140 + random() * 35,
      120 + 660 * random(),
      76 + random() * 96,
      34 + random() * 43,
      false,
    );
  for (let i = 0; i < 34; i++)
    puff(random() * 220 - 110, 65 + random() * 27, 190 + random() * 164, 86, 25, false);
  // Distant serrated ridge. Its silhouette is real geometry above the cloud layer.
  for (let row = 0; row < 2; row++) {
    const g = new T.PlaneGeometry(1, 1, 340, 64),
      v = g.attributes.position,
      col = [];
    for (let j = 0; j < v.count; j++) {
      const x = v.getX(j) * 920,
        t = v.getY(j) + 0.5;
      const summit =
        140 +
        137 * Math.exp(-Math.abs(x - 10) * 0.011) +
        37 * sin(0.042 * x) +
        21 * cos(0.132 * x) +
        5 * sin(x * 0.47) +
        random() * 3;
      const h = 67 + t * (summit - 55 + row * 14);
      const shadow =
        0.49 + 0.19 * sin(x * 0.34 + t * 8) + 0.19 * cos(x * 0.61 - t * 5) + 0.15 * random();
      v.setXYZ(j, x, h, z(762 + row * 92 + t * 112 + 25 * cos(x * 0.078 - t * 4) + 14 * shadow));
      col.push(
        ...new T.Color(0x233650)
          .lerp(
            new T.Color(0xfff4e8),
            T.MathUtils.smoothstep(h + shadow * 90 + 18 * sin(x * 0.61 - t * 8), 250, 320),
          )
          .multiplyScalar(0.12 + shadow * 0.94)
          .toArray(),
      );
    }
    g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    root.add(new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })));
    g.computeVertexNormals();
  }
  const n = soft ? 176 : 850,
    leaves = new T.InstancedMesh(
      new T.PlaneGeometry(0.29, 0.29),
      new T.MeshBasicMaterial({ map: leafMap(), alphaTest: 0.3, side: T.DoubleSide }),
      n,
    );
  const data = Array.from({ length: n }, (_, i) => {
    leaves.setColorAt(i, new T.Color([0xed370e, 0xff8523, 0xffbd38, 0xbc2008][i % 4]));
    return [random() * 54, random() * 30, random() * 54, random() * PI * 2];
  });
  leaves.frustumCulled = false;
  root.add(leaves);
  const shafts = [];
  const shaftMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    uniforms: { clock: time, day: sky },
    vertexShader: `varying vec2 v;varying float fade;
 void main(){v=uv;vec4 p=modelViewMatrix*vec4(position,1.);fade=smoothstep(2.,13.,-p.z)*(1.-smoothstep(40.,113.,-p.z));gl_Position=projectionMatrix*p;}`,
    fragmentShader: `uniform float clock,day;varying vec2 v;varying float fade;${noise}
 void main(){
 float cloud=n(vec2(v.x*5.,clock*.12))*.56+n(vec2(v.x*27.,clock*.23))*.31+n(vec2(v.x*98.,clock*.06))*.13;
 float beam=pow(cloud,2.2)*sin(v.y*3.14)*sin(v.x*3.14)*fade;
 gl_FragColor=vec4(mix(vec3(.42,.85,1.),vec3(1.,.64,.22),step(-710.,cameraPosition.z)),beam*(.085+.34*day));}`,
  });
  for (let d = 210; d < 487; d += 13) {
    const g = new T.PlaneGeometry(27, 50);
    const obj = new T.Mesh(g, shaftMat);
    obj.rotation.z = -0.47;
    obj.position.set(stream(d) + random() * 11 - 5, d < 340 ? 45 : 38, z(d));
    shafts.push(obj);
    root.add(obj);
  }
  const g = new T.BufferGeometry(),
    xyz = new T.BufferAttribute(new Float32Array(n * 3), 3);
  g.setAttribute("position", xyz);
  const points = new T.Points(
    g,
    new T.PointsMaterial({
      map,
      size: 0.28,
      color: 0xffdf87,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  points.frustumCulled = false;
  root.add(points);
  const o = new T.Object3D(),
    wrap = (x, m) => x - m * Math.floor(x / m + 0.5);
  scene.userData.autumn = (eye) => {
    const d = -eye.z - seam;
    root.visible = d > -280;
    if (!root.visible) return;
    const t = time.value;
    for (const beam of shafts) beam.visible = Math.abs(beam.position.z - eye.z) < 116 && eye.y < 84;
    for (const { mesh, x, y, d: dist, water } of fogs) {
      const factor = water ? 0.4 : 1;
      mesh.position.set(
        x + sin(t * 0.19 + dist) * 3 * factor,
        y + sin(t * 0.63 + x) * 1.35 * factor,
        z(dist),
      );
      mesh.material.color.set(sky.value ? (water ? 0xc0fdff : 0xffefd7) : 0x435577);
      const distance = mesh.position.distanceTo(eye);
      mesh.material.opacity =
        (water ? 0.87 : y < 100 ? 0.46 : 1.28) *
        T.MathUtils.smoothstep(
          eye.y,
          water ? 0 : y < 100 ? 35 : 65,
          water ? 2 : y < 100 ? 90 : 147,
        ) *
        T.MathUtils.smoothstep(distance, 1, water ? 11 : 29) *
        (1 - T.MathUtils.smoothstep(distance, 370, 470));
      mesh.visible = mesh.material.opacity > 0.008;
    }
    points.visible = d > 0 && eye.y < 153;
    leaves.visible = points.visible && d < 360;
    if (!points.visible) return;
    for (let i = 0; i < n; i++) {
      const [x, y, k, a] = data[i];
      o.position.set(
        eye.x + wrap(x + t * 2 + sin(t + a) - eye.x, 54),
        eye.y + wrap(y - t * 1.53 + sin(t + a) - eye.y, 30),
        eye.z + wrap(k + cos(a + t) - eye.z, 54),
      );
      o.rotation.set(t * 2 + a, a + t * 0.7, a - t * 1.73);
      o.scale.setScalar(0.44 + 0.89 * (a / 6.29));
      o.updateMatrix();
      leaves.setMatrixAt(i, o.matrix);
      xyz.setXYZ(
        i,
        eye.x + wrap(x + 0.6 * t - eye.x, 54),
        eye.y + wrap(y + t * 0.61 - eye.y, 30),
        o.position.z,
      );
    }
    leaves.instanceMatrix.needsUpdate = xyz.needsUpdate = true;
  };
}
