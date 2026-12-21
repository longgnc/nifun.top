import { cranes } from "./cranes.js";
import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { random, leafMap } from "./grove";
export function atmosphere(scene, time, soft = false) {
  const targetColor = new T.Color();
  const light = { value: 1 };
  scene.userData.daylight = light;
  const sky = new T.Mesh(
    new T.SphereGeometry(640, 48, 24),
    new T.ShaderMaterial({
      uniforms: { light, clock: time },
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `
  varying vec3 eye;
  void main(){
    eye=position;
    gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
  }`,
      fragmentShader: `
   varying vec3 eye;
   uniform float light,clock;
   float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
   }
   float fbm(vec2 p){
    float value=0.,weight=.51;
    for(int i=0;i<6;i++){
       value+=noise(p)*weight;
       p=mat2(1.66,1.19,-1.19,1.66)*p;
       weight*=.502;
    }
    return value;
   }
   void main(){
    vec3 d=normalize(eye);
    float h=max(0.,d.y);
    vec3 day=mix(vec3(1.,.823,.625),vec3(.068,.372,.77),smoothstep(.0,.64,h));
    day+=vec3(.08,.062,.043)*exp(-abs(h-.19)*7.);
    vec3 night=mix(vec3(.126,.095,.16),vec3(.004,.012,.053),smoothstep(.01,.51,h));
    vec3 col=mix(night,day,light);
    vec2 p=d.xz/(h+.13);
    vec2 low=p*1.5+clock*vec2(.032,-.007);
    vec2 high=p*2.9+clock*vec2(.018,-.004);
    float a=fbm(low), b=fbm(high+vec2(13.1,a*.55));
    float layer=smoothstep(.025,.23,h);
    vec3 cloud=mix(vec3(.063,.084,.158),vec3(1.,.91,.8),light);
    col=mix(col,cloud,.54*smoothstep(.44,.75,b)*layer);
    vec3 shade=mix(vec3(.045,.052,.096),vec3(.55,.71,.82),light);
    col=mix(col,mix(cloud,shade,smoothstep(.58,.83,a)),.97*smoothstep(.464,.522,a)*layer);
    float autumn=smoothstep(346.,426.,-cameraPosition.z);
    vec3 sun=normalize(mix(vec3(-.76,.246,-.57),vec3(mix(.38,-.28,smoothstep(93.,199.,cameraPosition.y)),.205,-1.),autumn));
    float alpine=smoothstep(148.,212.,cameraPosition.y);
    vec3 highSky=mix(vec3(.81,.72,.64),vec3(.135,.34,.58),smoothstep(.0,.36,h));
    highSky=mix(highSky,vec3(1.,.915,.81),smoothstep(.38,.65,b+.22*(a-.5)));
    col=mix(col,mix(col*vec3(1.19,.94,.71),highSky,alpine),autumn*light);
    float s=distance(d,sun);
    vec3 tint=mix(vec3(.69,.79,1.),vec3(1.,.59,.214),light);
    col+=tint*((.39+.8*autumn)*exp(-6.*s)+(.88+1.7*autumn)*exp(-32.*s));
    col=mix(col,mix(vec3(.91,.94,1.),vec3(2.6,2.2,1.56),light),1.-smoothstep(.030,.032,s));
    vec2 stars=vec2(atan(d.z,d.x),asin(h))*148.;
    vec2 cell=floor(stars);
    float sparkle=hash(cell);
    float spot=length(fract(stars)-.25-.5*vec2(hash(cell+2.8),hash(cell-5.9)));
    col+=(1.-smoothstep(.0,.22,spot))*step(.984,sparkle)*(1.-light)*.76*smoothstep(.12,.39,h);
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
   }`,
    }),
  );
  sky.frustumCulled = false;
  // Shade clouds only where the depth buffer still shows sky.
  sky.renderOrder = 1000;
  scene.add(sky);
  const sun = new T.DirectionalLight(0xffe1b9, 2.45);
  sun.position.set(-21, 31, 20);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -17,
    right: 17,
    bottom: -14,
    top: 14,
    near: 0.5,
    far: 82,
  });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.018;
  sun.shadow.bias = -0.00011;
  sun.shadow.radius = 3;
  const ambient = new T.HemisphereLight(0xfff2e0, 0xffc7a1, 1.56);
  const lamps = [];
  for (const [x, y, z] of [
    [1.48, 2.2, 0.82],
    [-3.75, 2, 1.8],
    [5.72, 1.24, 5.92],
    [-4, 0.95, 4.42],
  ]) {
    const l = new T.PointLight(0xff9936, 6, 5);
    l.position.set(x, y, z);
    lamps.push(l);
    scene.add(l);
  }
  scene.add(sun, ambient, sun.target);
  const offset = sun.position.clone();
  const center = new T.Vector3(),
    target = new T.Vector3();
  scene.fog = new T.FogExp2(0xf8d5b6, 0.00273);
  const shader = Reflector.ReflectorShader;
  let stampFrame = -1,
    revision = 0,
    expanded = false,
    serial = 0;
  function makeWater(width, depth, x, y, z) {
    const water = new Reflector(new T.PlaneGeometry(width, depth), {
      textureWidth: 768,
      textureHeight: 384,
      multisample: 0,
      clipBias: 0.002,
      shader: {
        ...shader,
        uniforms: { ...shader.uniforms, clock: time },
        vertexShader:
          "varying vec2 surface;\n" +
          shader.vertexShader.replace("void main() {", "void main() {surface=position.xy;"),
        fragmentShader: `
    varying vec2 surface;
    varying vec4 vUv;
    uniform sampler2D tDiffuse;
    uniform float clock,daylight;
    float ring(vec2 p,float t){
     float r=length(p),phase=mod(t,3.6);
     return sin(36.*(r-phase)) * exp(-6.*abs(r-phase))*(1.-phase/3.6);
    }
    void main(){
     vec2 p=surface;
     float ripple=ring(p-vec2(2.7,.85),clock)+ring(p+vec2(2.2,-1.),clock+1.3)+ring(p-vec2(.8,-1.4),clock+2.5);
     float wave=sin(p.y*46.+clock*2.2+sin(p.x*4.+clock))*sin(p.y*13.+p.x*3.-clock);
     float n=wave*.004+sin(p.x*7.+p.y*28.+clock)*.002+ripple*.024;
     vec3 c=texture2D(tDiffuse,clamp(vUv.xy/vUv.w+vec2(n*.41,n),.001,.999)).rgb;
     gl_FragColor=vec4(c*${y < -1 ? "vec3(.21,.46,.52)" : "vec3(.84,.85,.84)"}+vec3(.025,.056,.046)+.095*max(0.,ripple),1.);
     ${
       y < -1
         ? `float bend=mix(8.*sin(-p.y*.036),-2.,smoothstep(87.,131.,p.y));
     float breadth=5.+14.*smoothstep(138.,184.,p.y)+35.*smoothstep(156.,208.,-p.y)*(1.-smoothstep(262.,320.,-p.y));
     float bank=abs(p.x-bend)-breadth;
     vec2 uvWater=vec2(p.x+.35*sin(p.y*1.6),p.y+clock*.8);
     float swell=sin(uvWater.x*1.5+uvWater.y*.47+clock)*cos(uvWater.y*2.14-uvWater.x*.29);
     float shallow=smoothstep(-3.5,3.7,bank+wave*.25+swell);
     float lace=1.-smoothstep(.0,.41,abs(bank-3.74+wave*.12+swell*.11));
     float glints=smoothstep(.76,1.,sin(uvWater.y*19.+swell*3.)*sin(uvWater.x*4.-clock));
     gl_FragColor.rgb+=vec3(.014,.093,.114)*(.75+.5*swell)*(.13+.87*daylight);
     gl_FragColor.rgb+=vec3(.56,.85,.95)*(.23+.77*daylight)*(.36*lace+.24*glints);
     gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.078,.324,.246)*(.15+daylight),shallow*.65);
     gl_FragColor.rgb*=1.-.43*smoothstep(.5,3.,bank+.32*wave);
     float wakes=sin(p.y*4.+clock*3.6+sin(p.x*5.))*.4+sin(p.y*9.+clock*7.+cos(p.x*6.))*.54;
     float crest=length(vec2(max(abs(p.x+3.)-8.,0.),p.y-186.));
     float foam=(1.-smoothstep(.6,7.,crest+wakes*1.4))*(.6+.4*wakes)+.48*pow(max(0.,cos(crest*3.-clock*4.+wakes)),6.)*(1.-smoothstep(3.,14.,crest));
     gl_FragColor.rgb+=vec3(.74,.95,1.)*foam*(.42+.58*daylight)+vec3(.008,.043,.057)+vec3(.31)*smoothstep(.85,.94,wakes)*smoothstep(.1,.77,sin(p.x*1.9+p.y));
     gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(vec3(.103,.084,.153),vec3(.49,.685,.745),daylight),smoothstep(90.,485.,vUv.w)*.85);`
         : ""
     }
     #include <colorspace_fragment>
    }`,
      },
    });
    if (soft) {
      water.material.fragmentShader = water.material.fragmentShader.replace(
        /vec3 c=texture2D[^;]*;/,
        "vec3 c=mix(vec3(.04,.055,.08),vec3(.35,.42,.42),daylight)+wave*.03;",
      );
    }
    water.material.uniforms.daylight = light;
    water.material.uniforms.clock = time;
    water.rotation.x = -Math.PI / 2;
    water.position.set(x, y, z);
    water.layers.set(1);
    water.camera.layers.enable(2);
    const reflect = water.onBeforeRender;
    let stamp = -Infinity,
      cached = -1;
    water.onBeforeRender = function (renderer, world, camera, ...rest) {
      if (soft) return;
      // The cached projection and texture stay paired. Ripples run every frame.
      const interval = expanded ? (y < -1 ? 1 / 12 : 1 / 24) : 1 / 7;
      if (cached === revision && time.value - stamp < interval) return;
      if (y < -1 && serial === stampFrame && cached === revision) return;
      cached = revision;
      stamp = time.value;
      stampFrame = serial;
      reflect.call(this, renderer, world, camera, ...rest);
    };
    scene.add(water);
    return water;
  }
  const water = makeWater(15, 8, 1, -0.13, 8.45);
  const channel = makeWater(134, 712, -48, -14.55, 0);
  const fly = cranes(scene, time);
  const rand = random(75);
  const seeds = Array.from({ length: 165 }, () => [
    rand() * 40 - 20,
    rand() * 18 - 6,
    rand() * 7,
    rand() * 6,
  ]);
  const drift = new T.InstancedMesh(
    new T.PlaneGeometry(0.174, 0.174),
    new T.MeshLambertMaterial({
      side: T.DoubleSide,
      map: leafMap(),
      alphaTest: 0.3,
      emissive: 0x421101,
    }),
    seeds.length,
  );
  drift.frustumCulled = false;
  seeds.forEach((_, i) => drift.setColorAt(i, new T.Color([0xe54b0c, 0xff9911, 0xbb2406][i % 3])));
  const o = new T.Object3D();
  scene.add(drift);
  return {
    water,
    channel,
    theme(day) {
      revision++;
      const lanterns = scene.userData.lanterns;
      if (lanterns) {
        lanterns.body.emissive.set(day ? 0x60240b : 0xff7f22);
        for (const material of lanterns.passes) material.visible = !day;
      }
      scene.userData.spray.color.set(day ? 0xd7f8ff : 0x6280a5);
      light.value = Number(day);
      sun.color.set(day ? 0xffe4bc : 0xa8bcff);
      sun.intensity = day ? 2.82 : 0.47;
      ambient.intensity = day ? 1.27 : 0.66;
      ambient.color.set(day ? 0xd5edff : 0x7186cb);
      ambient.groundColor.set(day ? 0xb0b4c2 : 0x755556);
      scene.fog.color.set(day ? 0x9ecbdb : 0x494463);
      lamps.forEach((l, i) => (l.intensity = (i < 2 ? 7 : 2) * (day ? 1 : 2)));
    },
    update(camera, speed, full, renderer) {
      const eye = camera.position,
        d = -eye.z - 368.27;
      const { smoothstep: s, lerp } = T.MathUtils;
      const region = s(d, -46, 42),
        blue = s(d, 320, 365) * (1 - s(eye.y, 58, 144));
      const through = s(eye.y, 125, 156) * (1 - s(eye.y, 166, 201));
      scene.fog.density = lerp(
        0.00273,
        0.0029 +
          0.006 * s(d, 220, 270) * (1 - s(d, 300, 355)) +
          0.015 * blue +
          0.036 * through -
          0.00123 * s(eye.y, 179, 212),
        region,
      );
      if (light.value)
        scene.fog.color
          .set(0x9ecbdb)
          .lerp(targetColor.set(0xd6c6ae), region)
          .lerp(targetColor.set(0x497f91), blue)
          .lerp(targetColor.set(0xfff6e7), through * region);
      sun.color
        .set(light.value ? 0xffe4bc : 0xa8bcff)
        .lerp(targetColor.set(0xffce85), region * light.value)
        .lerp(targetColor.set(0x8bd9ff), blue);
      if (full && Math.hypot(camera.position.x, camera.position.z) > 36) {
        camera.getWorldDirection(target).multiplyScalar(13).add(camera.position);
      } else target.setScalar(0);
      if (
        !soft &&
        (target.distanceToSquared(center) > 14 ** 2 || (!target.lengthSq() && center.lengthSq()))
      ) {
        center.copy(target);
        const size = center.lengthSq() ? 39 : 17;
        Object.assign(sun.shadow.camera, {
          left: -size,
          right: size,
          bottom: -size,
          top: size,
          far: 160,
        });
        sun.shadow.camera.updateProjectionMatrix();
        sun.target.position.copy(center);
        sun.position.copy(center).addScaledVector(offset, size === 17 ? 1 : 1.85);
        renderer.shadowMap.needsUpdate = true;
      }
      if (expanded !== full) revision++;
      expanded = full;
      serial++;
      channel.visible = full || camera.position.x < -10;
      if (scene.userData.mist) scene.userData.mist.color.set(light.value ? 0xfff7e8 : 0x858abb);
      const t = time.value;
      fly(t);
      seeds.forEach(([x, z, h, a], i) => {
        const y = (h + 7 - ((t * (0.48 + a * 0.053)) % 7)) % 7;
        const near = i < 60;
        const k = near ? 1 : 2;
        o.position.set(
          (near ? 5 : x) + Math.cos(a + t) * 0.67 - (7 - y) * 0.46 + (near ? Math.sin(i) * 2 : 0),
          y,
          (near ? 6 + Math.sin(i * 12) * 3 : z) + Math.sin(t + a) * 0.72,
        );
        const dist = camera.position.distanceTo(o.position);
        if (speed && dist < 5) {
          const f = speed * (1 - dist / 5);
          o.position.x += Math.sin(t * 11 + a) * f;
          o.position.y += Math.cos(t * 11 + a) * f;
        }
        o.rotation.set(a + t, t * 1.25, a + Math.sin(t * 2));
        o.scale.setScalar((Math.min(1, y * 2, (7 - y) * 2) * (0.61 + a * 0.06)) / k);
        o.updateMatrix();
        drift.setMatrixAt(i, o.matrix);
      });
      drift.instanceMatrix.needsUpdate = true;
    },
  };
}
