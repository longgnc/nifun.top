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
    const v =
      "varying vec2 stone;varying vec3 roadEye;varying vec2 arcade;varying vec2 lane;varying float isSide;\n";
    s.vertexShader =
      v +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 vec3 world=(instanceMatrix*vec4(position,1.)).xyz;
 stone=uv; stone.x=fract(uv.x+.381*fract(dot(instanceMatrix[3].xz,vec2(.31,.29))));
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
 float edge=crossRoad-1.764;
 float value=stone.x;
 float tone=stoneHash(vec2(stone.x,1.));
 float rim=step(-.5,stone.y);
 vec3 tiny=texture2D(field,p*1.79+veins.rg*.027).rgb;
 float fissure=(1.-smoothstep(.005,.036,abs(veins.r+.17*mineral.g-.46)))*smoothstep(.42,.69,mineral.r);
 float grain=dot(mineral-.5,vec3(.32,.33,.17))+dot(veins-.5,vec3(.18,.16,.12))+dot(tiny-.5,vec3(.106,.135,.11));
 vec3 slate=mix(vec3(.138,.158,.169),vec3(.366,.349,.302),value);
 slate*=mix(vec3(.84,.94,1.06),vec3(1.13,1.,.9),tone);
 if(stone.y>.5)slate*=stone.y<1.5?vec3(1.24,1.13,.929):vec3(.52,.67,.68);
 float moss=smoothstep(.18,.64,edge+.2*veins.g)*smoothstep(.46,.76,mineral.r+.22*veins.g);
 slate=mix(slate,vec3(.091,.151,.061),moss);
 float pore=smoothstep(.76,.94,tiny.g*.6+tiny.b*.5);
 float chip=smoothstep(.53,.78,veins.g+.16*tiny.g)*smoothstep(.4,.76,mineral.g);
 slate*=.98+grain-.26*fissure-.19*pore+.24*chip;
 float traffic=1.-smoothstep(.51,1.67,crossRoad);
 float burnish=smoothstep(.32,.81,.42*mineral.r+.59*veins.r+.13*tiny.g)*traffic;
 slate=mix(slate,slate*vec3(.71,.801,.87),burnish);
 vec3 joint=vec3(.041,.053,.039)*(.59+mineral.r);
 diffuseColor.rgb=mix(joint,slate,rim)*(1.-.29*isSide);
 float sheen=pow(clamp(1.-abs(normalize(vViewPosition).z),0.,1.),2.);
 float softLight=.074+.067*(1.-daylight);
 `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
 outgoingLight+=diffuseColor.rgb*softLight*(.3+veins.r+sheen);
 float skim=1.-max(0.,dot(normalize(vViewPosition),normal));
 outgoingLight+=vec3(.147,.188,.247)*rim*(.24+.82*burnish)*pow(clamp(skim,0.,1.),3.)*(.16+.84*daylight);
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
 vec3 stain=texture2D(field,side*vec2(.12,.046)).rgb;
 float baked=1.-.55*smoothstep(.157,.5,localP.y)-.29*(1.-smoothstep(-.5,-.307,localP.y));
 float base=1.-smoothstep(-.385,-.333,localP.y+.01*paper.g);
 vec2 courses=side*vec2(2.34,4.9);courses.x+=.5*mod(floor(courses.y),2.);
 vec2 tileDist=abs(fract(courses)-.5);
 float joint=smoothstep(.419,.495,max(tileDist.x,tileDist.y));
 vec3 stone=mix(vec3(.101,.118,.14),vec3(.219,.227,.219),stain.g+.15*paper.r)*(1.-.49*joint);
 float peel=smoothstep(.51,.74,.38*paper.g+.64*stain.r+.24*stain.g);
 diffuseColor.rgb=mix(diffuseColor.rgb*(1.-peel*.22),stone,base)*baked*(.62+.35*paper.r+.2*paper.g+.18*paper.b);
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
 vec3 firing=texture2D(field,st*vec2(3.4,1.13)).rgb;
 float lichen=smoothstep(.68,.89,firing.r+.19*firing.g+.12*patina)*(1.-smoothstep(.02,.49,st.y));
 diffuseColor.rgb*=.68+.54*firing.r+.14*firing.g;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.095,.161,.074),lichen*.68);
 diffuseColor.rgb+=vec3(.096,.119,.144)*glint*(1.-alias.x)*smoothstep(.12,.52,firing.g);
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
 vec2 q=worldP.xz;
 float index=floor(q.x*4.+.5);
 float k=fract(index*.61937);
 vec2 g=vec2((fract(2.*localP.x)-.5)*.26,localP.z*5.1);
 vec2 fiberUV=vec2(g.x*1.95,g.y*.074)+k;
 vec3 grain=texture2D(field,fiberUV).rgb;
 float swirl=length(vec2(g.x+.12*(k-.5),g.y*.45+1.35*(k-.5)));
 float wave=sin(414.*g.x+11.*grain.r+2.6*grain.g+8.*sin(35.*swirl)*exp(-swirl*16.));
 float annual=pow(.5+.5*wave,3.);
 float knot=exp(-swirl*22.);
 float wear=smoothstep(.49,.75,grain.r*.57+grain.g*.52);
 float pin=length(vec2(abs(g.x)-.073,abs(g.y)-2.17));
 float brass=1.-smoothstep(.015,.022,pin);
 float soot=1.-smoothstep(.018,.049,pin);
 vec3 c=diffuseColor.rgb*mix(vec3(.71,.63,.58),vec3(1.12,1.21,1.19),k);
 c*=.82+.52*grain.r+.24*grain.g-.23*annual-.45*knot-.39*soot;
 c=mix(c,vec3(.39,.196,.092),wear*.39);
 c*=1.-.25*smoothstep(.29,.496,abs(localP.z));
 diffuseColor.rgb=mix(c,vec3(.292,.167,.061)*(.61+grain.g),brass);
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
  const wood = surfaceShader(
    new T.MeshStandardMaterial({ roughness: 0.57, metalness: 0.028 }),
    field,
    `
   float grainSeed=fract(dot(beam.xyz,vec3(.193,.36,.283)));
   vec2 q=bendUV.xy;
   vec3 coarse=texture2D(field,vec2(q.x*.069,q.y*.46)+grainSeed).rgb;
   float twist=.036*(coarse.r-.5)+.009*(coarse.g-.5);
   float curl=q.y+twist;
   vec3 pores=texture2D(field,vec2(q.x*.186,curl*2.35)+grainSeed).rgb;
   float woodcut=sin(curl*352.+coarse.r*2.1+pores.r*3.1);
   float thread=pow(.5+.5*woodcut,5.)*(1.-smoothstep(.002,.024,fwidth(q.y)));
   float split=smoothstep(.68,.9,.51*coarse.g+.62*pores.g)*smoothstep(.48,.71,coarse.r);
   float fade=1.-smoothstep(.42,.5,bendUV.z);
   float wear=(1.-fade)*smoothstep(.22,.57,pores.r+.31*pores.g);
   diffuseColor.rgb*=.51+.57*coarse.r+.31*pores.r+.18*pores.g-.29*thread-.42*split;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.37,.188,.083),wear*.32);
  `,
    "varying vec3 beam;varying vec3 bendUV;\n",
    `
   beam=instanceMatrix[3].xyz;
   vec3 span=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
   vec3 s=position*span;
   bendUV=span.y>=max(span.x,span.z)?vec3(s.y,s.x+s.z,abs(position.y)):
       span.x>span.z?vec3(s.x,s.y+s.z,abs(position.x)):vec3(s.z,s.x+s.y,abs(position.z));
  `,
    "varying vec3 beam;varying vec3 bendUV;\n",
  );
  return { wood, silk, facade, tile, screen, lantern, timber, threshold };
}
