import * as T from "three";

// Periodic, mip-filtered fields shared by the stone, cloud, foam and paving shaders.
// Bake once. Red carries broad pigment, green wrinkles, blue a fine fossil grain.
export function mineralField() {
  const n = 512,
    data = new Uint8Array(n * n * 4),
    field = new Float32Array(n * n);
  let seed = 771;
  const next = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 8) / 16777216;
  for (let step = 64; step >= 1; step >>= 1) {
    const size = n / step,
      mask = size - 1,
      grid = new Float32Array(size * size);
    for (let i = 0; i < grid.length; i++) grid[i] = next() - 0.5;
    const fade = (t) => t * t * (3 - 2 * t);
    for (let y = 0; y < n; y++) {
      const row = Math.floor(y / step),
        l = row * size,
        k = ((row + 1) & mask) * size,
        dy = fade((y % step) / step);
      for (let x = 0; x < n; x++) {
        const col = Math.floor(x / step),
          c = (col + 1) & mask,
          dx = fade((x % step) / step);
        const a = grid[l + col] + (grid[l + c] - grid[l + col]) * dx;
        const b = grid[k + col] + (grid[k + c] - grid[k + col]) * dx;
        const i = n * y + x,
          v = a + (b - a) * dy;
        field[i] += v * (step / 64) ** 0.63;
        if (step === 16 || step === 2 || step === 1) {
          const band = step === 16 ? 0 : step === 2 ? 1 : 2;
          data[i * 4 + band] = Math.max(
            0,
            Math.min(
              255,
              128 + (step === 16 ? field[i] * 172 : step === 2 ? field[i] * 248 : v * 252),
            ),
          );
          if (step !== 1) field[i] = 0;
        }
      }
    }
  }
  const map = new T.DataTexture(data, n, n);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}
