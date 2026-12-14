// masakingame — 3Dアバター「いわっこ」（ポリゴン調の岩の豆型。WebGLで光を計算して描く。外部ライブラリなし）
// Avatar3D.mount(el, getAv, size, opts) → 止める関数を返す（WebGLが使えないときは null）
// Avatar3D.snap(av) → 小さい表示用の画像URL（まだなら null を返し、できたら 'av3ready' イベント）
(function () {
  'use strict';
  const R = Math.PI / 180;
  const COLS = {
    white: '#e9e4da', red: '#d8493f', orange: '#e98a3c', yellow: '#ecc94b', green: '#5aae5e', blue: '#4f83d6',
    purple: '#8a63c6', pink: '#eb93b3', brown: '#8b5d40', grey: '#9d98a8', black: '#3e3a45',
    cream: '#e8d6b0', mint: '#9fd8c2', shadow: '#2d3560', gold: '#f2c230', galaxy: '#5a3ab0'
  };
  const hx = h => { h = h.replace('#', ''); return [0, 2, 4].map(i => Math.pow(parseInt(h.substr(i, 2), 16) / 255, 2.2)) };
  const f4 = x => (Math.abs(x) < 1e-6 ? 0 : x).toFixed(4);
  const v3 = a => `vec3(${a.map(x => '(' + f4(x) + ')').join(',')})`;
  const norm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l) };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const add = (a, b, k = 1) => a.map((x, i) => x + b[i] * k);

  // 体（背の高い豆）の表面の点と、向き n・横 t・上 b
  const BC = .25, BRX = .82, BRY = 1.15, BRZ = .72, TAP = .18;
  const TOPX = .72, TOPZ = .64, BOTX = .86, BOTZ = .76;
  function surfRock(phi, y, out = 0) {
    const qy = y - BC, f = Math.max(0, 1 - (qy / BRY) ** 2), up = qy > 0, rx = (up ? TOPX : BOTX) * Math.sqrt(f), rz = (up ? TOPZ : BOTZ) * Math.sqrt(f);
    const p = [rx * Math.sin(phi * R), y, rz * Math.cos(phi * R)];
    const n = norm([p[0] / ((up ? TOPX : BOTX) ** 2), qy / (BRY * BRY), p[2] / ((up ? TOPZ : BOTZ) ** 2)]);
    const t = norm(cross([0, 1, 0], n)), b = cross(n, t);
    return { p: add(p, n, out), n, t, b };
  }
  // ぷにっこ（まるい体）の表面
  function surfRound(phi, y, out = 0) {
    const f = Math.max(0, 1 - (y / 1.1) ** 2), tp = 1 + .09 * y, rx = Math.sqrt(f) / tp, rz = .92 * Math.sqrt(f) / tp;
    const p = [rx * Math.sin(phi * R), y, rz * Math.cos(phi * R)];
    const n = norm([p[0], p[1] / 1.21, p[2] / .8464]);
    const t = norm(cross([0, 1, 0], n)), b = cross(n, t);
    return { p: add(p, n, out), n, t, b };
  }
  // 体の種類ごとの寸法（地面の高さ・カメラ・目の位置・ペットの位置）
  const TYPES = {
    rock: { HOFF: .45, HSC: .88, GY: -1.02, TA: .48, RO: .8, F: 1.98, eyeY: .66, eyePhi: 17, ES: 26, PX: 1.08, PZ: .42 },
    round: { HOFF: 0, HSC: 1, GY: -1.17, TA: .3, RO: .62, F: 1.95, eyeY: (33.75 - 31) / 22.5, eyePhi: 16, ES: 22.5, PX: 1.1, PZ: .72 }
  };
  let CUR = 'rock', TY = TYPES.rock;
  const surf = (...a) => CUR === 'round' ? surfRound(...a) : surfRock(...a);
  // 帽子は頭の上に合わせた座標（ぷにっこの寸法）で作り、ここで変換する
  let HOFF = .575, HSC = .75;
  const toHat = P => [P[0] / HSC, (P[1] - HOFF) / HSC, P[2] / HSC];
  function hsurf(phi, oldY, out = 0) { const s = surf(phi, HOFF + HSC * oldY, out * HSC); return { ...s, p: toHat(s.p) } }
  // ポリゴンの面：体は46面（少しだけ不揃いに欠けた岩）、小物は20面
  const fib = N => { const a = [], g = Math.PI * (3 - Math.sqrt(5)); for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + .5) / N, r = Math.sqrt(1 - y * y), t = g * i; a.push([r * Math.cos(t), y, r * Math.sin(t)]) } return a };
  let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 };
  const eggH = n => { const up = n[1] > 0; return Math.sqrt(((up ? TOPX : BOTX) * n[0]) ** 2 + (BRY * n[1]) ** 2 + ((up ? TOPZ : BOTZ) * n[2]) ** 2) };
  const BODYPOLY = fib(46).map(n => `d=max(d,dot(q,${v3(n)})-${f4(eggH(n) * (1 - .05 * rnd()))});`).join('');
  const PHI = (1 + Math.sqrt(5)) / 2, ip = 1 / PHI, D20 = [];
  for (const a of [-1, 1]) for (const b of [-1, 1]) { for (const c of [-1, 1]) D20.push([a, b, c]); D20.push([0, a * ip, b * PHI]); D20.push([a * ip, b * PHI, 0]); D20.push([a * PHI, 0, b * ip]) }
  const PE = D20.map(norm).map(n => `d=max(d,dot(q,${v3(n)})-length(r*${v3(n)}));`).join('');

  const HELP = () => `
precision highp float;
uniform vec2 uRes; uniform float uYaw, uBlink, uBob, uSq, uT, uWave;
uniform vec3 uBase, uLid, uInk, uFoc; uniform float uZoom; uniform sampler2D uTex;
float plen8(vec2 v){ v=abs(v); return max(max(v.x,v.y),(v.x+v.y)*.70711); }
float plen6(vec2 v){ v=abs(v); return max(v.x*.86603+v.y*.5, v.y); }
float sdEll(vec3 p, vec3 r){ float k0=length(p/r); float k1=length(p/(r*r)); return k0*(k0-1.0)/max(k1,1e-4); }
float smin(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
float sdTor(vec3 p, vec2 t){ vec2 q=vec2(length(p.xz)-t.x,p.y); return length(q)-t.y; }
float sdCap(vec3 p, vec3 a, vec3 b, float r){ vec3 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-r; }
float sdRC(vec3 p, vec3 a, vec3 b, float r1, float r2){ vec3 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-mix(r1,r2,h); }
float sdCyl(vec3 p, float r, float h, float rr){ vec2 d=abs(vec2(plen8(p.xz),p.y))-vec2(r-rr,h-rr); return min(max(d.x,d.y),0.)+length(max(d,0.))-rr; }
float sdBox(vec3 p, vec3 b, float rr){ vec3 q=abs(p)-b+rr; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-rr; }
float sdCone(vec3 p, float h, float r1, float r2){
  vec2 q=vec2(plen8(p.xz),p.y); vec2 k1=vec2(r2,h); vec2 k2=vec2(r2-r1,2.0*h);
  vec2 ca=vec2(q.x-min(q.x,(q.y<0.0)?r1:r2), abs(q.y)-h);
  vec2 cb=q-k1+k2*clamp(dot(k1-q,k2)/dot(k2,k2),0.0,1.0);
  float s=(cb.x<0.0&&ca.y<0.0)?-1.0:1.0; return s*sqrt(min(dot(ca,ca),dot(cb,cb))); }
float pe(vec3 q, vec3 r){ float d=-1e3; ${PE} return d; }
float sdTorP(vec3 p, vec2 t){ vec2 q=vec2(plen8(p.xz)-t.x,p.y); return plen6(q)-t.y; }
float sdConeS(vec3 p, float h, float r1, float r2){
  vec2 q=vec2(length(p.xz),p.y); vec2 k1=vec2(r2,h); vec2 k2=vec2(r2-r1,2.0*h);
  vec2 ca=vec2(q.x-min(q.x,(q.y<0.0)?r1:r2), abs(q.y)-h);
  vec2 cb=q-k1+k2*clamp(dot(k1-q,k2)/dot(k2,k2),0.0,1.0);
  float s=(cb.x<0.0&&ca.y<0.0)?-1.0:1.0; return s*sqrt(min(dot(ca,ca),dot(cb,cb))); }
float seg2(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h); }
float hash(vec3 p){ p=fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
${CUR === 'round' ? `float body0(vec3 p){ vec3 q=p; q.xz*=1.0+0.09*p.y; return sdEll(q, vec3(1.0,1.1,0.92))*0.92; }` : `float body0(vec3 p){ vec3 q=p-vec3(0.,${BC.toFixed(3)},0.); float d=-1e3; ${BODYPOLY} return d; }`}
float body(vec3 p){ return body0(p); }
float hb(vec3 q){ return body0(q*${f4(HSC)}+vec3(0.,${f4(HOFF)},0.))/${f4(HSC)}; }
vec3 frameQ(vec3 p, vec3 c, vec3 t, vec3 b, vec3 n){ vec3 d=p-c; return vec3(dot(d,t),dot(d,b),dot(d,n)); }
${CUR === 'round' ? `float limbs(vec3 p){ return min(sdEll(p-vec3(-.56,-1.0,.3),vec3(.3,.17,.36)), sdEll(p-vec3(.56,-1.0,.3),vec3(.3,.17,.36))); }
` : `float legP(vec3 p, float x){ vec3 q=p-vec3(x,-.9,.01); float r=mix(.17,.2,clamp((q.y+.18)/.36,0.,1.)); vec2 d=vec2(plen6(q.xz)-r, abs(q.y)-.18); return min(max(d.x,d.y),0.)+length(max(d,0.)); }
float limbs(vec3 p){ float l=1e3;
  float f=min(pe(p-vec3(-.3,-.88,.12),vec3(.26,.14,.33)), pe(p-vec3(.3,-.88,.12),vec3(.26,.14,.33)));
  return min(l,f); }
