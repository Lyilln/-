/* 會傾斜的杯子。用同一張杯子照片，照杯子真正的立體形狀（上寬下窄的圓筒）重新投影：
   ・杯子往嘴邊傾，杯口會張開、杯身變短，反光還是照片裡的反光
   ・液面永遠跟地面平行，位置由「剩多少體積」算出來，所以傾斜時會流向杯口
   尺寸都是照片的像素，量自原圖。 */
const D = Math.PI / 180;
export const CUP = { w: 418, h: 777, cx: 209, rimY: 92, e0: 27.5, H: 625, base: -65, out: [174.4, .0521], in: [150, .067], fullH: 537, top: 190 };
const ri = h => CUP.in[0] + CUP.in[1] * h;

/* 杯內取一堆均勻的點，照「離地高度」排序：第 vol 比例的那個點，就是液面高度。任何角度都守恆 */
let pts; const lv = new Map();
function points() { if (pts) return pts; pts = []; const n = 110, m = 16; for (let i = 0; i < n; i++) for (let a = -m; a < m; a++) { const h = CUP.H * (i + (a + m) * .618 % 1) / n, r = ri(h), f = (a + .5) / m * r, wd = Math.sqrt(Math.max(0, r * r - f * f)) * r / m * 1e-4; pts.push([h, f, wd]); } const full = pts.reduce((s, p) => s + (p[0] <= CUP.fullH ? p[2] : 0), 0), all = pts.reduce((s, p) => s + p[2], 0); pts.cap = full / all; pts.all = all; return pts; }
export function level(tilt, vol) { if (vol <= 0) return -1e5; const a = Math.floor(tilt), k = tilt - a; return at(a, vol) * (1 - k) + (k ? at(a + 1, vol) * k : 0); }
function at(q, vol) {
  const P = points();
  if (!lv.has(q)) { const c = Math.cos(q * D), s = Math.sin(q * D), L = P.map(p => [p[0] * c - p[1] * s, p[2]]).sort((a, b) => a[0] - b[0]), t = new Float32Array(201); let k = 0, sum = 0; for (let i = 0; i <= 200; i++) { const want = i / 200 * P.cap * P.all; while (k < L.length - 1 && sum + L[k][1] < want) sum += L[k++][1]; const a = L[Math.max(0, k - 1)][0]; t[i] = a + (L[k][0] - a) * Math.min(1, Math.max(0, (want - sum) / L[k][1])); } lv.set(q, t); }
  const t = lv.get(q), x = Math.min(1, vol) * 200, i = Math.min(199, x | 0); return t[i] + (t[i + 1] - t[i]) * (x - i);
}
const lip = a => CUP.H * Math.cos(a * D) - ri(CUP.H) * Math.sin(a * D);
/* 傾到幾度，牛奶才會剛好流到杯口：越少要傾越多 */
export function pourAngle(vol) { for (let a = 4; a < 82; a++) if (level(a, vol) >= lip(a)) return a; return 82; }
/* 表格分批先算好，第一次拿杯子才不會卡 */
export function warm(a = -12) { const t = performance.now(); while (a <= 92 && performance.now() - t < 6) at(a++, .5); if (a <= 92) setTimeout(() => warm(a), 16); }
/* 喝到後面頭會跟著往後仰，視線變平 */
export const eyeFor = tilt => Math.max(5, CUP.e0 - .27 * tilt);

