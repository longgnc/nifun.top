import * as T from "three";
import { seam } from "./pass.js";

// Uneven buttresses and saddles, in the same coordinates as the northern pass.
// The opening between the two central massifs frames the rising sun.
const summits = [
  [-495, 804, 242],
  [-397, 765, 254],
  [-329, 843, 284],
  [-261, 792, 240],
  [-207, 826, 282],
  [-169, 817, 263],
  [-128, 856, 246],
  [-71, 891, 213],
  [7, 877, 235],
  [54, 838, 259],
  [102, 853, 303],
  [134, 871, 281],
  [180, 840, 249],
  [248, 809, 278],
  [326, 887, 258],
  [413, 819, 267],
  [502, 789, 246],
  [-355, 970, 277],
  [-233, 1003, 288],
  [-98, 1024, 259],
  [-33, 1040, 240],
  [33, 1006, 270],
  [211, 1030, 309],
  [333, 980, 278],
  [468, 988, 269],
];
const { abs, max, sin, cos, floor } = Math;
const { smoothstep, lerp } = T.MathUtils;
function hash(i, j) {
  let h = Math.imul(i, 374761393) + Math.imul(j, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1;
}
function ridge(x, z) {
  const i = floor(x),
    j = floor(z),
    u = smoothstep(x - i, 0, 1),
    v = smoothstep(z - j, 0, 1);
  return abs(
    lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v),
  );
}
export function summitHeight(x, d) {
  const a = x + 7 * sin(d * 0.066 + x * 0.028) + 2 * sin(d * 0.132 - x * 0.071);
  const b = d + 6 * cos(x * 0.06 + d * 0.031);
  let h = 121;
  for (const [cx, cd, y] of summits) {
    const dz = b - cd,
      dx = a - cx + dz * 0.31 * sin(cx);
    if (abs(dx) > 199 || abs(dz) > 205) continue;
    const slope = dx < 0 ? 0.87 : 1.08;
    const side = abs(dx) * slope,
      front = abs(dz) * 0.83;
    h = max(h, y - max(side + 0.31 * front, front + 0.34 * side));
  }
  let u = (a + 0.2 * b) / 26,
    v = b / 47;
  for (let i = 0, k = 30; i < 5; i++, k *= 0.49) {
    h += k * (0.28 - ridge(u, v));
    const next = u * 1.97 + v * 0.56;
    v = v * 1.97 - u * 0.56;
    u = next;
  }
  return lerp(88, h, smoothstep(d, 692, 762) * (1 - smoothstep(d, 1050, 1130)));
}

const snow = `
uniform float daylight;
vec3 alpenglow(vec3 pos,vec3 normalW,float visibility,float level){
 vec2 uv=vec2(pos.x+.34*pos.z-.29*pos.y,pos.z*.65+pos.y);
 vec3 grain=texture2D(field,uv*.015).rgb-.5;
 vec3 stria=texture2D(field,uv*vec2(.042,.010)+grain.r*.026).rgb-.5;
 vec3 n=normalize(normalW+grain*.43+stria*.28);
 float face=dot(n,normalize(vec3(-.89,.32,.29)));
 float fracture=grain.r*.56+stria.g*.35+stria.r*.42;
 float high=smoothstep(level-18.,level+32.,pos.y+fracture*28.);
 float ribs=texture2D(field,vec2(uv.x*.084,uv.y*.014)+stria.r*.035).g-.5;
 float pack=smoothstep(.53,.73,n.y+fracture+.49*high-.245+ribs*.28);
 float sunlit=smoothstep(-.014,.49,face+fracture*.57+ribs*.29)*visibility;
 float rim=smoothstep(level+19.,level+104.,pos.y);
 float direct=sunlit*(.24+.76*smoothstep(level-4.,level+44.,pos.y));
 vec3 slate=mix(vec3(.038,.049,.103),vec3(.23,.164,.191),.42+.4*face+fracture);
 vec3 blue=mix(vec3(.15,.186,.35),vec3(.51,.568,.77),clamp(n.y*.84+grain.r*.32+rim*.22,0.,1.));
 vec3 shadow=mix(slate,blue,pack);
 vec3 rock=mix(vec3(.34,.107,.054),vec3(.79,.339,.102),rim);
 vec3 ice=mix(vec3(1.25,.386,.107),vec3(1.72,.99,.39),rim);
 vec3 gold=mix(rock,ice,pack)*(.78+.39*max(face,0.)+.4*fracture);
 vec3 result=mix(shadow*vec3(.71,.79,.92),gold,direct)*(.96+.33*ribs+.27*grain.g);
 result+=vec3(.38,.126,.04)*rim*pow(max(0.,1.-abs(dot(n,normalize(cameraPosition-pos)))),3.);
 return result*mix(vec3(.61,.48,.65),vec3(1.),daylight);
}`;

