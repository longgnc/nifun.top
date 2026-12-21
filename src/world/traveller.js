import * as T from "three";

// Local y is measured from the sole. Bend only the free segment of each panel.
// Two damped channels decouple the lag of the heavy skirt and the light locks.
function cloth(model) {
  const breeze = { value: new T.Vector4() };
  const trims = {
    Locks: [1.57, 0.62, 1.02],
    Skirt: [0.966, 0.81, 0.26],
    Veil: [0.968, 0.72, 0.61],
    Ribbon: [1, 0.64, 1.05],
    Sleeve: [1.06, 0.29, 0.13],
    Mantle: [1.32, 0.18, 0.27],
  };
  model.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    m.side = T.DoubleSide;
    if (m.map) {
      m.map.anisotropy = 8;
      m.emissiveMap = m.map;
      m.emissive.setScalar(0.16);
    }
    if (m.name === "face") {
      m.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
        totalEmissiveRadiance+=diffuseColor.rgb*.12;`,
        );
      };
    }
    // Lid motion follows the same almond-shaped contours used to build the mesh.
    if (
      [
        "sclera",
        "limbus",
        "pupil",
        "bronze",
        "glint",
        "lash",
        "waterline",
        "lids",
        "fold",
      ].includes(m.name)
    ) {
      const lid = ["lids", "fold"].includes(m.name);
      m.customProgramCacheKey = () => m.name;
      m.onBeforeCompile = (shader) => {
        shader.uniforms.air = breeze;
        shader.vertexShader =
          "uniform vec4 air;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            `#include <begin_vertex>
        float t=clamp((abs(position.x)-.0151)/.032,.0,1.);
        float d=pow(max(.001,sin(3.14159*t)),.77);
        float mid=1.523+t*.003;
        float blink=1.-smoothstep(.012,.137,abs(mod(air.x,4.71)-2.4));
        float line=mid-.00295*d;
        float delta=position.y-mid;
        float shift=delta>0.?-.00933*d:.00137*d;
        ${lid ? "transformed.y+=shift*blink*max(0.,1.-abs(delta-(delta>0.?.00638:-.00432)*d)/.004);" : "transformed.y=mix(position.y,line,blink);"}
       `,
          );
      };
    }
    const part = trims[m.name];
    if (!part) return;
    const [anchor, length, gain] = part;
    m.customProgramCacheKey = () => m.name;
    m.onBeforeCompile = (shader) => {
      shader.uniforms.air = breeze;
      shader.vertexShader =
        "uniform vec4 air;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
      float along=clamp((${anchor.toFixed(3)}-position.y)/${length},0.,1.);
      float drift=along*along;
      float power=mix(air.y,air.z,${gain > 0.8 ? "1.0" : "0.0"});
      float x=position.x;
      float ripple=sin(air.x*5.1-along*6.4+x*17.)+.42*sin(air.x*8.1-along*8.7+x*30.);
      float wind=${gain}*(power*(1.14+along*.48)+(.05+power*.18)*ripple+.08);
      float trail=${length}*along;
      transformed.z-=trail*sin(wind)*(.24+along*.76);
      transformed.y+=trail*(1.-cos(wind))*(.22+.78*along);
      transformed.x+=drift*${gain}*(.014*sin(air.x*2.6-along*5.)+ripple*(.008+.045*power)+air.w*.44);
      transformed.y+=drift*${gain}*(.005+power*.029)*sin(5.*air.x+17.*x-6.*along);
    `,
        );
    };
  });
  return (t, dt, speed, leap, bank, stride) => {
    const air = breeze.value,
      d = T.MathUtils.damp;
    const pressure = Math.min(1, 0.09 * stride + speed + 0.63 * leap);
    air.set(t, d(air.y, pressure, 3.2, dt), d(air.z, pressure, 5.5, dt), d(air.w, bank, 3.5, dt));
  };
}