const VS = `#version 300 es
in vec2 p; void main(){ gl_Position=vec4(p,0,1); }`;
const FS = `#version 300 es
precision highp float; out vec4 o;
uniform vec2 px; uniform float S,E,th,lev,milk; uniform vec3 tint; uniform sampler2D em,fu,ha;
const float cx=${CUP.cx}.,rimY=${CUP.rimY}.,H=${CUP.H}.,top=${CUP.top}.; const vec2 sz=vec2(${CUP.w}.,${CUP.h}.); const float E0=${CUP.e0 * D},FH=${CUP.fullH}.;
float ro(float h){ return ${CUP.out[0]}+${CUP.out[1]}*h; } float rn(float h){ return ${CUP.in[0]}.+${CUP.in[1]}*h; }
vec4 photo(sampler2D s, vec3 q){ float y=rimY+(H-q.y)*cos(E0)+q.z*sin(E0); vec2 uv=vec2(cx+q.x,y)/sz; if(uv.y<0.||uv.y>1.||uv.x<0.||uv.x>1.) return vec4(0); return texture(s,uv); }
/* 與圓錐相交：回傳兩個 t */
vec2 cone(float x,float y,float a,float b,float c,float s,float grow){ float A=c*c-b*b*s*s, rr=a+b*y*c+grow, B=-y*s*c-rr*b*s, C=x*x+y*y*s*s-rr*rr, d=B*B-A*C; if(d<0.||abs(A)<1e-5) return vec2(1e6,-1e6); d=sqrt(d); vec2 r=vec2(-B+d,-B-d)/A; return r.x>r.y?r:r.yx; }
/* 杯內側：照片裡看得到的只有上半截，更深的地方沿用同一直條的反光，靠近杯底才用杯底的折射 */
vec4 inside(vec3 q){ float line=rimY+sqrt(max(0.,43000.-q.x*q.x))*sin(E0)-17., y=rimY+(H-q.y)*cos(E0)+q.z*sin(E0); vec2 uv=vec2(cx+q.x,min(y,line))/sz; vec4 a=texture(em,uv), b=photo(em,q); return mix(b,a,smoothstep(10.,95.,q.y)*step(.5,a.a)); }
float clear(vec3 c){ float l=dot(c,vec3(.3,.59,.11)); return clamp(.3+smoothstep(.83,.95,l)*.6+smoothstep(.74,.5,l)*.6,0.,1.); }
vec4 at(vec2 f){
  float c=cos(E),s=sin(E),x=f.x-cx,y=H*c+(rimY-f.y);   /* 杯口中心固定在同一個位置 */
  float tH=(H-y*c)/s, zt=-y*s+tH*c; vec3 Q=vec3(x,H,zt); float rq=length(Q.xz), RO=ro(H); bool open=rq<RO-6.;
  #define AT(t) vec3(x,y*c+(t)*s,-y*s+(t)*c)
  vec2 r=cone(x,y,${CUP.out[0]},${CUP.out[1]},c,s,0.), n=cone(x,y,${CUP.in[0]}.,${CUP.in[1]},c,s,0.);
  vec4 g=vec4(0); float t0=tH; vec3 P;
  if(open){ float tf=-y*c/s; P=AT(max(r.y,tf)); g=inside(P); }
  else if(r.x<1e5){ P=AT(r.x); if(P.y<=H+2.) g=photo(em,P); t0=r.x; }
  bool wet=false;
  if(milk>.5){
    float up=E-th, ts=(lev-y*cos(up))/max(.03,sin(up)); vec3 M=AT(ts), W=AT(n.x); float wu=W.y*cos(th)-W.z*sin(th);
    if(!open&&n.x<1e5&&W.y>=0.&&W.y<=H&&wu<lev){ vec4 m=photo(fu,vec3(x,min(W.y,H*.64),W.z)); float e=smoothstep(0.,7.,rn(W.y)-abs(x)); g=vec4(mix(g.rgb,m.rgb,e*step(.5,m.a)),max(g.a,e)); wet=e>.5; }
    else if(ts<t0+1.&&M.y>=0.&&M.y<=H+4.&&length(M.xz)<rn(M.y)){
      vec2 d=vec2(M.x,clamp(M.z*cos(th)/rn(M.y),-.8,.8)); d.x/=rn(M.y); wet=true; vec3 m=texture(ha,vec2(cx+d.x*160.,367.+d.y*70.)/sz).rgb; float in_=rn(M.y)-length(M.xz);
      m*=mix(.94,1.,smoothstep(0.,46.,min(in_,M.y*2.))); float veil=open?0.:.12; g=vec4(mix(m,g.rgb,max(veil,.5*(1.-smoothstep(0.,7.,in_)))),1.);
    }
  }
  /* 玻璃是透明的：灰底透出後面的桌子，只留反光和深色的折射線 */
  if(!wet) g.a*=clear(g.rgb);
  /* 杯緣：整圈都用照片裡的杯緣，蓋在最上面 */
  vec4 e=photo(em,Q); float k=smoothstep(RO-17.,RO-11.,rq)*(1.-smoothstep(RO+4.,RO+7.,rq)); float ea=wet?1.:e.a*max(.55,clear(e.rgb)); g=vec4(mix(g.rgb,e.rgb,k*e.a),mix(g.a,max(ea,g.a),k*e.a));
  return g;
}
void main(){ vec4 a=vec4(0); for(int i=0;i<4;i++){ vec2 j=vec2(i%2==0?.25:.75,i<2?.25:.75); vec2 f=(vec2(gl_FragCoord.x,px.y-gl_FragCoord.y)+j-.5)/S; f.y-=top; vec4 c=at(f); a+=vec4(c.rgb*c.a,c.a); } a*=.25; o=vec4(a.rgb*tint,a.a); }`;

let G = null;
function setup(full, empty, half) {
  const c = document.createElement('canvas'); c.width = 523; c.height = 1209; const g = c.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: false }); if (!g) throw new Error('這支手機不支援立體杯子');
  const sh = (t, s) => { const q = g.createShader(t); g.shaderSource(q, s); g.compileShader(q); if (!g.getShaderParameter(q, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(q)); return q; }, p = g.createProgram();
  g.attachShader(p, sh(g.VERTEX_SHADER, VS)); g.attachShader(p, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p)); g.useProgram(p);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); const l = g.getAttribLocation(p, 'p'); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, 2, g.FLOAT, false, 0, 0);
  [empty, full, half].forEach((im, i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); });
  const u = n => g.getUniformLocation(p, n); g.uniform1i(u('em'), 0); g.uniform1i(u('fu'), 1); g.uniform1i(u('ha'), 2); c.addEventListener('webglcontextlost', () => { G = null; });
  return { c, g, u: Object.fromEntries(['px', 'S', 'E', 'th', 'lev', 'milk', 'tint'].map(n => [n, u(n)])) };
}
/* 畫到目標畫布。slosh：晃動時液面多傾的角度 */
export function drawCup(ctx, { full, half, empty }, { vol, tilt, slosh = 0, tint }) {
  if (!G || G.full !== full || G.g.isContextLost()) { G = setup(full, empty, half); G.full = full; }
  const { c, g, u } = G, e = eyeFor(tilt), th = tilt + slosh; g.viewport(0, 0, c.width, c.height); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
  g.uniform2f(u.px, c.width, c.height); g.uniform1f(u.S, 1.25); g.uniform1f(u.E, (tilt + e) * D); g.uniform1f(u.th, th * D); g.uniform1f(u.lev, Math.min(level(th, vol), lip(th) - 3)); g.uniform1f(u.milk, vol > 0 ? 1 : 0); g.uniform3fv(u.tint, tint);
  g.drawArrays(g.TRIANGLES, 0, 3); ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height); ctx.drawImage(c, 0, 0);
}
