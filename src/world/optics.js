import * as T from "three";

// Keep the scene at the requested resolution. Estimate short-range contact
// occlusion at half size, and gather highlights into a small soft-focus buffer.
export function optics(renderer) {
  const half = renderer.extensions.has("EXT_color_buffer_float");
  const full = new T.WebGLRenderTarget(48, 32, {
    type: half ? T.HalfFloatType : T.UnsignedByteType,
    colorSpace: half ? T.LinearSRGBColorSpace : T.SRGBColorSpace,
    depthTexture: new T.DepthTexture(48, 32, T.UnsignedIntType),
  });
  const target = () => new T.WebGLRenderTarget(8, 8, { depthBuffer: false });
  const ao = target(),
    bloom = target(),
    haze = target();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new T.PlaneGeometry(2, 2);
  const uniforms = {
    pixels: { value: new T.Vector2() },
    clip: { value: new T.Vector2() },
    day: { value: 1 },
    image: { value: full.texture },
    depth: { value: full.depthTexture },
    occ: { value: ao.texture },
    glow: { value: bloom.texture },
    blur: { value: haze.texture },
  };
  const stage = (fragment) =>
    new T.Mesh(
      quad,
      new T.ShaderMaterial({
        uniforms,
        depthTest: false,
        depthWrite: false,
        vertexShader: "varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}",
        fragmentShader:
          `
      uniform sampler2D image,depth,occ,glow,blur;
      uniform vec2 pixels,clip;
      uniform float day;
      varying vec2 st;
      float z(vec2 p){return clip.x/(1.-texture2D(depth,p).r*clip.y);}
      ` + fragment,
      }),
    );
  // Opposed samples cancel a continuous slope. Reject depth discontinuities
  // larger than a local object, including the sky at the horizon.
  const contact = stage(`
    void main(){
      float h=z(st),sum=0.;
      float radius=clamp(.145/h,.0015,.016);
      vec2 stepUV=vec2(pixels.x/pixels.y,1.)*radius;
      vec2 axis=vec2(.992,.126);
      float span=clamp(h*.059,.23,2.8);
      for(int i=0;i<6;i++){
        vec2 offset=axis*stepUV*(.15+.164*float(i));
        vec2 delta=h-vec2(z(st+offset),z(st-offset));
        vec2 w=1.-smoothstep(vec2(span*.34),vec2(span),abs(delta));
        vec2 angle=clamp(delta/(span*(.045+.035*float(i))),-1.,1.);
        sum+=max(0.,dot(w,angle)-.105);
        axis=mat2(-.737,.676,-.676,-.737)*axis;
      }
      float dark=min(.63,sum*.119)*(1.-smoothstep(45.,151.,h));
      gl_FragColor=vec4(dark,0.,0.,1.);
    }`);
  const highlight = stage(`
    void main(){
      vec3 c=vec3(0.);
      vec2 d=pixels*2.34;
      for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
        vec3 col=texture2D(image,st+d*vec2(float(i),float(j))).rgb;
        float l=luminance(col);
        c+=min(col,vec3(2.))*smoothstep(.25+.22*day,1.04,l);
      }
      gl_FragColor=vec4(c/9.,1.);
    }`);
  const soft = stage(`
    void main(){
      vec3 c=vec3(0.);
      vec2 d=pixels*11.;
      for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){
        vec2 v=vec2(float(i),float(j));
        c+=texture2D(glow,st+d*v).rgb*exp(-.51*dot(v,v));
      }
      gl_FragColor=vec4(c*.166,1.);
    }`);
  const finish = stage(`
    void main(){
      vec3 c=texture2D(image,st).rgb;
      vec2 d=1.54*pixels;
      float shade=texture2D(occ,st).r*.4+.15*(texture2D(occ,st+d).r+texture2D(occ,st-d).r+texture2D(occ,st+vec2(-d.x,d.y)).r+texture2D(occ,st+vec2(d.x,-d.y)).r);
      c*=1.-shade*vec3(.94,.84,.75);
      vec3 light=texture2D(blur,st).rgb;
      c+=light*mix(.34,.205,day);
      float l=luminance(c);
      // Lift blue in shadow, retain warm mids and roll off specular highlights.
      c=mix(vec3(l),c,1.065);
      c=max(c,vec3(0.))*mix(vec3(.93,1.,1.074),vec3(1.14,1.045,.93),smoothstep(.02,.42,l)*day);
      c*=1.105;
      c+=vec3(.003,.005,.009);
      vec3 k=max(c-.63,vec3(0.));
      c=min(c,vec3(.63))+k/(1.+k*2.28);
      vec2 v=st-.5;
      c*=1.-.164*dot(v,v);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      gl_FragColor.rgb+=(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5)/255.;
    }`);
  function pass(object, out) {
    renderer.setRenderTarget(out);
    renderer.render(object, camera);
  }
  return {
    draw(scene, eye, w, h, day) {
      if (full.width !== w || full.height !== h) {
        full.setSize(w, h);
        ao.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
        bloom.setSize(Math.ceil(w / 6), Math.ceil(h / 6));
        haze.setSize(bloom.width, bloom.height);
      }
      uniforms.pixels.value.set(1 / w, 1 / h);
      uniforms.clip.value.set(eye.near, 1 - eye.near / eye.far);
      uniforms.day.value = Number(day);
      renderer.setRenderTarget(full);
      renderer.render(scene, eye);
      pass(contact, ao);
      pass(highlight, bloom);
      pass(soft, haze);
      pass(finish, null);
    },
    dispose() {
      for (const target of [full, ao, bloom, haze]) target.dispose();
      for (const mesh of [contact, highlight, soft, finish]) mesh.material.dispose();
      quad.dispose();
    },
  };
}
