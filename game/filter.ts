import { Filter, GlProgram, GpuProgram, Texture, UniformGroup } from "pixi.js";
import { grade, rgb, C, bayer, type Time, type Season } from "./palette";
import { canvas } from "./art";

const vertex = `
in vec2 aPosition;
out vec2 uv;
uniform vec4 uInputSize;
uniform vec4 uOutputFrame;
uniform vec4 uOutputTexture;
void main(){
 vec2 p=aPosition*uOutputFrame.zw+uOutputFrame.xy;
 gl_Position=vec4(p.x*2./uOutputTexture.x-1.,p.y*2.*uOutputTexture.z/uOutputTexture.y-uOutputTexture.z,0.,1.);
 uv=aPosition*uOutputFrame.zw*uInputSize.zw;
}`;
const fragment = `
in vec2 uv;
uniform sampler2D uTexture;
uniform sampler2D uLookup;
uniform vec4 uInputSize;
uniform vec4 phase;
out vec4 finalColor;
void main(){
 vec4 src=texture(uTexture,uv);
 vec2 p=floor(uv*uInputSize.xy)+phase.xy;
 float row=mod(p.x,4.)+mod(p.y,4.)*4.;
 float wave=step(.88,sin(p.x*.16+p.y*2.+phase.z)*sin(p.y*.28+phase.z*.6));
 float address=floor(src.r*255.+.5);
 finalColor=texture(uLookup,vec2((address+.5)/256.,(row+16.*wave+.5)/32.));
}`;
const source = `
struct Globals {size:vec4f,pixel:vec4f,bounds:vec4f,frame:vec4f,globalFrame:vec4f,outputSize:vec4f};
struct Phase {phase:vec4f};
@group(0) @binding(0) var<uniform> gfu:Globals;
@group(0) @binding(1) var uTexture:texture_2d<f32>;
@group(0) @binding(2) var uSampler:sampler;
@group(1) @binding(0) var<uniform> cycle:Phase;
@group(1) @binding(1) var uLookup:texture_2d<f32>;
struct VertexOut {@builtin(position) pos:vec4f,@location(0) uv:vec2f};
@vertex fn vs(@location(0) aPosition:vec2f)->VertexOut {
 let p=aPosition*gfu.frame.zw+gfu.frame.xy;
 return VertexOut(vec4f(p.x*2./gfu.outputSize.x-1.,p.y*2.*gfu.outputSize.z/gfu.outputSize.y-gfu.outputSize.z,0.,1.),aPosition*gfu.frame.zw*gfu.size.zw);
}
@fragment fn fs(@location(0) uv:vec2f)->@location(0) vec4f{
 let src=textureSample(uTexture,uSampler,uv);
 let p=floor(uv*gfu.size.xy)+cycle.phase.xy;
 let row=(i32(p.x)&3)+(i32(p.y)&3)*4;
 let wave=step(.88,sin(p.x*.16+p.y*2.+cycle.phase.z)*sin(p.y*.28+cycle.phase.z*.6));
 return textureLoad(uLookup,vec2i(i32(round(src.r*255.)),row+16*i32(wave)),0);
}`;
export function makeFilter() {
  const lut = canvas(256, 32),
    ctx = lut.getContext("2d")!;
  const tex = Texture.from(lut);
  const phase = new Float32Array(4);
  const cycle = new UniformGroup({
    phase: { type: "vec4<f32>", value: phase },
  });
  const filter = new Filter({
    glProgram: GlProgram.from({ vertex, fragment }),
    gpuProgram: GpuProgram.from({
      vertex: { source, entryPoint: "vs" },
      fragment: { source, entryPoint: "fs" },
    }),
    resources: { cycle, uLookup: tex.source },
  });
  function change(t: Time, s: Season, snow: boolean) {
    const ramp = grade(t, s, snow);
    for (let x = 0; x < 256; x++) {
      const i = rgb.reduce(
        (best, v, j) =>
          Math.abs(v[0] - x) < Math.abs(rgb[best][0] - x) ? j : best,
        0,
      );
      for (let k = 0; k < 32; k++) {
        const sea = C.sea.indexOf(i);
        const id = k >= 16 && sea >= 0 && sea < 5 ? C.sea[sea + 1] : i;
        ctx.fillStyle = "rgb(" + ramp[id][bayer[k % 16]].join(",") + ")";
        ctx.fillRect(x, k, 1, 1);
      }
    }
    tex.source.update();
  }
  return {
    filter,
    phase,
    change,
    destroy() {
      filter.destroy();
      tex.destroy(true);
    },
  };
}
