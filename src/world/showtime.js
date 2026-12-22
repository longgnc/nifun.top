import * as T from "three";
import { cx, cz, deckY } from "./festival.js";
import { random } from "./grove.js";
const { sin, cos, PI, exp } = Math,
  tau = PI * 2;
function corolla() {
  const g = new T.PlaneGeometry(1, 1, 10, 12),
    p = g.attributes.position,
    uv = g.attributes.uv;
  const colors = [];
  for (let i = 0; i < p.count; i++) {
    const s = uv.getX(i) * 2 - 1,
      t = uv.getY(i);
    const w = 0.014 + 0.46 * Math.pow(Math.max(0, sin(PI * t)), 0.49) * (0.48 + 0.64 * t);
    // Fold the edges upward and split the tip along its centre vein.
    p.setXYZ(
      i,
      w * s,
      t - 0.48 - 0.093 * exp(-s * s * 42) * t ** 5,
      0.24 * s * s * sin(t * PI) + 0.18 * t * t + 0.08 * t * s - 0.08 * sin(t * PI),
    );
    const vein = 0.13 * exp(-s * s * 100) + 0.047 * cos(s * 31 + t * 2.3);
    colors.push(0.76 + 0.22 * t, 0.29 + 0.66 * t - vein, 0.37 + 0.59 * t - vein);
  }
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}
// Use analytic trajectories in song seconds. A late join, skipped frame or
// clock correction produces the same petal positions as uninterrupted playback.
export function stageLights(stage, cloud, soft) {
  const fx = new T.Group();
  stage.add(fx);
  const petals = new T.InstancedMesh(
    corolla(),
    new T.MeshStandardMaterial({
      side: T.DoubleSide,
      roughness: 0.54,
      vertexColors: true,
      emissive: 0x42160e,
      transparent: true,
      depthWrite: false,
    }),
    soft ? 192 : 534,
  );
  petals.material.forceSinglePass = true;
  petals.instanceMatrix.setUsage(T.DynamicDrawUsage);
  petals.frustumCulled = false;
  fx.add(petals);
  const rand = random(38),
    obj = new T.Object3D();
  const seeds = Array.from({ length: petals.count }, (_, i) => {
    petals.setColorAt(
      i,
      new T.Color([0xffc4a1, 0xf56c69, 0xffb7b0, 0xffddbb, 0xffd275, 0xffdfeb][i % 6]),
    );
    return {
      a: rand() * tau,
      v: 3 + rand() * 5,
      s: 0.049 + rand() * 0.091,
      spin: (rand() - 0.5) * 12,
      lift: rand() * 1.66 + 1.55,
      birth: i % 5 < 2 ? -1.55 + rand() * 0.98 : rand() * 0.53 - 0.08,
      offset: rand() * tau,
    };
  });
  // Narrow luminous cores, long soft edges and small turbulent ripples.
  const blend = { transparent: true, depthWrite: false, blending: T.AdditiveBlending };
  const t = { value: 0 },
    fade = { value: 0 };
  const wave = new T.ShaderMaterial({
    ...blend,
    uniforms: { t, fade },
    vertexShader: `
 varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 p;uniform float t,fade;
 void main(){
 float r=length(p),a=atan(p.y,p.x);
 float ripple=.058*sin(11.*a+3.*t)+.03*sin(23.*a-t)+.02*sin(35.*a+6.*t);
 float head=t<0.?2.2-2.7*t:2.2+11.*(1.-exp(-1.13*t));
 float d=abs(r-head+ripple);
 float tail=abs(r-head+.55+.19*cos(a*6.+t));
 float beam=exp(-2.5*d)*.6+exp(-18.*d)+.5*exp(-13.*tail);
 float well=.8*exp(-r*r*.087)*exp(-abs(t)*1.35);
 vec3 rgb=mix(vec3(1.,.43,.105),vec3(1.,.86,.52),exp(-d*5.));
 gl_FragColor=vec4(rgb,fade*(beam+well)*(.67+.22*cos(a*8.+t))*(1.-smoothstep(8.,13.,r)));}`,
  });
  for (let i = -1; i <= 1; i++) {
    const disk = new T.Mesh(new T.PlaneGeometry(26, 26), wave);
    disk.rotation.x = -PI / 2;
    disk.position.set(cx + i * 12, deckY + 0.022, cz + (i ? 0 : 3));
    fx.add(disk);
  }
  const dots = new T.BufferGeometry(),
    a = [];
  for (let i = 0; i < (soft ? 520 : 1690); i++) a.push(rand() * tau, rand(), rand(), (i % 3) - 1);
  dots.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      a.filter((_, i) => i % 4 !== 3),
      3,
    ),
  );
  const grit = new T.Points(
    dots,
    new T.ShaderMaterial({
      ...blend,
      uniforms: { t, fade, glow: { value: cloud } },
      vertexShader: `uniform float t;varying float opacity;attribute float lane;
 void main(){
 float age=t+position.y*1.52-.16;
 float r=.9+4.5*position.z*(1.-exp(-max(0.,age)*1.4));
 float a=position.x+age*(.64+.82*position.y);
 float h=.05+(1.7+position.y*3.)*age-1.48*age*age+.12*sin(13.*age+a);
 vec3 p=vec3(lane*12.+r*cos(a),h,(1.-abs(lane))*3.+r*sin(a));
 vec4 mv=modelViewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*mv;
 opacity=smoothstep(.0,.18,h)*(1.-smoothstep(1.26,2.55,age))*(.7+.3*sin(a*8.+age*13.));
 gl_PointSize=clamp((31.+42.*position.z)/max(1.,-mv.z),1.,24.);
 }`,
      fragmentShader: `uniform float fade;uniform sampler2D glow;varying float opacity;
 void main(){vec2 p=gl_PointCoord-.5;float core=exp(-dot(p,p)*120.);
 gl_FragColor=vec4(1.,.74+.2*core,.32+.41*core,(.4*texture2D(glow,gl_PointCoord).a+core)*opacity*fade);}`,
    }),
  );
  dots.setAttribute(
    "lane",
    new T.Float32BufferAttribute(
      a.filter((_, i) => i % 4 === 3),
      1,
    ),
  );
  grit.frustumCulled = false;
  grit.position.set(cx, deckY, cz);
  fx.add(grit);
  return (show) => {
    fx.visible = !!show;
    if (!show) return;
    t.value = show.phase * 4 - 1.65;
    fade.value = show.weight;
    petals.material.opacity = 0.96 * show.weight;
    let n = 0;
    for (const { a, v, s, spin, lift, birth, offset } of seeds) {
      const team = (n++ % 3) - 1,
        age = Math.max(0, t.value - birth);
      const drift = 1 - exp(-age * 1.36),
        angle = a + 1.08 * drift + 0.13 * age;
      const r = 0.9 + v * 0.68 * drift + 0.18 * sin(offset + 3 * age);
      const h =
        lift * (1 - exp(-age * 2.8)) - 0.31 * age * age + 0.17 * sin(age * 6 + offset) * drift;
      const scale = s * T.MathUtils.smoothstep(age, 0, 0.14) * T.MathUtils.smoothstep(h, 0, 0.24);
      obj.position.set(
        cx + team * 12 + r * cos(angle) + 0.21 * age,
        deckY + 0.08 + Math.max(0, h),
        cz + (team ? 0 : 3) + sin(angle) * r,
      );
      obj.rotation.set(
        a + spin * drift + sin(5 * age + offset),
        offset + age * spin * 0.77,
        angle * 2 + cos(6 * age + a),
      );
      obj.scale.setScalar(Math.max(0.0001, scale));
      obj.updateMatrix();
      petals.setMatrixAt(n - 1, obj.matrix);
    }
    petals.instanceMatrix.needsUpdate = true;
  };
}