`}vec3 pp(vec3 p){ return (p-vec3(${f4(TY.PX)},${f4(TY.GY)}+.07*abs(sin(uT*3.0)),${f4(TY.PZ)}))/1.4; }
vec3 toLocal(vec3 p){ p.y-=uBob; float c=cos(uYaw), s=sin(uYaw); p.xz=mat2(c,s,-s,c)*p.xz; p.y=(p.y-(${f4(TY.GY)}))/uSq+(${f4(TY.GY)}); p.xz*=sqrt(uSq); return p; }
`;

  // 見た目から形と色のシェーダーを組み立てる（色そのものは uBase などで後から渡す）
  let TEX = {}, AURA = false;
  function build(a) {
    TEX = {}; AURA = false;
    CUR = a.body === 'round' ? 'round' : 'rock'; TY = TYPES[CUR]; HOFF = TY.HOFF; HSC = TY.HSC;
    // 死神はアバターの2倍の大きさで後ろに浮かぶので、カメラを引いて全身が入るようにする
    if (a.pet === 'reaper') TY = { ...TY, F: TY.F * .5, TA: TY.TA + 1.05, RO: TY.RO + 1.5 };
    const RND = CUR === 'round';
    const parts = [], fns = [];
    const mats = [];
    const mat = (c, k = 0, code = '', hat = false) => { mats.push({ c: c === null ? null : (typeof c === 'string' ? hx(c) : c), k, code, hat }); return mats.length - 1 };
    const part = (d, id) => parts.push({ d, id });
    const hpart = (d, id) => { fns.push(`float hp${fns.length}(vec3 p){ return ${d}; }`); parts.push({ d: `hp${fns.length - 1}((p-vec3(0.,${f4(HOFF)},0.))/${f4(HSC)})*${f4(HSC)}`, id }) };
    const gal = a.color === 'galaxy', metalB = a.color === 'gold';
    const ES = TY.ES;  // 目の大きさ（2Dアバターの単位 → 3D）
    const eyes = [surf(-TY.eyePhi, TY.eyeY), surf(TY.eyePhi, TY.eyeY)];
    const decals = [];
    const BODY = mat(null, metalB ? 2 : 0, `
      col=uBase;
      ${gal ? `vec3 q=lp*7.0; float st=0.0; vec3 cell=floor(q); float h=hash(cell);
      if(h>0.86){ vec3 f=fract(q)-0.5; st=smoothstep(0.16,0.0,length(f))*(0.6+0.4*sin(uT*3.0+h*40.0)); }
      col=mix(pow(vec3(.42,.23,.75),vec3(2.2)), pow(vec3(.08,.1,.3),vec3(2.2)), clamp(.5-lp.y*.45+.25*sin(lp.x*3.0+lp.z*2.0),0.,1.)) + vec3(st*1.4);` : ''}
      ${RND ? `col*=.95+.08*vn(lp*12.0);` : `{ float c0=cos(uYaw), s0=sin(uYaw); vec3 nl=n; nl.xz=mat2(c0,s0,-s0,c0)*n.xz; float fv=hash(floor(nl*5.0+.5)+3.0); col*=${metalB ? '.94+.12*fv' : '.88+.2*fv'}; }`}`);
    const WHITE = mat('#ffffff', 1, 'em=.22;'), PUP = mat('#0d0b14', 1);
    const eyeWhite = (e, rx, ry, px, py, pr, lidY) => {
      const r = [rx / ES, ry / ES, Math.min(rx, ry) / ES * .75];
      const c = add(e.p, e.n, -r[2] * .1);
      const id = lidY == null ? WHITE : mat('#ffffff', 1, `em=.22;
        vec3 q=frameQ(lp, ${v3(c)}, ${v3(e.t)}, ${v3(e.b)}, ${v3(e.n)})/${f4(r[1])};
        if(q.y>(${f4(lidY)})){ col=uLid; kd=1.0; }
        if(abs(q.y-(${f4(lidY)}))<0.09) { col=uInk; kd=0.0; }`);
      part(`sdEll(frameQ(p, ${v3(c)}, ${v3(e.t)}, ${v3(e.b)}, ${v3(e.n)}), ${v3(r)}*vec3(1.0,uBlink,1.0))`, id);
      const ux = px / rx, uy = -py / ry, dz = Math.sqrt(Math.max(0, 1 - ux * ux - uy * uy));
      const pc = add(add(add(c, e.t, px / ES), e.b, -py / ES), e.n, r[2] * dz * .93);
      part(`sdEll(frameQ(p, ${v3(pc)}, ${v3(e.t)}, ${v3(e.b)}, ${v3(e.n)}), vec3(${f4(pr / ES)}, ${f4(pr / ES)}*uBlink, ${f4(pr / ES * .45)}))`, PUP);
    };
    const decal2 = (e, side, expr) => decals.push(`{ vec3 q=frameQ(lp, ${v3(e.p)}, ${v3(e.t)}, ${v3(e.b)}, ${v3(e.n)})*${ES}.0; float sd=1e3; float s=${side.toFixed(1)}; ${expr} if(sd<1.15 && q.z>-4.0) { col=uInk; kd=0.15; } }`);
    eyes.forEach((e, i) => {
      const side = i ? 1 : -1;
      switch (RND && a.face === 'red' ? 'derp' : a.face) {  // ぷにっこは元の「ちぐはぐ」の目
        case 'derp': if (side < 0) eyeWhite(e, 5.4, 6.2, -1.9, -1.9, 2.4); else eyeWhite({ ...e, p: add(e.p, e.b, -1.4 / ES) }, 3.6, 4, 1.5, 1.2, 1.6); break;
        case 'deadpan': eyeWhite(e, 5, 4.6, 0, 1.6, 2.3, -0.02); break;
        case 'smug': eyeWhite(e, 4.8, 4.2, 2.5, 1.1, 2.1, 0.02);
          if (side > 0) decal2(e, side, `sd=seg2(q.xy, vec2(-4.5,7.0), vec2(0.5,8.6)); sd=min(sd,seg2(q.xy, vec2(0.5,8.6), vec2(5.0,8.0)));`); break;
        case 'wide': eyeWhite(e, 5.6, 6, 0, 0, 1.3); break;
        case 'red': { const rd = mat('#e0303a', 0, 'em=.35;'); part(`sdEll(frameQ(p, ${v3(add(e.p, e.n, -.01))}, ${v3(e.t)}, ${v3(e.b)}, ${v3(e.n)}), vec3(.072,.088*uBlink,.05))`, rd); break; }
        case 'dot': part(`sdEll(frameQ(p, ${v3(add(e.p, e.n, .0))}, ${v3(e.t)}, ${v3(e.b)}, ${v3(e.n)}), vec3(.075,.075*uBlink,.05))`, PUP); break;
        case 'cross': decal2(e, side, `sd=min(seg2(q.xy, vec2(-3.0*s,3.5), vec2(3.0*s,0.0)), seg2(q.xy, vec2(3.0*s,0.0), vec2(-3.0*s,-3.5)));`); break;
        case 'sleepy': decal2(e, side, `for(int k=0;k<6;k++){ float x0=-4.5+9.0*float(k)/6.0, x1=-4.5+9.0*float(k+1)/6.0; sd=min(sd, seg2(q.xy, vec2(x0,-1.8*(1.0-(x0/4.5)*(x0/4.5))), vec2(x1,-1.8*(1.0-(x1/4.5)*(x1/4.5))))); }`); break;
        default: {
          const r = [4.2 / ES, 5.4 / ES, 3.4 / ES], c = add(e.p, e.n, -r[2] * .1);
          const id = mat('#14101e', 1, `
            vec3 q=frameQ(lp, ${v3(c)}, ${v3(e.t)}, ${v3(e.b)}, ${v3(e.n)})/${v3(r)};
            col=mix(pow(vec3(.29,.27,.41),vec3(2.2)), pow(vec3(.02),vec3(2.2)), clamp(.6-q.y*.8,0.,1.));
            if(length((q.xy-vec2(-.32,.4))/vec2(1.0,.9))<.42) { col=vec3(1.0); kd=0.0; em=1.0; }
            if(length(q.xy-vec2(.35,-.45))<.2) { col=vec3(.9); kd=0.0; em=1.0; }`);
          part(`sdEll(frameQ(p, ${v3(c)}, ${v3(e.t)}, ${v3(e.b)}, ${v3(e.n)}), ${v3(r)}*vec3(1.0,uBlink,1.0))`, id);
        }
      }
    });

    // ---- 体（岩）＋手足 ----
    part(RND ? `smin(smin(body(p), limbs(p), .1), ${a.acc === 'cape' || (a.back && a.back !== 'none') ? '1e3' : 'length(p-vec3(0.,-.55,-.9))-.17'}, .06)` : `min(body(p), limbs(p))`, BODY);
    if (decals.length) mats[BODY].code += decals.join('\n');

    // ---- 帽子（頭の上の座標で作る） ----
    const RED = '#e8434b', WH = '#f4efe6';
    const hm = (c, k = 0, code = '') => mat(c, k, code, true);
    switch (a.hat) {
      case 'beanie': {
        const h = hm(RED, 0, `col*=0.82+0.18*step(0.5,fract(atan(lp.z,lp.x)*${(16 / (2 * Math.PI)).toFixed(4)}));`), w = hm(WH);
        hpart(`max(hb(p)-.1, .5-p.y)`, h); hpart(`max(max(hb(p)-.15, .4-p.y), p.y-.56)`, w); hpart(`pe(p-vec3(0.,1.28,0.),vec3(.18))`, w); break;
      }
      case 'party': {
        const h = hm('#5fc8c0', 0, `if(fract((lp.y-0.95)*3.2)<0.28) col=pow(vec3(1.,.81,.25),vec3(2.2));`), y = hm('#ffcf3f');
        hpart(`sdCone(p-vec3(0.,1.38,0.), .46, .44, .02)`, h); hpart(`pe(p-vec3(0.,1.88,0.),vec3(.13))`, y); break;
      }
      case 'band': {
        const w = hm(WH), r = hm('#e8343b'), fr = hsurf(0, .52, .08);
        hpart(`max(max(hb(p)-.08, .38-p.y), p.y-.64)`, w);
        hpart(`pe(frameQ(p, ${v3(fr.p)}, ${v3(fr.t)}, ${v3(fr.b)}, ${v3(fr.n)}), vec3(.13,.13,.04))`, r);
        const bk = hsurf(180, .5, .06);
        hpart(`min(sdBox(p-${v3(add(bk.p, [.18, -.12, -.04]))}, vec3(.16,.05,.03), .02), sdBox(p-${v3(add(bk.p, [-.14, -.2, -.04]))}, vec3(.14,.05,.03), .02))`, w); break;
      }
      case 'beret': {
        const h = hm('#3b4a9a');
        hpart(`pe(vec3(mat2(.985,.17,-.17,.985)*(p.xy-vec2(.12,1.02)), p.z), vec3(.8,.2,.74))`, h); hpart(`sdCap(p, vec3(.1,1.18,0.), vec3(.13,1.3,0.), .035)`, h); break;
      }
      case 'flower': {
        const pk = hm('#ff9ab8'), yc = hm('#ffcf3f'), e = hsurf(40, .9, .05);
        hpart(`pe(p-${v3(e.p)},vec3(.1))`, yc);
        const pet = [0, 72, 144, 216, 288].map(q => `pe(p-${v3(add(add(e.p, e.t, .2 * Math.cos(q * R)), e.b, .2 * Math.sin(q * R)))},vec3(.13))`);
        hpart(pet.reduce((x, y) => `min(${x},${y})`), pk); break;
      }
      case 'chef': {
        const w = hm(WH), w2 = hm('#e6dfd2');
        hpart(`sdCyl(p-vec3(0.,1.02,0.), .56, .16, .04)`, w2);
        hpart(`smin(smin(pe(p-vec3(0.,1.5,0.),vec3(.42)), min(pe(p-vec3(.32,1.38,0.),vec3(.3)), pe(p-vec3(-.32,1.38,0.),vec3(.3))), .12), min(pe(p-vec3(0.,1.38,.3),vec3(.3)), pe(p-vec3(0.,1.38,-.3),vec3(.3))), .12)`, w); break;
      }
      case 'witch': {
        const h = hm('#6a44b0'), gb = hm('#f2c230', 2);
        hpart(`sdCyl(p-vec3(0.,.9,0.), 1.05, .035, .03)`, h);
        hpart(`sdCone(vec3(p.x-.28*pow(clamp((p.y-.92)/1.2,0.,1.),2.0), p.y-1.5, p.z), .58, .56, .03)*.8`, h);
        hpart(`max(sdCone(p-vec3(0.,1.5,0.), .58, .56, .03)-.025, abs(p.y-1.03)-.07)`, gb); break;
      }
      case 'crown': {
        const g = hm('#f2c230', 2), rr = hm('#e8343b', 1), bl = hm('#3a8ad8', 1);
        const sp = [0, 72, 144, 216, 288].map(q => `sdCone(p-vec3(${f4(.5 * Math.sin(q * R))},1.25,${f4(.5 * Math.cos(q * R))}), .17, .11, .015)`).reduce((x, y) => `min(${x},${y})`);
        hpart(`min(max(abs(length(p.xz)-.5)-.06, abs(p.y-1.02)-.11), ${sp})`, g);
        hpart(`pe(p-vec3(0.,1.03,.57),vec3(.075))`, rr);
        hpart(`min(pe(p-vec3(.4,1.03,.4),vec3(.055)), pe(p-vec3(-.4,1.03,.4),vec3(.055)))`, bl); break;
      }
      case 'halo': { const g = hm('#ffe27a', 3); hpart(`sdTorP(p-vec3(0.,1.48+.03*sin(uT*2.0),0.), vec2(.46,.055))`, g); break; }
    }

    // ---- アクセ ----
    let capeCode = false;
    switch (a.acc) {
      case 'scarf': {
        const s = mat('#e8434b', 0, `col*=0.85+0.15*step(0.5,fract(lp.x*6.0+lp.y*2.0));`);
        if (RND) { part(`sdTorP(vec3(p.x, (p.y+.4)*1.3, p.z/.92), vec2(.94,.13))*.75`, s); part(`sdCap(p, vec3(.42,-.42,.78), vec3(.5,-.92,.72), .1)`, s) }
        else { part(`sdTorP(vec3(p.x, (p.y-.1)*1.3, p.z/.9), vec2(.85,.12))*.75`, s); part(`sdCap(p, vec3(.38,.06,.68), vec3(.46,-.38,.68), .09)`, s) } break;
      }
      case 'bow': {
        const b = mat('#3a6fd8', 1), e = surf(0, RND ? -.678 : -.1, .06);
        part(`min(pe(p-${v3(e.p)},vec3(.07)), min(pe(frameQ(p, ${v3(add(e.p, e.t, -.17))}, ${v3(e.t)}, ${v3(e.b)}, ${v3(e.n)}), vec3(.17,.11,.06)), pe(frameQ(p, ${v3(add(e.p, e.t, .17))}, ${v3(e.t)}, ${v3(e.b)}, ${v3(e.n)}), vec3(.17,.11,.06))))`, b); break;
      }
      case 'glasses': case 'monocle': case 'shades': {
        const mono = a.acc === 'monocle', fc = mat(mono ? '#f2c230' : a.acc === 'shades' ? '#16141e' : '#4a3a2a', mono ? 2 : 1);
        const list = mono ? [eyes[1]] : eyes;
        const rings = list.map(e => {
          const c = add(e.p, e.n, .1);
          if (a.acc === 'shades') return `sdBox(frameQ(p, ${v3(c)}, ${v3(e.t)}, ${v3(e.b)}, ${v3(e.n)}), vec3(.25,.17,.03), .07)`;
          return `sdTorP(frameQ(p, ${v3(c)}, ${v3(e.t)}, ${v3(e.n)}, ${v3(e.b)}), vec2(.23,${mono ? '.035' : '.03'}))`;
        });
        let d = rings.reduce((x, y) => `min(${x},${y})`);
        if (!mono) { const L = add(eyes[0].p, eyes[0].n, .1), Rr = add(eyes[1].p, eyes[1].n, .1); d = `min(${d}, sdCap(p, ${v3(add(L, eyes[0].t, .22))}, ${v3(add(Rr, eyes[1].t, -.22))}, .026))`; }
        else { const c = add(eyes[1].p, eyes[1].n, .1); d = `min(${d}, sdCap(p, ${v3(add(c, [.2, -.1, 0]))}, ${v3(add(c, [.26, -.62, -.1]))}, .011))`; }
        part(d, fc); break;
      }
      case 'mustache': {
        const m = mat('#4a3020');
        const a1 = surf(-10, RND ? -.05 : .42, .03), a2 = surf(10, RND ? -.05 : .42, .03);
        part(`min(pe(frameQ(p, ${v3(a1.p)}, ${v3(a1.t)}, ${v3(a1.b)}, ${v3(a1.n)}), vec3(.17,.065,.06)), pe(frameQ(p, ${v3(a2.p)}, ${v3(a2.t)}, ${v3(a2.b)}, ${v3(a2.n)}), vec3(.17,.065,.06)))`, m); break;
      }
      case 'cape': {
        const c = mat('#b8323e', 0, `if(dot(n,lp)<0.0) col=pow(vec3(.55,.12,.16),vec3(2.2));`);
        part(`capeD(p)`, c); capeCode = true; break;
      }
    }
    // ==== 彼女さんデザインの帽子・服・背中 ====
    const EL = RND ? 'sdEll' : 'pe', CN = RND ? 'sdConeS' : 'sdCone';
    const EH = (c, r) => `${EL}(p-vec3(${c}),vec3(${r}))`;
    const NAVY = '#26305e', DARK = '#1b1820';
    switch (a.hat) {
      case 'cap_f': case 'cap_b': { // キャップ（前つば／後ろつば）
        const c = hm('#d8433b'), d = hm('#b2332d'), s = a.hat === 'cap_f' ? 1 : -1;
        hpart(`max(hb(p)-.09, .6-p.y)`, c); hpart(EH('0.,1.21,0.', '.07,.045,.07'), d);
        hpart(`max(${EH(`0.,.66,${s * .7}`, '.44,.04,.4')}, ${s > 0 ? '.42-p.z' : 'p.z+.42'})`, d); break; }
      case 'knit_p': case 'knit': { // ニット帽（ぽんぽん有・無）
        const h = hm('#3f6fb8', 0, `col*=0.82+0.18*step(0.5,fract(atan(lp.z,lp.x)*2.546));`), w = hm('#efe9df');
        hpart(`max(hb(p)-.1, .5-p.y)`, h); hpart(`max(max(hb(p)-.15, .38-p.y), p.y-.56)`, w);
        if (a.hat === 'knit_p') hpart(`${EL}(p-vec3(0.,1.28,0.),vec3(.18))`, w); break; }
      case 'visor': { // テニスのサンバイザー
        const w = hm('#f4f2ea'), g = hm('#3a9a62');
        hpart(`max(max(hb(p)-.07, .48-p.y), p.y-.64)`, w);
        hpart(`max(${EH('0.,.56,.7', '.46,.035,.42')}, .4-p.z)`, g); break; }
      case 'hachimaki': { // はちまき「必勝」
        const w = hm('#fbf8f0', 0, `{ float an=atan(lp.x,lp.z); if(abs(an)<.85){ vec4 tx=texture2D(uTex, vec2(an/1.7+.5, (1.0-clamp((lp.y-.43)/.28,0.,1.))*.5)); col=mix(col, vec3(.75,.05,.08), tx.a); } }`);
        hpart(`max(max(hb(p)-.06, .43-p.y), p.y-.71)`, w);
        const bk = hsurf(180, .56, .06);
        hpart(`min(sdBox(p-${v3(add(bk.p, [.17, -.13, -.04]))}, vec3(.15,.05,.025), .02), sdBox(p-${v3(add(bk.p, [-.13, -.22, -.04]))}, vec3(.13,.05,.025), .02))`, w);
        TEX.hat = '必勝'; break; }
      case 'nejiri': { // ねじりはちまき（店長）
        const t = hm('#f4f0e6', 0, `{ float an=atan(lp.x,lp.z); if(fract(an*2.2+lp.y*9.0)<.5) col=pow(vec3(.15,.2,.45),vec3(2.2)); }`);
        hpart(`max(max(hb(p)-.12+.03*sin(atan(p.x,p.z)*14.0+p.y*60.0), .46-p.y), p.y-.66)`, t);
        const sd = hsurf(80, .56, .1);
        hpart(`min(${EL}(p-${v3(sd.p)},vec3(.1)), min(sdCap(p, ${v3(sd.p)}, ${v3(add(sd.p, [.16, -.2, .08]))}, .045), sdCap(p, ${v3(sd.p)}, ${v3(add(sd.p, [.2, -.05, -.1]))}, .045)))`, t); break; }
      case 'detective': { // 探偵帽
        const b = hm('#9a7550', 0, `col*=0.8+0.3*abs(step(.5,fract(lp.x*9.0))-step(.5,fract(lp.y*9.0)));`);
        hpart(`max(hb(p)-.09, .54-p.y)`, b);
        hpart(`max(${EH('0.,.6,.62', '.38,.035,.34')}, .38-p.z)`, b); hpart(`max(${EH('0.,.6,-.62', '.38,.035,.34')}, p.z+.38)`, b);
        hpart(`min(${EH('-.09,1.2,0.', '.1,.04,.05')}, ${EH('.09,1.2,0.', '.1,.04,.05')})`, b); break; }
      case 'police': { // 警察帽
        const n = hm(NAVY), k = hm('#121016', 1), gd = hm('#f2c230', 2), bd = hsurf(0, .66, .1);
        hpart(`max(max(hb(p)-.08, .5-p.y), p.y-.76)`, n);
        hpart(EH('0.,.92,-.04', '.74,.15,.72'), n);
        hpart(`max(${EH('0.,.55,.66', '.42,.035,.32')}, .38-p.z)`, k);
        hpart(`max(max(hb(p)-.095, .5-p.y), p.y-.56)`, k);
        hpart(`sdEll(frameQ(p, ${v3(bd.p)}, ${v3(bd.t)}, ${v3(bd.b)}, ${v3(bd.n)}), vec3(.07,.085,.025))`, gd); break; }
      case 'ear_cat': case 'ear_fox': { // ネコ・キツネの耳（頭の表面から生やす）
        const fox = a.hat === 'ear_fox', o = hm(fox ? '#e6802e' : '#3a3540'), pk = hm(fox ? '#f6efe4' : '#f3a0b3', 0, 'em=.1;'), h = fox ? .22 : .18;
        for (const sg of [-1, 1]) {
          const e = hsurf(sg * 42, .93, 0), Fq = `frameQ(p, ${v3(e.p)}, ${v3(e.t)}, ${v3(e.n)}, ${v3(e.b)})`;
          hpart(`${CN}(${Fq}-vec3(0.,${h * .75},0.), ${h}, ${fox ? .17 : .16}, .012)`, o);
          hpart(`max(${CN}(${Fq}-vec3(0.,${h * .75},.05), ${h * .78}, ${fox ? .1 : .095}, .008), -(${Fq}).z+.03)`, pk);
        } break; }
      case 'ear_dog': { // イヌのたれ耳（頭の横から垂れる）
        const o = hm('#6b4a33');
        hpart([-1, 1].map(sg => { const e = hsurf(sg * 80, .74, .05); return `sdEll(frameQ(p, ${v3(e.p)}, ${v3(e.t)}, ${v3(e.b)}, ${v3(e.n)})-vec3(0.,-.08,0.), vec3(.17,.3,.07))` }).reduce((x, y) => `min(${x},${y})`), o); break; }
      case 'ear_tanuki': { // タヌキの丸耳
        const o = hm('#7a6655'), d = hm('#3b2f28');
        for (const sg of [-1, 1]) {
          const e = hsurf(sg * 42, .95, 0), Fq = `frameQ(p, ${v3(e.p)}, ${v3(e.t)}, ${v3(e.n)}, ${v3(e.b)})`;
          hpart(`${EL}(${Fq}-vec3(0.,.1,0.),vec3(.15,.14,.07))`, o); hpart(`${EL}(${Fq}-vec3(0.,.1,.05),vec3(.08,.08,.03))`, d);
        } break; }
      case 'ear_rabbit': { // ウサギの長い耳
        const o = hm('#f2efe9'), pk = hm('#f3a0b3', 0, 'em=.1;');
        hpart(`min(sdEll(vec3(mat2(.98,.17,-.17,.98)*(p.xy-vec2(-.16,1.42)), p.z), vec3(.1,.4,.06)), sdEll(vec3(mat2(.98,-.17,.17,.98)*(p.xy-vec2(.16,1.42)), p.z), vec3(.1,.4,.06)))`, o);
        hpart(`min(sdEll(vec3(mat2(.98,.17,-.17,.98)*(p.xy-vec2(-.16,1.42)), p.z-.04), vec3(.055,.3,.03)), sdEll(vec3(mat2(.98,-.17,.17,.98)*(p.xy-vec2(.16,1.42)), p.z-.04), vec3(.055,.3,.03)))`, pk); break; }
    }
    // ---- 服（体にぴったり沿う布） ----
    const Z = RND ? { y0: -1.12, y1: -.24, tail: -.62, wing: -.12, pack: -.5 } : { y0: -.93, y1: .34, tail: -.55, wing: .32, pack: -.12 };
    const SH = (k, y0 = Z.y0, y1 = Z.y1) => `max(max(body0(p)-${k}, (${f4(y0)})-p.y), p.y-(${f4(y1)}))`;
    const top = Z.y1;
    switch (a.cloth) {
      case 'simple': { const c = mat(COLS[a.cc] || '#f6f3ec'); part(SH('.035'), c); break; }
      case 'apron': {
        const c = mat('#e5866a'), pk = mat('#c86a52');
        part(`max(${SH('.05', Z.y0 + .06, top - .02)}, (abs(atan(p.x,p.z))-.95)*.8)`, c);
        part(`max(max(${SH('.075', Z.y0 + .2, Z.y0 + .45)}, (abs(atan(p.x,p.z))-.35)*.8), -p.z)`, pk);
        part(`max(max(${SH('.045', top - .05, top + .02)}, -p.z), (abs(atan(p.x,p.z))-1.6)*.8)`, c); break; }
      case 'shirt_tie': case 'shirt_bow': {
        const w = mat('#dfe8f5', 0, `if(abs(atan(lp.x,lp.z))<.03 && fract(lp.y*5.0)<.25) col=vec3(.75);`), r = mat(a.cloth === 'shirt_tie' ? '#2e4a8c' : '#c0392b', 1);
        part(SH('.035'), w);
        const cl = [-1, 1].map(s => surf(s * 13, top - .04, .05));
        part(cl.map(c => `sdEll(frameQ(p, ${v3(c.p)}, ${v3(c.t)}, ${v3(c.b)}, ${v3(c.n)}), vec3(.13,.07,.025))`).reduce((x, y) => `min(${x},${y})`), w);
        const k = surf(0, top - .1, .06);
        if (a.cloth === 'shirt_tie') {
          const bl = surf(0, top - .38, .05);
          part(`min(sdEll(frameQ(p, ${v3(k.p)}, ${v3(k.t)}, ${v3(k.b)}, ${v3(k.n)}), vec3(.055,.045,.03)), sdEll(frameQ(p, ${v3(bl.p)}, ${v3(bl.t)}, ${v3(bl.b)}, ${v3(bl.n)}), vec3(.075,.25,.025)))`, r);
        } else part(`min(sdEll(frameQ(p, ${v3(k.p)}, ${v3(k.t)}, ${v3(k.b)}, ${v3(k.n)}), vec3(.04,.04,.035)), min(sdEll(frameQ(p, ${v3(add(k.p, k.t, -.1))}, ${v3(k.t)}, ${v3(k.b)}, ${v3(k.n)}), vec3(.1,.065,.03)), sdEll(frameQ(p, ${v3(add(k.p, k.t, .1))}, ${v3(k.t)}, ${v3(k.b)}, ${v3(k.n)}), vec3(.1,.065,.03))))`, r);
        break; }
      case 'suit': {
        const s = mat('#2a2f45', 0, `{ float an=abs(atan(lp.x,lp.z)); float vy=${f4(top)}-.6+an*1.5; if(lp.z>0. && an<.38 && lp.y>vy){ col=vec3(.93); if(an<.05 && lp.y<${f4(top)}-.08) col=pow(vec3(.55,.08,.12),vec3(2.2)); } else if(lp.z>0. && an<.44 && lp.y>vy-.06) col*=.6; if(lp.z>0. && an<.03 && lp.y<vy && fract(lp.y*4.5)<.18) col=vec3(.75,.6,.2); }`);
        part(SH('.05'), s); break; }
      case 'prisoner': {
        const s = mat('#f2efe8', 0, `if(fract(lp.y*6.5)<.5) col=pow(vec3(.12,.11,.13),vec3(2.2));`), m = mat('#2a2830', 2);
        part(SH('.04'), s);
        const gy = TY.GY, b0 = [RND ? .58 : .34, gy + .1, RND ? .45 : .32], ball = [RND ? 1.05 : .9, gy + .19, RND ? .75 : .62];
        const pts = [0, 1, 2, 3, 4].map(i => { const t = i / 4; return [b0[0] + (ball[0] - b0[0]) * t, b0[1] + (ball[1] - b0[1]) * t - Math.sin(t * Math.PI) * .06, b0[2] + (ball[2] - b0[2]) * t] });
        part(`min(length(p-${v3(ball)})-.19, ${pts.slice(0, 4).map((q, i) => `sdCap(p, ${v3(q)}, ${v3(pts[i + 1])}, .028)`).reduce((x, y) => `min(${x},${y})`)})`, m); break; }
    }
    // ---- 背中（しっぽ・羽・カバン） ----
    const bk = (y, out = 0, phi = 180) => surf(phi, y, out);
    const base = mat(null, 0, 'col=uBase;');
    switch (a.back) {
      case 't_round': { const t = bk(Z.tail, .08), w = mat('#f6f4ef', 0, 'col*=.9+.15*vn(lp*40.0);'); part(`${EL}(p-${v3(t.p)},vec3(.16))`, w); break; }
      case 't_point': { const t = bk(Z.tail, 0); part(`${CN}(vec3((p-${v3(t.p)}).x, -((p-${v3(t.p)}).z)-.17, (p-${v3(t.p)}).y), .22, .2, .02)`, base); break; }
      case 't_devil': case 't_cat': {
        const dev = a.back === 't_devil', c = mat(dev ? '#7a1f2a' : '#4a4452');
        const t0 = bk(Z.tail, -.02), sw = '(.06*sin(uT*2.5))';
        const P = [t0.p, add(t0.p, [.05, .02, -.3]), add(t0.p, [.12, .3, -.42]), add(t0.p, [.08, .55, -.38])];
        const seg = P.slice(0, 3).map((q, i) => `sdCap(p-vec3(${sw}*${i}.0,0.,0.), ${v3(q)}, ${v3(P[i + 1])}, ${(.05 - i * .008).toFixed(3)})`).reduce((x, y) => `min(${x},${y})`);
        part(dev ? `min(${seg}, ${CN}(p-vec3(${sw}*3.0,0.,0.)-${v3(add(P[3], [0, .06, 0]))}, .08, .09, .005))` : seg, c); break; }
      case 't_fox': case 't_stripe': {
        const fox = a.back === 't_fox', t0 = bk(Z.tail, -.05);
        const c = mat(fox ? '#e6802e' : '#7a6655', 0, fox ? `if(lp.y>${f4(Z.tail + .52)}) col=vec3(.95);` : `if(fract(lp.y*5.5)<.45) col=pow(vec3(.2,.16,.14),vec3(2.2));`);
        const q = `(p-${v3(t0.p)}-vec3(.06*sin(uT*2.0)*clamp((p.y-(${f4(Z.tail)}))*2.0,0.,1.),0.,0.))`;
        part(`${EL}(vec3(${q}.x, mat2(.8,-.6,.6,.8)*(${q}.yz-vec2(.28,-.28))), vec3(.17,.36,.17))`, c); break; }
      case 'w_angel': case 'w_bat': {
        const ang = a.back === 'w_angel', c = ang ? mat('#fbfaf6', 1, 'em=.15;') : mat('#2a2032', 0);
        const parts2 = [];
        for (const s of [-1, 1]) {
          const r = bk(Z.wing + .05, .03, 180 - s * 28), o = r.p;
          const F = `vec3(mat2(cos(${s}.0*(.5+.18*sin(uT*4.0))),-sin(${s}.0*(.5+.18*sin(uT*4.0))),sin(${s}.0*(.5+.18*sin(uT*4.0))),cos(${s}.0*(.5+.18*sin(uT*4.0))))*((p-${v3(o)}).xy), (p-${v3(o)}).z)`;
          if (ang) parts2.push([[.34, .12, .34, .11], [.3, -.08, .3, .1], [.24, -.26, .24, .085], [.17, -.42, .16, .07]].map(([x, y, rx, ry]) => `${EL}(${F}-vec3(${s * x},${y},0.),vec3(${rx},${ry},.045))`).reduce((x, y) => `min(${x},${y})`));
          else parts2.push(`min(max(sdEll(${F}-vec3(${s * .36},-.06,0.),vec3(.4,.26,.018)), -min(min(length((${F}).xy-vec2(${s * .14},-.34))-.13, length((${F}).xy-vec2(${s * .42},-.36))-.13), length((${F}).xy-vec2(${s * .7},-.26))-.1)), min(sdCap(${F}, vec3(0.), vec3(${s * .72},.1,0.), .03), sdCap(${F}, vec3(${s * .72},.1,0.), vec3(${s * .76},-.16,0.), .02)))`);
        }
        part(parts2.reduce((x, y) => `min(${x},${y})`), c); break; }
      case 'backpack': {
        const r = mat('#d8433b'), d = mat('#a8302a'), pk = bk(Z.pack, .14);
        part(`sdBox(frameQ(p, ${v3(pk.p)}, ${v3(pk.t)}, ${v3(pk.b)}, ${v3(pk.n)}), vec3(.3,.34,.13), .09)`, r);
        part(`sdBox(frameQ(p, ${v3(add(pk.p, pk.n, .1))}, ${v3(pk.t)}, ${v3(pk.b)}, ${v3(pk.n)})-vec3(0.,-.1,0.), vec3(.2,.13,.06), .05)`, d);
        part(`max(${SH('.04', Z.pack - .25, Z.y1 + .25)}, abs(abs(p.x)-.28)-.055)`, d); break; }
      case 'shoulder': {
        const s = mat('#6a4528'), bg = mat('#8a5a36'), env = mat('#f8f6f0', 0, `if(abs(abs(lp.x-(${f4(RND ? .66 : .52)}))*1.0-(lp.y-(${f4(Z.pack + .18)}))*-1.0)<.012) col=vec3(.6);`);
        const by = Z.pack - .05, bx = RND ? .66 : .52, bz = RND ? .55 : .45;
        part(`max(${SH('.035', Z.y0, Z.y1 + .3)}, abs(dot(p.xy, vec2(.6,.8))-(${f4(bx * .6 + (by + .25) * .8)}))-.05)`, s);
        part(`sdBox(p-vec3(${bx},${f4(by)},${bz}), vec3(.2,.16,.07), .04)`, bg);
        part(`sdBox(p-vec3(${bx},${f4(by + .19)},${bz + .02}), vec3(.13,.09,.01), .005)`, env); break; }
    }
    // ---- ペット（右足元でぴょこぴょこ。なめらかで細かく作り込む） ----
    const Q = `pp(p)`, ppart = (d, id) => part(`(${d})*1.4`, id);
    const E = (c, r, o = Q) => `sdEll(${o}-vec3(${c}),vec3(${r}))`;
    const S = (c, r, o = Q) => `(length(${o}-vec3(${c}))-${r})`;
    const U = (...a) => a.reduce((x, y) => `min(${x},${y})`);
    const SU = (k, ...a) => a.reduce((x, y) => `smin(${x},${y},${k})`);
    // つやのある黒目＋白いハイライト
    // 小さい黒い点の目
    const petEyes = (x, y, z, r, o = Q, col = '#141018', glow = 0) => {
      const ink = mat(col, 0, glow ? `em=${glow};` : ''), d = r * .55;
      ppart(U(E(`${-x},${y},${z + r * .35}`, `${d},${d * 1.1},${d * .7}`, o), E(`${x},${y},${z + r * .35}`, `${d},${d * 1.1},${d * .7}`, o)), ink);
    };
    const cheeks = (x, y, z, o = Q) => ppart(U(E(`${-x},${y},${z}`, '.03,.018,.01', o), E(`${x},${y},${z}`, '.03,.018,.01', o)), mat('#ff8fa3', 0, 'em=.3;'));
    switch (a.pet) {
      case 'pebble': { // 川原のまるい小石
        const b = mat('#a9a4ae', 0, `col*=.86+.24*vn(lp*38.0); col=mix(col,vec3(.95),.25*smoothstep(.82,.9,vn(lp*55.0)));`);
        ppart(E('0.,.15,0.', '.26,.16,.21'), b); petEyes(.075, .19, .19, .03); cheeks(.14, .13, .17); break; }
      case 'chick': {
        const b = mat('#ffd23f', 0, `col*=.94+.1*vn(lp*60.0);`), k = mat('#f08a24', 1);
        ppart(SU('.06', E('0.,.15,0.', '.17,.15,.16'), S('0.,.36,.02', '.125'), E('-.17,.17,-.01', '.05,.09,.11'), E('.17,.17,-.01', '.05,.09,.11'), E('0.,.5,0.', '.022,.05,.022'), E('-.03,.48,.01', '.018,.04,.018')), b);
        ppart(U(SU('.02', E('0.,.35,.14', '.045,.022,.05'), E('0.,.325,.13', '.035,.016,.04')), E('-.07,.0,.06', '.04,.02,.06'), E('.07,.0,.06', '.04,.02,.06')), k);
        petEyes(.052, .39, .125, .024); cheeks(.088, .335, .115); break; }
      case 'kitten': {
        const b = mat('#8d8796', 0, `col*=.9+.12*step(.5,fract(lp.x*9.0+sin(lp.y*14.0)*.3));`), pk = mat('#f3a0b3', 0, 'em=.15;'), w = mat('#efeae6');
        const ear = sg => `sdConeS(vec3(${Q}.x-(${sg}.085),${Q}.y-.46,${Q}.z-.1),.055,.058,.008)`;
        ppart(SU('.05', E('0.,.13,-.04', '.15,.13,.2'), E('0.,.32,.1', '.15,.12,.12'), `sdCap(${Q},vec3(0.,.17,-.22),vec3(.08,.44,-.3),.03)`, ear('-'), ear('')), b);
        ppart(U(E('-.085,.455,.115', '.028,.035,.01'), E('.085,.455,.115', '.028,.035,.01'), E('0.,.31,.215', '.022,.016,.014')), pk);
        ppart(E('0.,.27,.17', '.07,.04,.04'), w);
        petEyes(.055, .345, .214, .024); break; }
      case 'slime': {
        const b = mat('#5fd38a', 1, 'em=.12;'), hl = mat('#e8fff0', 0, 'em=.9;');
        ppart(`max(${E('0.,.0,0.', '.27,.3+.03*sin(uT*4.0),.25')}, -${Q}.y)`, b);
        ppart(E('-.1,.22,.15', '.045,.03,.02'), hl);
        petEyes(.075, .15, .21, .032); cheeks(.14, .1, .2); break; }
      case 'ghost': {
        const b = mat('#f4f2fb', 0, 'em=.28;'), G = `(${Q}-vec3(0.,.38+.06*sin(uT*2.0),0.))`;
        ppart(SU('.05', E('0.,.12,0.', '.18,.2,.16', G), E('-.1,-.07,0.', '.07,.09,.07', G), E('.1,-.07,0.', '.07,.09,.07', G), E('0.,-.09,-.02', '.07,.1,.07', G), E('-.19,.03,.02', '.06,.03,.03', G), E('.19,.05,.02', '.06,.03,.03', G)), b);
        petEyes(.06, .16, .14, .03, G); ppart(E('0.,.07,.16', '.025,.03,.012', G), mat('#2a1a2a', 1)); break; }
      case 'dragon': {
        const b = mat('#d8453b', 0, `col*=.9+.12*vn(lp*45.0);`), h = mat('#f1dfb4'), wg = mat('#9e2f2a', 0);
        const wing = sg => `sdBox(vec3(mat2(.88,${sg}.47,${sg === '-' ? '' : '-'}.47,.88)*((${Q}).xy-vec2(${sg}.2,.3)), (${Q}).z+.05), vec3(.13,.07,.008), .03)`;
        ppart(SU('.05', E('0.,.15,0.', '.16,.15,.18'), E('0.,.34,.12', '.12,.11,.13'), E('0.,.3,.22', '.07,.05,.06'), `sdCap(${Q},vec3(0.,.1,-.17),vec3(0.,.05,-.37),.045)`, `sdConeS(${Q}-vec3(0.,.05,-.41),.04,.05,.005)`), b);
        ppart(U(wing('-'), wing('')), wg);
        ppart(U(`sdConeS(${Q}-vec3(-.06,.47,.07),.05,.03,.004)`, `sdConeS(${Q}-vec3(.06,.47,.07),.05,.03,.004)`, E('0.,.12,.13', '.1,.1,.06')), h);
        petEyes(.05, .37, .22, .024); break; }
      case 'mouse': { // 魔術師のネズミ：とんがり帽子と光る杖
        const b = mat('#2b2730', 0, `col*=.92+.1*vn(lp*50.0);`), pk = mat('#e98aa2', 0, 'em=.12;'), wh = mat('#4a4450');
        const hat = mat('#4b3a9a', 0, `{ vec3 q=fract(lp*vec3(9.0,7.0,9.0))-.5; if(length(q.xy)<.12) { col=vec3(1.,.85,.3); em=.8; } }`), band = mat('#f2c230', 2), wd = mat('#6a4528'), star = mat('#ffe27a', 3);
        ppart(SU('.05', E('0.,.14,-.03', '.15,.14,.19'), E('0.,.31,.08', '.13,.11,.12'), E('0.,.27,.18', '.06,.045,.07')), b);
        ppart(U(E('-.12,.43,.04', '.085,.085,.02'), E('.12,.43,.04', '.085,.085,.02')), b);
        ppart(U(E('-.12,.43,.058', '.06,.06,.01'), E('.12,.43,.058', '.06,.06,.01'), S('0.,.28,.245', '.022')), pk);
        ppart(U(`sdCap(${Q},vec3(0.,.06,-.2),vec3(.1,.04,-.34),.016)`, `sdCap(${Q},vec3(.1,.04,-.34),vec3(.16,.14,-.4),.014)`, `sdCap(${Q},vec3(.16,.14,-.4),vec3(.12,.24,-.42),.012)`), pk);
        ppart(E('0.,.2,.13', '.06,.05,.04'), wh);
        ppart(`sdConeS(vec3(${Q}.x+.05*pow(clamp((${Q}.y-.4)/.32,0.,1.),2.0),${Q}.y-.56,${Q}.z-.06), .16, .12, .01)`, hat);
        ppart(`max(sdConeS(${Q}-vec3(0.,.56,.06), .16, .12, .01)-.012, abs(${Q}.y-.43)-.025)`, band);
        ppart(`sdCap(${Q},vec3(.14,.12,.12),vec3(.26,.34,.16),.014)`, wd);
        ppart(`length(${Q}-vec3(.27,.37,.165))-(.035+.008*sin(uT*6.0))`, star);
        ppart(U(S(`.33,.42+.05*fract(uT*.8),.17`, '.012'), S(`.22,.46+.05*fract(uT*.8+.5),.15`, '.01')), star);
        petEyes(.05, .335, .2, .024, Q, '#ffd75a', .7); break; }
      // ---- うちの子たち（ぬいぐるみがモデル） ----
      case 'maruta': case 'ponta': case 'ronta': {
        const fur = c => mat(c, 0, `col*=.9+.14*vn(lp*80.0)+.04*vn(lp*23.0);`);
        const eye = mat('#0c0a10', 1), hl = mat('#ffffff', 0, 'em=1.0;');
        const shine = (x, y, z, r) => { ppart(U(E(`${-x},${y},${z}`, `${r},${r * 1.1},${r * .75}`), E(`${x},${y},${z}`, `${r},${r * 1.1},${r * .75}`)), eye); ppart(U(S(`${-x - r * .3},${y + r * .4},${z + r * .62}`, r * .3), S(`${x - r * .3},${y + r * .4},${z + r * .62}`, r * .3)), hl) };
        // 名札（首のひも＋白い札に名前）
        const tag = (name, ny, nr, nz, ty, tz, tw = .075) => {
          TEX.pet = name;
          const tg = mat('#fbf8f0', 0, `{ vec3 q=pp(lq); vec2 uv=vec2((q.x)/${f4(tw * 2)}+.5, .5+(1.0-clamp((q.y-(${f4(ty - .038)}))/.076,0.,1.))*.5); if(q.z>${f4(tz)}) { vec4 tx=texture2D(uTex, uv); col=mix(col, vec3(.08), tx.a); } }`);
          ppart(`length(vec2(length(vec2(${Q}.x,(${Q}.z-${nz})*1.08))-${nr}, ${Q}.y-${ny}))-.0045`, tg);
          ppart(`sdBox(${Q}-vec3(0.,${ty},${tz}), vec3(${tw},.038,.006), .006)`, tg);
        };
        if (a.pet === 'maruta') { // たぬきのまるた：ずんぐり座り・目のマスク・大きな黒い鼻・しっぽの先が黒
          const b = fur('#b6a088'), d = fur('#4d4540'), g = fur('#cfc8c0'), nose = mat('#0d0b0f', 1);
          ppart(SU('.07', E('0.,.2,0.', '.21,.21,.19'), E('0.,.46,.02', '.18,.16,.16'), E('0.,.42,.15', '.065,.055,.06')), b);
          ppart(E('0.,.16,.13', '.12,.13,.075'), g);
          ppart(U(`sdCap(${Q},vec3(-.13,.29,.1),vec3(-.035,.06,.18),.048)`, `sdCap(${Q},vec3(.13,.29,.1),vec3(.035,.06,.18),.048)`, E('-.11,.025,.08', '.075,.04,.09'), E('.11,.025,.08', '.075,.04,.09')), d);
          ppart(U(`sdEll(vec3(mat2(.94,.34,-.34,.94)*((${Q}).xy-vec2(-.07,.45)), (${Q}).z-.14), vec3(.065,.08,.035))`, `sdEll(vec3(mat2(.94,-.34,.34,.94)*((${Q}).xy-vec2(.07,.45)), (${Q}).z-.14), vec3(.065,.08,.035))`), d);
          shine(.066, .475, .165, .02);
          ppart(E('0.,.43,.2', '.038,.03,.028'), nose);
          ppart(U(E('-.115,.6,0.', '.055,.055,.03'), E('.115,.6,0.', '.055,.055,.03')), b);
          ppart(U(E('-.115,.6,.022', '.032,.034,.012'), E('.115,.6,.022', '.032,.034,.012')), d);
          ppart(`sdEll(vec3((${Q}).x-.15, mat2(.8,-.6,.6,.8)*((${Q}).yz-vec2(.1,-.2))), vec3(.075,.08,.16))`, b);
          ppart(`sdEll(vec3((${Q}).x-.16, mat2(.8,-.6,.6,.8)*((${Q}).yz-vec2(.03,-.33))), vec3(.055,.055,.06))`, d);
          tag('まるた♪', .335, .19, .02, .29, .215);
        } else if (a.pet === 'ponta') { // カワウソのぽんた：グレーの体・ぷっくりしたクリーム色のほっぺと胸・ω口・茶色の手足
          const SM = 'smoothstep', CR = 'pow(vec3(.94,.91,.84),vec3(2.2))';
          const b = mat('#a8a8ad', 0, `col*=.9+.14*vn(lp*80.0)+.04*vn(lp*23.0); { vec3 q=pp(lq); float e=length(vec2(q.x/.16,(q.y-.28)/.16)); float k=(1.0-${SM}(.93,1.03,e))*${SM}(.0,.05,q.z); col=mix(col, ${CR}*(.9+.14*vn(lp*80.0)), k); }`);
          const mz = mat('#efe9da', 0, `col*=.9+.14*vn(lp*80.0); { vec3 q=pp(lq); float mx=abs(q.x); if(q.z>.14){
            if(mx<.031 && abs(q.y-(.397-.01*sin(mx*3.14159/.031)))<.003) col=vec3(.12);
            if(mx<.0028 && q.y>.394 && q.y<.425) col=vec3(.12); } }`);
          const br = fur('#523626'), ey = mat('#0c0a0d', 0), tg2 = mat('#ea8d9e', 0, 'em=.1;');
          const torso = SU('.06', E('0.,.2,0.', '.19,.2,.165'), E('-.1,.06,.04', '.08,.065,.08'), E('.1,.06,.04', '.08,.065,.08'));
          const head = E('0.,.462,-.005', '.168,.168,.148');
          const arm = sg => `sdCap(${Q},vec3(${sg}.14,.265,.02),vec3(${sg}.275,.39,.035),.05)`;
          ppart(`smin(smin(${torso}, ${head}, .09), smin(${arm('-')},${arm('')},.01), .03)`, b);
          ppart(SU('.035', E('-.062,.372,.098', '.085,.066,.062'), E('.062,.372,.098', '.085,.066,.062'), E('0.,.405,.122', '.056,.043,.055')), mz);
          ppart(U(`sdEll(vec3(mat2(.74,.67,-.67,.74)*((${Q}).xy-vec2(-.292,.405)),(${Q}).z-.035), vec3(.036,.044,.036))`, `sdEll(vec3(mat2(.74,-.67,.67,.74)*((${Q}).xy-vec2(.292,.405)),(${Q}).z-.035), vec3(.036,.044,.036))`, E('-.1,.014,.1', '.05,.022,.05'), E('.1,.014,.1', '.05,.022,.05')), br);
          ppart(U(E('-.16,.465,-.01', '.032,.034,.02'), E('.16,.465,-.01', '.032,.034,.02')), b);
          ppart(U(E('-.084,.44,.115', '.024,.026,.016'), E('.084,.44,.115', '.024,.026,.016')), ey);
          ppart(`sdEll(vec3((${Q}).x, mat2(.95,.31,-.31,.95)*((${Q}).yz-vec2(.433,.163))), vec3(.025,.016,.013))`, ey);
          ppart(E('0.,.386,.172', '.013,.009,.008'), tg2);
          ppart(`sdEll(vec3((${Q}).x, mat2(.9,-.44,.44,.9)*((${Q}).yz-vec2(.07,-.2))), vec3(.065,.045,.17))`, b);
          tag('ぽんた', .325, .157, .015, .275, .178);
        } else { // フェレットのろんた：ベージュの体・白い頭頂とマズル・目のまわりのベージュの帯・白い胸・ピンクの耳鼻足
          const SM = 'smoothstep', W = 'pow(vec3(.95,.94,.92),vec3(2.2))', MZ = 'pow(vec3(.9,.91,.92),vec3(2.2))';
          const b = mat('#dcc29a', 0, `col*=.9+.14*vn(lp*80.0)+.04*vn(lp*23.0); { vec3 q=pp(lq); float k=${SM}(.0,.06,q.z+.04*(q.y-.1)/.1)*${SM}(.19,.13,q.y)*${SM}(.1,.06,abs(q.x)); col=mix(col, ${W}*(.9+.14*vn(lp*80.0)), k); }`);
          const hd = mat('#dcc29a', 0, `col*=.9+.14*vn(lp*80.0)+.04*vn(lp*23.0); { vec3 q=pp(lq); float hy=q.y-.205; vec3 nz=vec3(.9+.14*vn(lp*80.0));
            float band=${SM}(-.06,-.035,hy+.01*q.z)*${SM}(.07,.045,hy-.02*abs(q.x)/.1);
            float m=length((q-vec3(0.,.168,.335))/vec3(.085,.07,.09)); float muz=1.0-${SM}(.92,1.05,m);
            vec3 c=mix(${W}, col/nz, band); c=mix(c, ${MZ}, muz); col=c*nz; }`);
          const pk = mat('#f0b4ab', 0, `col*=.94+.08*vn(lp*80.0);`), nose = mat('#ec8f8c', 0, 'em=.1;'), ey = mat('#0b090c', 0);
          ppart(SU('.06', E('0.,.13,-.06', '.115,.1,.28'), `sdCap(${Q},vec3(0.,.12,-.31),vec3(.06,.07,-.6),.045)`, E('0.,.15,.15', '.09,.085,.09')), b);
          ppart(SU('.05', E('0.,.21,.25', '.12,.11,.11'), E('0.,.168,.335', '.065,.058,.075')), hd);
          ppart(U(...[[-.075, .13], [.075, .13], [-.075, -.24], [.075, -.24]].map(([x, z]) => `sdCap(${Q},vec3(${x},.1,${z}),vec3(${x},.035,${z + .02}),.037)`)), b);
          ppart(U(...[[-.075, .165], [.075, .165], [-.075, -.21], [.075, -.21]].map(([x, z]) => E(`${x},.022,${z}`, '.038,.022,.052'))), pk);
          ppart(U(E('-.1,.29,.215', '.045,.045,.02'), E('.1,.29,.215', '.045,.045,.02')), b);
          ppart(U(E('-.1,.29,.23', '.032,.033,.009'), E('.1,.29,.23', '.032,.033,.009')), pk);
          ppart(U(E('-.058,.222,.338', '.02,.022,.013'), E('.058,.222,.338', '.02,.022,.013')), ey);
          ppart(`sdEll(vec3((${Q}).x, mat2(.96,.28,-.28,.96)*((${Q}).yz-vec2(.183,.405))), vec3(.024,.018,.013))`, nose);
          tag('ろんた', .15, .105, .16, .085, .245, .062);
        }
        break; }
      case 'reaper': { // 死神：フードをかぶった黒い衣、すそは煙のように薄れる
        const RK = 8.6, RP = `vec3(.95,${f4(TY.GY)}+.05*sin(uT*1.1),-1.35)`;
        const G = `((p-${RP})/${RK})`;
        const robe = mat('#1a191c', 0, `{ vec3 q=(lq-${RP})/${f4(RK)}; float y=q.y; lp=q*1.4; float n=vn(lp*38.0+vec3(0.,uT*.6,0.)), n2=vn(lp*9.0+vec3(0.,uT*.3,0.));
          float fold=.75+.35*n2+.12*sin(atan(q.x,q.z)*9.0+y*14.0);
          float smoke=smoothstep(.26,.02,y);
          col=mix(vec3(.022,.021,.025)*fold, vec3(.42,.42,.44)*(.7+.5*n), smoke*(.55+.45*n)); kd=1.0-.6*smoke; em=.35*smoke; }`);
        const voidM = mat('#000000', 0, 'col=vec3(.004); kd=0.0; em=1.0;');
        const ang = `atan((${G}).x,(${G}).z)`;
        const rad = `(.075+.16*pow(clamp((.48-(${G}).y)/.46,0.,1.),.85)+.012*sin(${ang}*9.0+(${G}).y*16.0+uT*1.3))`;
        const body = `max(max((length(vec2((${G}).x,(${G}).z*1.12))-${rad})*.8, (${G}).y-.5), (.035+.03*sin(${ang}*7.0+uT*2.1)+.02*sin(${ang}*13.0-uT*1.7))-(${G}).y)`;
        const hood = `smin(${E('0.,.5,-.005', '.105,.11,.1', G)}, ${E('0.,.56,-.07', '.05,.06,.07', G)}, .05)`;
        part(`(max(smin(${body}, ${hood}, .06), -${E('0.,.475,.095', '.06,.078,.075', G)}))*${f4(RK)}`, robe);
        const skull = mat('#77716a', 0, `{ vec3 q=(lq-${RP})/${f4(RK)}; vec2 e=vec2(abs(q.x)-.022,q.y-.49); float so=length(e*vec2(1.,.8));
            float nose=length(vec2(q.x*1.5,(q.y-.462)*1.1));
            col*=.45+.35*vn(lp*26.0); col*=smoothstep(.035,.09,q.z)*.85+.05;
            col=mix(col, vec3(.0), smoothstep(.019,.013,so)); col=mix(col, vec3(.0), smoothstep(.01,.006,nose)*step(q.y,.472));
            float jaw=step(abs(q.y-.442),.005)*step(abs(q.x),.024); col=mix(col, vec3(.01), jaw*step(.45,fract(q.x*90.0))*.9);
            float gl=smoothstep(.006,.0,length(e-vec2(.002,-.003))); col+=vec3(1.,.06,.03)*gl*(1.6+.7*sin(uT*2.7)); em=gl; kd=.75; }`);
        part(`(${E('0.,.48,.0', '.07,.085,.06', G)})*${f4(RK)}`, voidM);
        part(`(${E('0.,.474,.028', '.05,.062,.045', G)})*${f4(RK)}`, skull);
        // 立ちのぼる黒い煙のかたまり
        const wisp = (k, x, z, sp) => `(length(${G}-vec3(${x}+.03*sin(uT*1.3+${k}.0),.06+fract(uT*${sp}+${k}.0*.31)*.62,${z}))-(.018*(1.0-fract(uT*${sp}+${k}.0*.31))))`;
        const smokeM = mat('#120f16', 0, `col=vec3(.09,.02,.16)*(.6+.6*vn(lp*20.0)); em=.6;`);
        part(`(${U(wisp(1, .2, .05, .23), wisp(2, -.21, .02, .19), wisp(3, .15, -.14, .27), wisp(4, -.13, -.16, .21), wisp(5, .25, -.05, .17), wisp(6, -.26, -.06, .25))})*${f4(RK)}`, smokeM);
        AURA = true;
        fns.push(`float auraD(vec3 p){ vec3 g=(p-${RP})/${f4(RK)}; float r=.11+.17*pow(clamp((.6-g.y)/.58,0.,1.),.8); return max(length(vec2(g.x,g.z*1.1))-r, max(g.y-.64, .03-g.y))*${f4(RK)}; }`);
        break; }
      case 'chalk': { // チョークのおばけ：粉っぽい白いもやもや
        const b = mat('#f5f3ee', 0, `col*=.82+.25*vn(lp*60.0); em=.18;`), G = `(${Q}-vec3(0.,.32+.05*sin(uT*1.7),0.))`;
        ppart(SU('.07', E('0.,.12,0.', '.19,.19,.17', G), S('-.12,-.05,.02', '.09', G), S('.12,-.06,0.', '.08', G), E('.02,-.12,-.03', '.08,.07,.08', G), S('-.14,.18,-.02', '.07', G), S('.13,.2,-.03', '.06', G)), b);
        ppart(U(S(`.24,${'-.2'}+.08*fract(uT*.5),.05`, '.03', G), S(`-.22,${'-.24'}+.08*fract(uT*.5+.5),-.04`, '.025', G), S(`.05,${'-.3'}+.1*fract(uT*.4+.25),.1`, '.02', G)), b);
        petEyes(.065, .16, .15, .03, G); break; }
      case 'hold': { // ホールドの妖精：ボルト穴のあるカラフルなホールドに羽
        const c = mat('#ff5aa8', 0, `col*=.82+.3*vn(lp*70.0);`), w = mat('#e9f6ff', 1, 'em=.35;'), bt = mat('#9aa0a8', 2);
        const H = `(${Q}-vec3(0.,.36+.07*sin(uT*2.3),0.))`;
        ppart(`max(${SU('.05', E('0.,0.,0.', '.2,.16,.13', H), E('.13,.07,.02', '.1,.09,.08', H), E('-.12,-.06,.03', '.11,.08,.08', H))}, -(${H}).z-.05)`, c);
        ppart(`max(length(vec2((${H}).x-.01,(${H}).y+.06))-.04, abs((${H}).z-.12)-.03)`, bt);
        const wg = sg => `sdBox(vec3(mat2(.8,${sg}.6,${sg === '-' ? '' : '-'}.6,.8)*((${H}).xy-vec2(${sg}.2,.12)), (${H}).z+.03), vec3(.13,.06+.02*sin(uT*14.0),.006), .04)`;
        ppart(U(wg('-'), wg('')), w);
        petEyes(.065, .07, .13, .03, H); break; }
    }
    const capeFn = RND ? `float capeD(vec3 p){ float u=clamp((.36-p.y)/1.56,0.,1.); float rc=.95+.06*u+.32*u*u+.03*sin(atan(p.x,-p.z)*7.0+uT*1.5)*u;
  float d=abs(plen8(vec2(p.x,p.z/.94))-rc)-.028; float ang=abs(atan(p.x,-p.z)); d=max(d,(ang-(1.25+.25*u))*rc); d=max(d,p.y-.36); d=max(d,-1.12-p.y); return d*.8; }\n` : `float capeD(vec3 p){ float u=clamp((.62-p.y)/2.1,0.,1.); float qy=clamp(p.y,-.9,.62)-${BC}; float rb=(qy>0.?${TOPX}:${BOTX})*sqrt(max(0.,1.-qy*qy/${(BRY * BRY).toFixed(4)}));
  float rc=rb+.08+.3*u*u+.03*sin(atan(p.x,-p.z)*7.0+uT*1.5)*u;
  float d=abs(plen8(vec2(p.x,p.z/.88))-rc)-.028; float ang=abs(atan(p.x,-p.z)); d=max(d,(ang-(1.15+.2*u))*rc); d=max(d,p.y-.62); d=max(d,-.92-p.y); return d*.8; }\n`;

    const mapCode = fns.join('\n') + '\n' + (capeCode ? capeFn : '') + `vec2 map(vec3 p){ float d=1e3, id=-1.0, e;\n${parts.map(q => `  e=${q.d}; if(e<d){d=e;id=${q.id}.0;}`).join('\n')}\n  return vec2(d*.85, id); }`;
    const matCode = `void material(float id, vec3 lp, vec3 n, out vec3 col, out float kind, out float kd, out float em){ kd=1.0; em=0.0; kind=0.0; col=vec3(1.0); vec3 lq=lp;\n${mats.map((m, i) => `  if(abs(id-${i}.0)<.5){ ${m.c ? `col=${v3(m.c)};` : ''} kind=${m.k}.0; ${m.hat ? `{ vec3 lp=(lq-vec3(0.,${f4(HOFF)},0.))/${f4(HSC)}; ${m.code} }` : m.code} }`).join('\n')}\n}`;
    return HELP() + mapCode + '\n' + matCode + MAIN();
  }

  const MAIN = () => `
vec2 sceneW(vec3 p){ vec2 r=map(toLocal(p)); r.x*=min(uSq,1.0/sqrt(uSq)); return r; }
vec3 nrm(vec3 p){ const vec2 k=vec2(1,-1); float h=.002;
  return normalize(k.xyy*sceneW(p+k.xyy*h).x+k.yyx*sceneW(p+k.yyx*h).x+k.yxy*sceneW(p+k.yxy*h).x+k.xxx*sceneW(p+k.xxx*h).x); }
float shadow(vec3 ro, vec3 rd){ float res=1.0, t=.03; for(int i=0;i<26;i++){ float h=sceneW(ro+rd*t).x; res=min(res, 9.0*h/t); t+=clamp(h,.03,.25); if(res<.02||t>5.0) break; } return clamp(res,0.,1.); }
float ao(vec3 p, vec3 n){ float o=0., s=1.; for(int i=1;i<=5;i++){ float h=.04*float(i); o+=(h-sceneW(p+n*h).x)*s; s*=.75; } return clamp(1.0-1.6*o,0.,1.); }
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y;
  vec3 ro=vec3(0.,${f4(TY.RO)},7.2)+uFoc, ta=vec3(0.,${f4(TY.TA)},0.)+uFoc;
  vec3 ww=normalize(ta-ro), uu=normalize(cross(ww,vec3(0,1,0))), vv=cross(uu,ww);
  vec3 rd=normalize(uv.x*uu+uv.y*vv+${f4(TY.F)}*uZoom*ww);
  float t=4.2; vec2 h=vec2(1.0,-1.0); bool hit=false;
  float gw=0.0;
  for(int i=0;i<130;i++){ h=sceneW(ro+rd*t); ${AURA ? `{ vec3 al=toLocal(ro+rd*t); float ad=max(auraD(al),0.); gw+=exp(-ad*2.2)*clamp(h.x,.02,.35)*(.35+.9*vn(al*2.2+vec3(0.,-uT*1.1,uT*.3))); }` : ''} if(h.x<.0012*t){hit=true;break;} t+=h.x; if(t>10.5) break; }
  vec3 AC=vec3(.32,.05,.5); float ga=clamp(gw*.55,0.,.85);
  vec3 L=normalize(vec3(-.55,.78,.62));
  if(!hit){
    float tp=((${f4(TY.GY)})-.005-ro.y)/rd.y; if(tp>0.){ vec3 gp=ro+rd*tp; float r=length(gp.xz);
      float sh=shadow(gp+vec3(0,.01,0), L); float cont=clamp(sceneW(gp).x*1.6,0.,1.);
      float a=(1.0-sh*cont)*.55*smoothstep(2.6,.6,r); float A=a+ga*(1.0-a); gl_FragColor=vec4(AC*ga, A); return; }
    gl_FragColor=vec4(AC*ga, ga); return; }
  vec3 p=ro+rd*t, n=nrm(p), v=-rd, lp=toLocal(p);
  vec3 col; float kind, kd, em; material(h.y, lp, n, col, kind, kd, em);
  float sh=shadow(p+n*.005, L), oc=ao(p,n);
  float dif=clamp((dot(n,L)+.15)/1.15,0.,1.);
  vec3 H=normalize(L+v); float fr=pow(1.0-clamp(dot(n,v),0.,1.),4.0);
  vec3 amb=mix(vec3(.16,.13,.14), vec3(.30,.33,.42), n.y*.5+.5);
  vec3 fill=vec3(1.0,.45,.2)*clamp(dot(n,normalize(vec3(.2,-.7,.5))),0.,1.)*.28;
  vec3 rim=vec3(.65,.78,1.0)*fr*clamp(dot(n,normalize(vec3(.7,.3,-.6)))+.6,0.,1.);
  vec3 c;
  if(kind>2.5){ c=col*1.7+vec3(.4,.35,.1)*fr; }
  else if(kind>1.5){ vec3 r=reflect(-v,n); vec3 env=mix(vec3(.12,.08,.06), vec3(1.0,.93,.8), smoothstep(-.3,.7,r.y))+vec3(1.,.5,.2)*smoothstep(.2,-.6,r.y)*.4;
    c=col*(env*1.15*oc + dif*sh*.5) + pow(clamp(dot(n,H),0.,1.),90.0)*sh*1.6; }
  else { float sp=kind>.5?pow(clamp(dot(n,H),0.,1.),70.0)*1.3:pow(clamp(dot(n,H),0.,1.),12.0)*.06;
    c=col*(amb*oc*1.15 + dif*sh*vec3(1.08,1.0,.94)*1.05*kd + fill + (1.0-kd)*.55) + sp*sh + rim*.3*oc;
    c=mix(c, col, em); }
  c=c/(1.0+c*.18); c=pow(c, vec3(1.0/2.2));
  c=mix(c, AC*1.2, ga*.22);
  gl_FragColor=vec4(c,1.0);
}`;

  const VS = `attribute vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }`;
  let support = null;
  function supported() {
    if (support !== null) return support;
    try { const c = document.createElement('canvas'); support = !!(c.getContext('webgl')) } catch (e) { support = false }
    return support;
  }
  const progKey = a => [a.body || 'rock', a.hat, a.acc, a.face, a.pet || 'none', a.cloth || 'none', a.back || 'none', a.cloth === 'simple' ? a.cc || '' : '', a.color === 'galaxy' ? 'g' : a.color === 'gold' ? 'm' : ''].join('|');
  function colorsOf(a) {
    const hex = COLS[a.color] || COLS.white, base = hx(hex);
    const h = hex.replace('#', ''), lum = [0, 2, 4].reduce((t, i, j) => t + parseInt(h.substr(i, 2), 16) * [.3, .59, .11][j], 0);
    return { base, lid: base.map(x => Math.min(1, x * 1.08 + .02)), ink: lum < 95 ? hx('#f1e8ff') : base.map(x => x * .12) };
  }
  // 1つのWebGLで、形ごとのプログラムを作って使い回す
  function makeRenderer(gl) {
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const progs = new Map();
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o };
    const get = av => {
      const k = progKey(av); if (progs.has(k)) return progs.get(k);
      const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, build(av))); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const U = { a: gl.getAttribLocation(p, 'a') };['uRes', 'uYaw', 'uBlink', 'uBob', 'uSq', 'uT', 'uWave', 'uBase', 'uLid', 'uInk', 'uFoc', 'uZoom', 'uTex'].forEach(n => U[n] = gl.getUniformLocation(p, n));
      // 文字入りの柄（はちまきの「必勝」など）は、文字を描いた画像を貼る
      let tex = null;
      if (TEX.hat || TEX.pet) {
        const c2 = document.createElement('canvas'); c2.width = 256; c2.height = 128; const g = c2.getContext('2d');
        g.clearRect(0, 0, 256, 64); g.fillStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.clearRect(0, 0, 256, 128);
        if (TEX.hat) { g.font = '900 50px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",serif'; g.fillText(TEX.hat, 128, 34) }
        if (TEX.pet) { g.font = '700 46px "Hiragino Maru Gothic ProN","Hiragino Sans","Yu Gothic","Noto Sans JP",sans-serif'; g.fillText(TEX.pet, 128, 98) }
        tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c2);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      }
      const o = { p, U, tex }; if (progs.size > 24) { for (const [kk, v] of progs) { gl.deleteProgram(v.p); progs.delete(kk); break } } progs.set(k, o); return o;
    };
    return (av, w, h, s) => {
      const { p, U, tex } = get(av); gl.useProgram(p);
      if (tex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(U.uTex, 0) }
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(U.a); gl.vertexAttribPointer(U.a, 2, gl.FLOAT, false, 0, 0);
      const c = colorsOf(av);
      gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(U.uRes, w, h); gl.uniform1f(U.uYaw, s.yaw); gl.uniform1f(U.uBlink, s.blink); gl.uniform1f(U.uBob, s.bob); gl.uniform1f(U.uSq, s.sq); gl.uniform1f(U.uT, s.t); gl.uniform1f(U.uWave, s.wave);
      gl.uniform3fv(U.uFoc, s.foc || [0, 0, 0]); gl.uniform1f(U.uZoom, s.zoom || 1); gl.uniform3fv(U.uBase, c.base); gl.uniform3fv(U.uLid, c.lid); gl.uniform3fv(U.uInk, c.ink);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  // 大きく見せるアバター（回せる・動く）
  function mount(el, getAv, size = 170, opts = {}) {
    if (!supported()) return null;
    const dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.round(size), H = Math.round(size * 1.15);
    const cv = document.createElement('canvas'); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.cssText = `width:${W}px;height:${H}px;display:block;touch-action:pan-y;cursor:grab`;
    cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', opts.title || 'アバター');
    el.innerHTML = ''; el.appendChild(cv);
    const gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
    if (!gl) return null;
    const draw = makeRenderer(gl);
    let yaw = opts.yaw || 0, vel = 0, drag = null, idle = 0, alive = true, last = performance.now(), t0 = last, jumpAt = -9, failed = false;
    const onDown = e => { drag = { x: e.clientX, t: performance.now() }; vel = 0; try { cv.setPointerCapture(e.pointerId) } catch (_) {} cv.style.cursor = 'grabbing' };
    const onMove = e => { if (!drag) return; const dx = e.clientX - drag.x, now = performance.now(); yaw += dx * .012; vel = dx * .012 / Math.max(8, now - drag.t) * 16; drag.x = e.clientX; drag.t = now; idle = 0 };
    const onUp = () => { if (drag && Math.abs(vel) < .002 && opts.tapJump !== false) jumpAt = (performance.now() - t0) / 1000; drag = null; cv.style.cursor = 'grab' };
    cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerup', onUp); cv.addEventListener('pointercancel', onUp);
    let visible = true; const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => { visible = es[0].isIntersecting }) : null; io && io.observe(cv);
    const frame = now => {
      if (!alive) return; requestAnimationFrame(frame);
      const dt = Math.min(.05, (now - last) / 1000); if (dt < 1 / 40 && !drag) return; last = now;
      if (!visible || document.hidden) return;
      if (!drag) { yaw += vel; vel *= .93; if (Math.abs(vel) < .0008) { vel = 0; idle += dt; if (idle > 1.5 && opts.auto !== false) yaw += dt * .45 } }
      const T = (now - t0) / 1000, mode = opts.mode || 'idle';
      let bob = Math.sin(T * 2.4) * .03, sq = 1 + Math.sin(T * 2.4 + 1.2) * .018;
      const jt = T - jumpAt; if (mode === 'win' || jt < .9) { const ph = mode === 'win' ? (T % 1.1) / 1.1 : jt / .9; const up = Math.sin(Math.min(1, ph / .8) * Math.PI); bob = up * .5; sq = ph < .12 ? 1 - ph * 1.4 : ph > .8 ? .84 + (ph - .8) * .8 : 1 + up * .06 }
      const bc = T % 3.7, blink = bc < .12 ? Math.max(.08, Math.abs(bc - .06) / .06) : 1;
      const wc = T % 6.5, wave = mode === 'win' ? Math.sin(T * 9) : wc < 1.6 ? Math.sin(wc * 10) * Math.sin(wc / 1.6 * Math.PI) : 0;
      let foc = null, zoom = 1; if (opts.focus === 'pet' && getAv().pet !== 'reaper') { const av0 = getAv(), ty = TYPES[av0.body === 'round' ? 'round' : 'rock'], c0 = Math.cos(yaw), s0 = Math.sin(yaw); foc = [ty.PX * c0 + ty.PZ * s0, ty.GY + .42 - ty.TA, -ty.PX * s0 + ty.PZ * c0]; zoom = 2.6 }
      try { draw(getAv(), cv.width, cv.height, { yaw, blink, bob, sq, t: T, wave, foc, zoom }) }
      catch (e) { if (!failed) { failed = true; console.warn('3D avatar', e); stop(); opts.onFail && opts.onFail() } }
    };
    requestAnimationFrame(frame);
    function stop() { alive = false; io && io.disconnect(); cv.removeEventListener('pointerdown', onDown); const ext = gl.getExtension('WEBGL_lose_context'); ext && ext.loseContext() }
    return stop;
  }

  // 小さい表示用：同じ3Dモデルを1枚の画像にして使い回す
  const SK = 'av3:p19:', SW = 176, SH = Math.round(176 * 1.15), cache = new Map(), bad = new Set(), queue = [];
  let sgl = null, sdraw = null, scv = null, busy = false;
  const keyOf = a => [a.body || 'rock', a.color, a.hat, a.acc, a.face, a.pet || 'none', a.cloth || 'none', a.back || 'none', a.cc || ''].join('-');
  const snapKey = (a, view) => keyOf(a) + (view ? '@' + view : '');
  function snap(a, view = '') {
    const k = snapKey(a, view); if (cache.has(k)) return cache.get(k); if (bad.has(k) || !supported()) return null;
    try { const v = sessionStorage.getItem(SK + k); if (v) { cache.set(k, v); return v } } catch (_) {}
    if (!queue.some(q => q.k === k)) queue.push({ k, a, view }); pump(); return null;
  }
  function pump() {
    if (busy || !queue.length) return; busy = true;
    setTimeout(() => {
      const { k, a, view } = queue.shift();
      try {
        if (!sgl) { scv = document.createElement('canvas'); scv.width = SW; scv.height = SH; sgl = scv.getContext('webgl', { preserveDrawingBuffer: true, premultipliedAlpha: true, alpha: true }); if (!sgl) throw new Error('no gl'); sdraw = makeRenderer(sgl) }
        sdraw(a, SW, SH, { yaw: view === 'back' ? 2.75 : .35, blink: 1, bob: 0, sq: 1, t: 0, wave: .8 });
        const url = scv.toDataURL('image/png'); cache.set(k, url);
        try { sessionStorage.setItem(SK + k, url) } catch (_) { try { Object.keys(sessionStorage).filter(x => x.startsWith('av3:')).slice(0, 20).forEach(x => sessionStorage.removeItem(x)) } catch (__) {} }
        window.dispatchEvent(new CustomEvent('av3ready', { detail: { key: k, url } }));
      } catch (e) { bad.add(k); console.warn('3D snapshot', e) }
      busy = false; pump();
    }, 0);
  }
  window.Avatar3D = { mount, supported, snap, keyOf, snapKey, _build: build };
})();