// Reuse the existing stone shader and its mip-mapped mineral field on playable slopes.
export function snowline(mat, daylight) {
  const base = mat.onBeforeCompile,
    key = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => key + "-snow";
  mat.onBeforeCompile = (s) => {
    base(s);
    s.uniforms.daylight = daylight;
    s.fragmentShader = s.fragmentShader
      .replace("uniform sampler2D field;", "uniform sampler2D field;" + snow)
      .replace(
        "#include <opaque_fragment>",
        `
    float line=smoothstep(142.,177.,worldP.y)*smoothstep(820.,909.,-worldP.z);
    if(line>0.)outgoingLight=mix(outgoingLight,alpenglow(worldP,normalize(upN),.86,172.),line);
    #include <opaque_fragment>`,
      );
  };
}

export function alpine(root, daylight, field, soft) {
  const w = soft ? 260 : 624,
    h = soft ? 108 : 248;
  const g = new T.PlaneGeometry(1, 1, w, h),
    p = g.attributes.position;
  const open = new Float32Array(p.count);
  for (let j = 0; j <= h; j++) {
    let horizon = 0;
    const d = 692 + (j * 438) / h;
    for (let i = 0; i <= w; i++) {
      const x = (i * 1120) / w - 560,
        y = summitHeight(x, d),
        k = j * (w + 1) + i;
      // Fold the outer shoulders towards the valley to keep the return pan enclosed.
      const wing = smoothstep(abs(x), 300, 565);
      p.setXYZ(k, x + Math.sign(x) * wing * (d - 830) * 0.72, y, -seam - d + wing * 455);
      // Scan towards the dawn. Shoulders cast long shadows into the next couloir.
      horizon = max(y, horizon - (1120 / w) * 0.32);
      open[k] = 1 - smoothstep(horizon - y, 0, 11);
    }
  }
  const a = g.index.array;
  for (let i = 0; i < a.length; i += 3) [a[i], a[i + 1]] = [a[i + 1], a[i]];
  g.computeVertexNormals();
  g.setAttribute("access", new T.BufferAttribute(open, 1));
  const mat = new T.ShaderMaterial({
    uniforms: { daylight, field: { value: field } },
    vertexShader: `attribute float access; varying float lit; varying vec3 P,N;
  void main(){P=position;N=normal;lit=access;gl_Position=projectionMatrix*modelViewMatrix*vec4(P,1.);}`,
    fragmentShader: `varying vec3 P,N;varying float lit;uniform sampler2D field;
  ${snow}
  void main(){
    vec3 c=alpenglow(P,normalize(N),lit,200.);
    float dist=distance(P,cameraPosition);
    float mist=(1.-smoothstep(140.,231.,P.y))*.75;
    float haze=smoothstep(160.,575.,dist);
    float farFade=smoothstep(500.,635.,dist);
    vec3 air=mix(vec3(.42,.366,.559),vec3(.97,.531,.33),smoothstep(218.,296.,P.y));
    air*=mix(vec3(.36,.33,.57),vec3(1.),daylight);
    c=mix(c,air,min(1.,.035+mist+haze*.56+farFade*.44));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`,
  });
  const mesh = new T.Mesh(g, mat);
  mesh.name = "北境雪岭";
  root.add(mesh);
  return mesh;
}