export function surfaceShader(
  material,
  field,
  fragment,
  defines = "",
  vertex = "",
  attributes = "",
) {
  material.customProgramCacheKey = () => defines + fragment + vertex;
  material.onBeforeCompile = (s) => {
    s.uniforms.field = { value: field };
    const shared = "varying vec3 worldP;varying vec3 upN;varying vec2 st;varying vec3 localP;\n";
    s.vertexShader =
      shared +
      attributes +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 st=uv; localP=position;worldP=position;upN=normal;
 #ifdef USE_INSTANCING
 worldP=(instanceMatrix*vec4(position,1.)).xyz;
 upN=normalize(mat3(instanceMatrix)*(normal/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz))));
 #endif
 ${vertex}`,
      );
    s.fragmentShader =
      shared +
      "uniform sampler2D field;\n" +
      defines +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        "#include <color_fragment>\n" + fragment,
      );
  };
  return material;
}

export function rockSurface(material, field, ground) {
  return surfaceShader(
    material,
    field,
    `
 vec3 p=worldP;
 vec2 uvR=vec2(p.x*.83+p.z*.67,p.y+.28*p.z-.17*p.x);
 vec2 jitter=texture2D(field,uvR*.019).rg-.5;
 vec3 layer=texture2D(field,uvR*vec2(.083,.022)+jitter*.017).rgb;
 vec3 grit=texture2D(field,uvR*vec2(.13,.23)+jitter*.06).rgb;
 vec3 bed=texture2D(field,vec2(p.z*.037-p.x*.023,p.y*.115+.17*jitter.r+.009*p.x)).rgb;
 float face=clamp(.76*layer.r+.27*layer.g+.22*grit.g+.26*bed.r-.26,0.,1.);
 float cleft=1.-smoothstep(.02,.14,abs(bed.r+.14*grit.g-.485));
 float strata=smoothstep(.38,.475,bed.r+.12*grit.g)-smoothstep(.475,.54,bed.r+.12*grit.g);
 float crack=(1.-smoothstep(.014,.046,abs(layer.r+.16*grit.g-.48)))*smoothstep(.43,.72,grit.r);
 float shelf=1.-smoothstep(.035,.18,abs(grit.r+.23*layer.r-.4));
 float glint=smoothstep(.59,.74,face+grit.r*.09);
 vec3 mineral=mix(vec3(.012,.048,.073),vec3(.36,.364,.266),face);
 mineral*=.62+.35*grit.r+.22*grit.g+.12*grit.b+.34*glint-.41*crack-.23*shelf-.37*cleft+.25*strata;
 vec3 strataN=normalize(upN);
 float lee=dot(strataN,normalize(vec3(-.64,.44,.61)));
 mineral*=mix(vec3(.53,.73,.86),vec3(1.33,1.19,.99),smoothstep(-.32,.66,lee));
 float fern=smoothstep(.53,.73,.42*max(upN.y,0.)+.43*layer.r+.29*grit.r+.23*jitter.x+.19*bed.g);
 mineral=mix(mineral,mix(vec3(.044,.118,.062),vec3(.23,.34,.085),grit.g),fern);
 float damp=(1.-smoothstep(12.,32.,abs(p.x+50.)+6.*jitter.x))*(1.-smoothstep(41.,65.,abs(p.z+208.)));
 mineral*=mix(vec3(.48,.68,.77),vec3(1.09,1.04,.96),smoothstep(-15.,89.,p.y))*(1.-damp*.28);
 float altitude=smoothstep(70.,200.,p.y);
 mineral=mix(mineral,mineral*vec3(.64,.88,1.1)+vec3(.038,.108,.128),altitude*.72);
 ${
   ground
     ? `
 float r=length(p.xz);
 float band=1.-smoothstep(.58,.91,upN.y+.13*jitter.x);
 float sand=cos(length(p.xz-vec2(-5.,8.))*27.)*.065*(1.-smoothstep(2.,7.,length(p.xz-vec2(-5.,8.))));
 vec3 meadow=texture2D(field,p.xz*.072).rgb;
 diffuseColor.rgb*=1.+sand+smoothstep(15.,40.,r)*(.48*meadow.r+.31*meadow.g+.135*meadow.b-.46);
 diffuseColor.rgb=mix(diffuseColor.rgb,mineral,smoothstep(31.,65.,r)*band);
 float sunlit=clamp(skyAccess+.21*jitter.x,0.,1.);
 diffuseColor.rgb*=mix(vec3(.22,.47,.61),vec3(1.04,1.07,1.),sunlit*sunlit);
 diffuseColor.rgb*=1.+smoothstep(55.,170.,r)*(.57*jitter.x+.19*jitter.y);
 `
     : `
 diffuseColor.rgb=mineral*(.22+2.34*vColor.g);
 `
 }
 `,
    ground ? "varying float skyAccess;\n" : "",
    ground ? "skyAccess=exposure;" : "",
    ground ? "attribute float exposure;varying float skyAccess;\n" : "",
  );
}

// In street space X runs along the curb. Keep the pattern continuous across
// segment seams. Distance derivatives fade the bevels before they shimmer.
export function paving(field, daylight) {
  const material = new T.MeshLambertMaterial();
  material.onBeforeCompile = (s) => {
    s.uniforms.field = { value: field };
    s.uniforms.daylight = daylight;
    const v = "varying vec3 roadEye;varying vec2 arcade;varying vec2 lane;varying float isSide;\n";
    s.vertexShader =
      v +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 vec3 world=(instanceMatrix*vec4(position,1.)).xyz;
 vec3 across=instanceMatrix[2].xyz;
 lane=vec2(abs(across.z)>abs(across.x)?world.x:world.z,position.z*length(across));
 vec3 gaze=cameraPosition-world;
 roadEye=vec3(abs(across.z)>abs(across.x)?gaze.xz:vec2(gaze.z,-gaze.x),gaze.y);
 float north=abs(instanceMatrix[3].z+134.);
 float south=abs(instanceMatrix[3].z-148.);
 arcade=vec2(north<south?-174.:-171.,(min(north,south)<.01 && abs(across.z)>2.)?1.:0.);
 isSide=1.-max(normal.y,0.);`,
      );
    s.fragmentShader =
      v +
      `uniform sampler2D field;uniform float daylight;
 float stoneHash(vec2 p){
 vec3 h=fract(p.xyx*vec3(.1031,.103,.0973));
 h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);
 }
` +
      s.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
 vec2 p=lane;
 float crossRoad=abs(p.y);
 vec3 mineral=texture2D(field,p*.26).rgb;
 vec3 veins=texture2D(field,vec2(p.x*.39,p.y*.68)+mineral.rg*.058).rgb;
 float edge=crossRoad-1.80;
 bool margin=edge>0.;
 float row=floor(p.y/.30);
 float seed=stoneHash(vec2(row,32.));
 float len=margin?.49:mix(.54,.96,seed);
 float width=margin?.165:.30;
 vec2 q=vec2(p.x,margin?edge:p.y);
 float idx=floor(q.y/width);
 q.x+=.51*mod(idx,2.)*len+.28*seed;
 vec2 dims=vec2(len,width);
 vec2 key=floor(q/dims);
 float value=stoneHash(key),tone=stoneHash(key+67.);
 vec2 brick=fract(q/dims);
 vec2 d=abs(brick-.5)*dims-dims*.5+.027;
 float dist=.027-length(max(d,0.))-min(max(d.x,d.y),0.);
 dist+=(veins.r-.5)*.017+(veins.g-.5)*.012+(mineral.b-.5)*.005;
 float aa=clamp(fwidth(dist)*.5,.0005,.025);
 float rim=smoothstep(.003-aa,.006+aa,dist);
 float bevel=1.-smoothstep(.005,.023,dist);
 float fissure=(1.-smoothstep(.006,.035,abs(veins.r+.16*mineral.g-.42)))*smoothstep(.41,.69,mineral.r);
 float grain=dot(mineral-.5,vec3(.23,.31,.19))+dot(veins-.5,vec3(.12,.16,.09));
 vec3 slate=mix(vec3(.176,.192,.184),vec3(.357,.352,.313),value);
 slate*=mix(vec3(.87,.94,1.05),vec3(1.06,.97,.92),tone);
 if(margin)slate*=edge<.165?1.35:.71;
 float moss=smoothstep(.22,.64,edge+.15*veins.g)*smoothstep(.45,.76,mineral.r+.22*veins.g);
 slate=mix(slate,vec3(.113,.145,.056),moss);
 float cut=mix(.78,1.26,smoothstep(.42,.58,brick.x+brick.y-.45));
 slate*=mix(1.,cut,bevel)*(.95+grain-.15*fissure);
 vec3 joint=vec3(.049,.053,.04)*(.59+mineral.r);
 vec3 paving=mix(joint,slate,rim);
 float fade=smoothstep(.13,.48,fwidth(p.x)+fwidth(p.y));
 diffuseColor.rgb=mix(paving,vec3(.207,.22,.215),fade)*(1.-.31*isSide);
 float sheen=pow(clamp(1.-abs(normalize(vViewPosition).z),0.,1.),2.);
 float softLight=.074+.067*(1.-daylight);
 `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
 outgoingLight+=diffuseColor.rgb*softLight*(.3+veins.r+sheen);
 // Project the hanging lanterns onto damp stone with a broken, rough reflection.
 vec2 view=roadEye.xy/max(roadEye.z,.32);
 vec2 mirror=p-3.9*view;
 mirror+=vec2(veins.g-.5,mineral.g-.5)*(.75+.07*length(view));
 float dx=abs(mod(mirror.x-arcade.x+11.,22.)-11.);
 float dy=abs(mod(mirror.y+.324,.648)-.324);
 float arc=arcade.y*(1.-smoothstep(42.,48.,abs(mirror.x-arcade.x)))*(1.-smoothstep(4.3,5.2,abs(mirror.y)));
 float wet=clamp(.26+.34*value+.78*grain-.14*fissure,.07,.84);
 float pool=1./(1.+.099*dx*dx);
 float lamps=arc*pool*wet*(.11+.36/(1.+dx*dx*2.+dy*dy*53.));
 float lightPool=arcade.y*.071/(1.+pow(abs(mod(p.x-arcade.x+11.,22.)-11.)*.37,2.));
 outgoingLight+=vec3(1.,.40,.086)*(lamps+lightPool)*(.43+.57*rim)*(1.-daylight);

 #include <opaque_fragment>`,
        );
  };
  return material;
}