export function traveller(model, scene) {
  const flutter = cloth(model);
  const get = (name) => model.getObjectByName(name);
  const body = get("body"),
    head = get("head"),
    hair = get("hair"),
    tails = get("tails");
  const sword = get("sword"),
    tassel = get("tassel");
  const board = new T.Group();
  model.add(board);
  board.attach(sword);
  board.attach(tassel);
  const rig = new T.Group();
  model.add(rig);
  for (const piece of [body, head, hair, tails]) rig.attach(piece);
  const legs = [];
  for (const s of [-1, 1]) {
    const leg = get("thigh" + s),
      shoe = get("calf" + s),
      arm = get("arm" + s),
      sleeve = get("sleeve" + s);
    rig.attach(arm);
    leg.attach(shoe);
    arm.attach(sleeve);
    legs.push({ s, leg, shoe, arm, sleeve });
  }
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.receiveShadow = true;
    if (o.material.name === "face") o.material.roughness = 0.78;
  });
  const shade = new T.Mesh(
    new T.CircleGeometry(0.44, 36),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { strength: { value: 1 } },
      vertexShader:
        "varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 q;uniform float strength;void main(){gl_FragColor=vec4(.068,.024,.008,strength*(1.-smoothstep(.0,.5,distance(q,vec2(.5)))));}",
    }),
  );
  shade.rotation.x = -Math.PI / 2;
  scene.add(model, shade);
  const streams = [];
  for (let i = 0; i < 5; i++) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(34 * 3), 3));
    const stream = new T.Line(
      g,
      new T.LineBasicMaterial({
        color: i % 2 ? 0x8cffff : 0xffde8b,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    stream.frustumCulled = false;
    board.add(stream);
    streams.push(stream);
  }
  let step = 0,
    lean = 0;
  const { sin, cos, PI } = Math;
  function pose({ t, dt, pos, ground, angle, bank, phase, speed, standing }) {
    model.visible = shade.visible = true;
    const rise = T.MathUtils.smoothstep(phase, 0.21, 0.85);
    const draw = T.MathUtils.smoothstep(phase, 0, 0.76);
    const leap = sin(PI * T.MathUtils.smoothstep(phase, 0.16, 0.92));
    const glide = standing ? Math.min(speed / 22, 1) : 0;
    const stride = (1 - rise) * Math.min(1, speed / 3);
    flutter(t, dt, glide, leap, bank, stride);
    step += dt * Math.min(14, speed * 3.86);
    lean = T.MathUtils.damp(lean, glide * 0.19, 5, dt);
    model.position.copy(pos);
    model.position.y += leap * 0.47;
    model.rotation.set(lean * 0.24, angle, bank * 0.4, "YXZ");
    shade.position.set(pos.x, ground + 0.018, pos.z);
    shade.material.uniforms.strength = 0.61 / (1 + Math.abs(pos.y - ground));
    rig.position.y = 0.011 * sin(step * 2) * stride + 0.004 * sin(t * 2) - leap * 0.047;
    rig.rotation.z = 0.025 * sin(step) * stride;
    head.rotation.y = sin(t * 0.88) * 0.075 - bank * 0.29;
    hair.rotation.x = 0.044 * sin(t * 2.8) + 0.036 + glide * 0.035 + leap * 0.03;
    hair.rotation.z = sin(t * 1.4) * 0.028 + bank * 0.43;
    tails.rotation.x = 0.006 + 0.009 * sin(t * 2) + glide * 0.015 + leap * 0.016 + stride * 0.02;
    tails.rotation.z = 0.019 * sin(t * 2.2) + bank * 0.18;
    for (const { s, leg, shoe, arm, sleeve } of legs) {
      const cycle = step + (s > 0 ? 0 : PI),
        swing = sin(cycle) * stride;
      leg.position.x = s * (0.096 - 0.039 * rise);
      leg.position.z = s * 0.061 * rise;
      leg.rotation.x = -swing * 0.29 - leap * 0.42;
      shoe.rotation.x = Math.max(0, cos(cycle)) * 0.63 * stride + 0.49 * leap;
      arm.rotation.x = swing * 0.32 + rise * 0.14 + sin(t * 1.6) * 0.043;
      arm.rotation.z =
        s * (0.082 + rise * 0.27 + glide * 0.33 + leap * 0.61 + 0.026 * sin(t * 2.3));
      sleeve.rotation.x = -0.12 - leap * 0.38;
    }
    board.visible = phase > 0.002;
    if (!board.visible) return;
    board.scale.setScalar(0.05 + 0.95 * T.MathUtils.smoothstep(draw, 0, 0.73));
    board.position.set(
      sin(draw * PI) * 0.8,
      (1 - draw) * 0.88 - leap * 0.28,
      cos((draw * PI) / 2) * 0.5,
    );
    board.rotation.set((1 - draw) * 1.31, (1 - draw) * PI, 0.04 * sin(t * 3) * (1 - draw));
    tassel.rotation.y = 0.18 * sin(5 * t) + bank * 0.98;
    tassel.rotation.x = 0.09 * sin(t * 4) + glide * 0.14;
    streams.forEach(({ material, geometry }, j) => {
      material.opacity = 0.17 + 0.5 * glide + 0.18 * leap;
      const attr = geometry.attributes.position;
      for (let k = 0; k < attr.count; k++) {
        const q = k / (attr.count - 1),
          a = j * 1.26 - q * 5 + t * 3.6;
        attr.setXYZ(
          k,
          cos(a) * (0.14 + 0.18 * q),
          -0.034 + sin(a) * (0.05 + 0.18 * q),
          0.68 - q * (2.43 + glide * 2.15),
        );
      }
      attr.needsUpdate = true;
    });
  }
  return {
    pose,
    hide() {
      model.visible = shade.visible = false;
    },
  };
}
