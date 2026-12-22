import * as T from "three";

// The same repeatable field supplies the rolling bank and the detached wisps.
let field;
function weather() {
  if (field) return field;
  const size = 32,
    data = new Uint8Array(size ** 3);
  let seed = 7291;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = seed >>> 24;
  }
  field = new T.Data3DTexture(data, size, size, size);
  field.format = T.RedFormat;
  field.minFilter = field.magFilter = T.LinearFilter;
  field.wrapS = field.wrapT = field.wrapR = T.RepeatWrapping;
  field.needsUpdate = true;
  return field;
}
const noise = `
 uniform highp sampler3D vapor;
 uniform float clock,amount,daylight;
 float billow(vec3 p){
   vec3 u=p/32.;
   float a=texture(vapor,u).r;
   return .54*a+.28*texture(vapor,u*2.13+a*.034).r+.13*texture(vapor,u*4.46).r+.05*texture(vapor,u*9.23).r;
 }
`;
// Rasterize the Blender ellipsoids just once. The signed falloff extends
// beyond each puff so advection can break up the silhouette without holes.
let profile;
function envelope(lobes) {
  if (profile) return profile;
  const nx = 56,
    ny = 40,
    nz = 80;
  const data = new Uint8Array(nx * ny * nz);
  for (const [cx, cy, cz, rx, ry, rz] of lobes) {
    for (let z = 0; z < nz; z++) {
      const dz = (((z + 0.5) * 4.6) / nz - 2.56 - cz) / rz;
      if (Math.abs(dz) > 1.7) continue;
      for (let y = 0; y < ny; y++) {
        const dy = (((y + 0.5) * 2.2) / ny - 1.41 - cy) / ry,
          d2 = dz * dz + dy * dy;
        if (d2 > 2.89) continue;
        let i = (z * ny + y) * nx;
        for (let x = 0; x < nx; x++, i++) {
          const dx = (((x + 0.5) * 3.2) / nx - 1.6 - cx) / rx;
          const f = 1 - Math.sqrt(dx * dx + d2);
          data[i] = Math.min(255, Math.max(data[i], 128 + 186 * f));
        }
      }
    }
  }
  profile = new T.Data3DTexture(data, nx, ny, nz);
  profile.format = T.RedFormat;
  profile.minFilter = profile.magFilter = T.LinearFilter;
  profile.needsUpdate = true;
  return profile;
}
function bank(uniforms) {
  const box = new T.BoxGeometry(3.2, 2.2, 4.6);
  box.translate(0, -0.31, -0.26);
  const mesh = new T.Mesh(
    box,
    new T.ShaderMaterial({
      transparent: true,
      // Keep rooftop contact shadows out of the opaque cloud core.
      depthWrite: true,
      uniforms,
      vertexShader: `varying vec3 p,eye;
      void main(){
        p=position;
        eye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
      fragmentShader:
        noise +
        `
    varying vec3 p,eye;
    uniform highp sampler3D shape;
    uniform float wind;
    float density(vec3 point){
      vec3 q=point;
      q.z/=1.+wind*.32*smoothstep(0.,1.7,-point.z);
      vec3 uvw=(q+vec3(1.6,1.41,2.56))/vec3(3.2,2.2,4.6);
      float core=texture(shape,uvw).r;
      if(core<.12)return 0.;
      vec3 flow=q*3.7+vec3(.18,-.47,.69)*clock;
      float n=billow(flow);
      return smoothstep(.25,.72,core+1.22*(n-.54));
    }
    void main(){
      vec3 d=normalize(p-eye);
      vec3 b=(sign(d)*vec3(1.6,1.1,2.3)-(p+vec3(0.,.31,.26)))/(d+vec3(.000001));
      float span=min(b.x,min(b.y,b.z));
      float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
      int steps=int(clamp(122.-length(eye)*3.,14.,34.)*min(1.,span*.36))+1;
      float ds=span/float(steps);
      vec3 loc=p+d*ds*jitter;
      vec4 acc=vec4(0.);
      vec3 sun=normalize(vec3(-.51,.83,.24));
      for(int i=0;i<35;i++){
        if(i>=steps)break;
        float f=density(loc);
        if(f>.008){
          float shade=density(loc+sun*.19);
          float sky=texture(shape,(loc+vec3(1.6,1.41,2.56)+sun*.44)/vec3(3.2,2.2,4.6)).r;
          float light=clamp(.61+.53*loc.y+.46*(f-shade)-.69*sky,0.,1.);
          vec3 col=mix(vec3(.102,.145,.217),vec3(.602,.703,.84),light);
          col+=.065*(1.-f)*(1.-sky);
          float a=(1.-exp(-ds*f*8.7))*(1.-acc.a);
          acc+=vec4(col*a,a);
          if(acc.a>.992)break;
        }
        loc+=d*ds;
      }
      if(acc.a<.024)discard;
      gl_FragColor=vec4(acc.rgb/acc.a*daylight,acc.a*amount);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
    }),
  );
  mesh.name = "Cumulus";
  return mesh;
}
function wake(uniforms) {
  const count = 54,
    geo = new T.InstancedBufferGeometry(),
    plane = new T.PlaneGeometry(1, 1);
  geo.index = plane.index;
  geo.attributes = plane.attributes;
  geo.instanceCount = count;
  const samples = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4);
  geo.setAttribute("parcel", samples);
  const mesh = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
  attribute vec4 parcel;
  varying vec2 uv0;varying float age,seed;
  void main(){
   if(parcel.w>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
   age=parcel.w;seed=float(gl_InstanceID)*7.13;uv0=position.xy;
   vec4 mv=modelViewMatrix*vec4(parcel.xyz,1.);
   mv.xy+=position.xy*(.54+.38*fract(seed)+1.65*age);
   gl_Position=projectionMatrix*mv;
  }`,
      fragmentShader:
        noise +
        `
  varying vec2 uv0;varying float age,seed;
  uniform float wind;
  void main(){
    float r=length(uv0);
    if(r>.5)discard;
    float n=billow(vec3(uv0*4.9+seed,clock*.93+seed));
    float fade=smoothstep(0.,.1,age)*(1.-smoothstep(.28,1.,age));
    float opacity=fade*amount*(.036+.18*wind)*smoothstep(-.06,.32,.37-r+.58*(n-.51));
    gl_FragColor=vec4(mix(vec3(.21,.29,.39),vec3(.87,.9,.93),clamp(n+uv0.y,0.,1.))*daylight,opacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
    }),
  );
  mesh.frustumCulled = false;
  const trail = Array.from({ length: count }, () => ({ p: new T.Vector3(), t: -100 })),
    v = new T.Vector3(),
    inv = new T.Matrix4();
  let cursor = 0,
    last = -100;
  function update(root, t, phase, speed) {
    if (phase < 0.03) {
      last = -100;
      return;
    }
    root.updateWorldMatrix(true, false);
    inv.copy(root.matrixWorld).invert();
    if (t - last > 0.5) for (const p of trail) p.t = -100;
    const step = 1 / (13 + Math.min(1, speed / 13) * 45);
    if (t - last > step) {
      const s = trail[cursor],
        k = cursor * 2.4;
      s.t = last = t;
      s.p
        .set(0.44 * Math.cos(k), -0.36 + 0.124 * Math.sin(k * 4), 0.35 * Math.sin(k) - 0.67)
        .applyMatrix4(root.matrixWorld);
      cursor = (cursor + 1) % count;
    }
    for (let i = 0; i < count; i++) {
      const a = (t - trail[i].t) / 1.09;
      if (a >= 1) {
        samples.setXYZW(i, 0, 0, 0, 1);
        continue;
      }
      v.copy(trail[i].p).applyMatrix4(inv);
      v.x += 0.37 * a * Math.sin(3 * i + t * 2.2);
      v.y += a * (0.12 + 0.23 * Math.sin(i * 4.1 + t * 2.91));
      samples.setXYZW(i, v.x, v.y, v.z, a);
    }
    samples.needsUpdate = true;
  }
  return { mesh, update };
}
export function nimbus(root) {
  const proxy = root.getObjectByProperty("isMesh", true);
  const lobes = JSON.parse(proxy.userData.cloudLobes);
  proxy.visible = false;
  const uniforms = {
    clock: { value: 0 },
    vapor: { value: weather() },
    shape: { value: envelope(lobes) },
    amount: { value: 0 },
    wind: { value: 0 },
    daylight: { value: 1 },
  };
  const fog = bank(uniforms),
    wisps = wake(uniforms);
  fog.renderOrder = 2;
  fog.onBeforeRender = (_, scene) => {
    uniforms.daylight.value = 0.22 + 0.78 * (scene.userData.daylight ?? 1);
  };
  root.add(fog, wisps.mesh);
  return {
    kind: "nimbus",
    root,
    wing: -1,
    step({ phase, t, speed, dt }) {
      root.visible = phase > 0.001;
      const amount = T.MathUtils.smoothstep(phase, 0, 0.7);
      root.scale.setScalar(Math.max(0.001, amount * 0.86));
      root.position.set(0, -0.075 - (1 - amount) * 0.32, 0);
      uniforms.amount.value = amount;
      uniforms.wind.value = T.MathUtils.clamp(speed / 15, 0, 1);
      uniforms.clock.value += dt * (0.76 + Math.min(0.95, speed * 0.052));

      wisps.update(root, t, phase, speed);
    },
  };
}