// Hand-laid tile courses, translucent paper screens and ribbed silk shades.
export function townFinishes(field, light, time) {
  const silk = new T.MeshLambertMaterial({ side: T.DoubleSide });
  silk.onBeforeCompile = (s) => {
    s.uniforms.clock = time;
    s.uniforms.field = { value: field };
    s.vertexShader =
      "uniform float clock;varying vec2 weave;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
     weave=uv;
     float phase=instanceMatrix[3].z+uv.y*7.+clock*2.8+uv.x*3.;
     transformed.z+=.043*sin(14.*uv.x)+(.157*sin(phase)+.085*cos(phase*1.55))*(1.-uv.y);
     transformed.x+=.093*sin(phase*.85)*(1.-uv.y);
     transformed.y+=.213*abs(uv.x-.5)*(1.-uv.y);
    `,
      );
    s.fragmentShader =
      "uniform sampler2D field;varying vec2 weave;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
      vec2 d=vec2(weave.x-.5,(weave.y-.55)*3.45);
      float r=length(d);
      float a=atan(d.y,d.x);
      float petal=.141+.065*cos(5.*a);
      float stamp=min(abs(r-petal),abs(r-.256));
      float trim=min(abs(abs(d.x)-.433),abs(abs(weave.y-.5)-.469)*3.45);
      float gold=1.-smoothstep(.007,.017,min(stamp,trim));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.96,.631,.205),gold);
      diffuseColor.rgb*=.77+.14*sin(14.*weave.x)+.41*texture2D(field,d*1.43).g;
    `,
      );
  };

  const facade = surfaceShader(
    new T.MeshLambertMaterial(),
    field,
    `
 vec2 side=vec2(worldP.x+worldP.z,worldP.y);
 vec3 paper=texture2D(field,side*.39).rgb;
 float baked=1.-.49*smoothstep(.23,.5,localP.y)-.17*(1.-smoothstep(-.5,-.38,localP.y));
 diffuseColor.rgb*=baked*(.75+.24*paper.r+.16*paper.g+.1*paper.b);
 `,
  );
  const tile = surfaceShader(
    new T.MeshLambertMaterial({ side: T.DoubleSide }),
    field,
    `
 vec2 grid=st*vec2(36.,10.);
 vec2 alias=smoothstep(vec2(.22),vec2(.77),fwidth(grid));
 float flute=pow(.5+.5*cos(grid.x*6.283),3.);
 float lip=1.-smoothstep(.0,.18,fract(grid.y));
 float hip=1.-smoothstep(.0,.032,min(st.x,1.-st.x));
 float patina=texture2D(field,(floor(grid)+.5)/67.).r;
 float glint=pow(max(0.,sin(grid.x*6.283)),5.);
 diffuseColor.rgb*=.76+.49*patina+(.7*flute+.21*glint-.28)*(1.-alias.x)-.46*lip*(1.-alias.y);
 diffuseColor.rgb+=vec3(.18,.148,.073)*(hip+1.-smoothstep(.015,.038,st.y));
 `,
  );
  const screen = new T.MeshBasicMaterial();
  screen.onBeforeCompile = (s) => {
    s.uniforms.field = { value: field };
    s.uniforms.lightLevel = light;
    const variable = "varying vec2 panelUv;varying float seed;\n";
    s.vertexShader =
      variable +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 panelUv=uv;seed=fract(dot(instanceMatrix[3].xz,vec2(.119,.37)));`,
      );
    s.fragmentShader =
      variable +
      "uniform sampler2D field;uniform float lightLevel;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 vec2 grid=panelUv*vec2(32.,9.);
 vec2 d=abs(fract(grid)-.5);
 vec2 aa=clamp(fwidth(grid)*.52,.005,.21);
 vec2 bar=smoothstep(.452-aa,.478+aa,d);
 vec2 q=panelUv-.5;
 float grain=texture2D(field,vec2(panelUv.x*2.,panelUv.y)+seed).g;
 float lamp=.5+.5*cos(12.56*panelUv.x+seed*9.);
 float glow=clamp(1.-q.y*q.y*2.9+lamp*.21-abs(q.x)*.53,0.,1.);
 vec3 paper=mix(vec3(.22,.095,.045),vec3(1.13,.69,.27),glow);
 paper=mix(paper,vec3(.74,.68,.47)*(.42+.56*glow),lightLevel);
 float eave=1.-.65*smoothstep(.53,1.,panelUv.y)-.34*(1.-smoothstep(.01,.22,panelUv.y));
 float border=smoothstep(.31,.5,abs(fract(panelUv.x*4.)-.5));
 float diamond=abs(fract(grid.x*.5)-.5)+abs(fract(grid.y*.5)-.5);
 float carving=(1.-smoothstep(.023,.081,abs(diamond-.43)))*step(.77,panelUv.y)*(1.-smoothstep(.19,.58,aa.x));
 diffuseColor.rgb=paper*(.79+.31*grain)*(.65+.35*seed)*(1.-.75*max(bar.x,bar.y))*eave*(1.-.26*border)*(1.-.67*carving);
 `,
      );
  };
  const lantern = new T.MeshLambertMaterial({ emissive: 0x60240b });
  lantern.onBeforeCompile = (s) => {
    s.uniforms.lightLevel = light;
    s.vertexShader =
      "varying vec2 silk;\n" +
      s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nsilk=uv;");
    s.fragmentShader =
      "uniform float lightLevel;varying vec2 silk;\n" +
      s.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `
 float stripe=.5+.5*sin(81.68*silk.y);
 float curve=.28+.72*sin(3.14159*silk.y);
 float meridian=.5+.5*cos(6.28318*silk.x*12.);
 float seal=abs(length(vec2(fract(silk.x*4.)-.5,(silk.y-.5)*1.87))-.274);
 float edge=1.-smoothstep(.008,.021,seal);
 float silkRib=(1.-.29*pow(stripe,6.))*(1.-.115*pow(meridian,11.))*(1.-.29*edge);
 silkRib*=.62+.38*smoothstep(.045,.31,min(silk.y,1.-silk.y));
 diffuseColor.rgb*=silkRib;
 totalEmissiveRadiance=mix(mix(vec3(1.,.2,.016),vec3(1.35,.66,.18),smoothstep(.35,1.,diffuseColor.g)),vec3(.12,.026,.006),lightLevel)*curve*silkRib;
 `,
      );
  };
  const timber = surfaceShader(
    new T.MeshLambertMaterial(),
    field,
    `
 vec2 q=vec2(worldP.x,worldP.z);
 vec3 streak=texture2D(field,q*vec2(.18,1.23)).rgb;
 vec2 joint=abs(fract(q*vec2(2.,.4))-.5);
 float cut=1.-smoothstep(.475,.5,joint.x);
 float line=1.-smoothstep(.476,.5,joint.y);
 vec2 stud=vec2(abs(joint.x-.31)*.5,abs(joint.y-.427)*2.5);
 float pin=1.-smoothstep(.013,.025,length(stud));
 diffuseColor.rgb*=.69+.43*streak.r+.28*streak.g+.13*streak.b;
 diffuseColor.rgb*=.43+.57*min(cut,line);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.097,.053,.026),pin);
 `,
  );
  // Sidewalks use smaller clinker blocks with their own curb at each threshold.
  const threshold = surfaceShader(
    new T.MeshLambertMaterial(),
    field,
    `
 vec2 p=worldP.xz*vec2(2.47,4.12);
 p.x+=.5*mod(floor(p.y),2.);
 vec2 d=abs(fract(p)-.5);
 float line=1.-smoothstep(.441,.49,max(d.x,d.y));
 vec3 grout=texture2D(field,worldP.xz*.24).rgb;
 float warm=texture2D(field,(floor(p)+.5)/60.).g;
 diffuseColor.rgb*=mix(.49,.85+.21*warm+.22*(grout.g-.5),line);
 `,
  );
  return { silk, facade, tile, screen, lantern, timber, threshold };
}
