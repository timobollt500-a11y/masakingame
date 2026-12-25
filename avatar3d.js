// masakingame — 3Dアバター「いわほむ」（ポリゴン調の岩の豆型。WebGLで光を計算して描く。外部ライブラリなし）
// Avatar3D.mount(el, getAv, size, opts) → 止める関数を返す（WebGLが使えないときは null）
// Avatar3D.snap(av) → 小さい表示用の画像URL（まだなら null を返し、できたら 'av3ready' イベント）
(function () {
  'use strict';
  const R = Math.PI / 180;
  const COLS = {
    white: '#e9e4da', red: '#d8493f', orange: '#e98a3c', yellow: '#ecc94b', green: '#5aae5e', blue: '#4f83d6',
    purple: '#8a63c6', pink: '#eb93b3', brown: '#8b5d40', grey: '#9d98a8', black: '#3e3a45',
    cream: '#e8d6b0', mint: '#9fd8c2', shadow: '#2d3560', gold: '#f2c230', galaxy: '#5a3ab0', silver: '#d6dae2', rainbow: '#e06090', bronze: '#c07a45', platinum: '#e9edf3', santared: '#c9232f', firgreen: '#2f7a46', ginger: '#b8743a', aurora: '#3fb8a0',
    d_ash: '#7d7884', d_wine: '#6a1534', d_poison: '#556b1f', d_dusk: '#2b2856', d_iron: '#4a4d59', d_abyss: '#120c18',
    l_mist: '#c3d3e4', l_sun: '#f0cd6a', l_bloom: '#f4c3bd', l_pearl: '#ece4e4', l_amber: '#d98a26', l_glass: '#6f86c8', l_dawn: '#ffe2ac'
  };
  // 色違い用：色相を回して少し鮮やかに。白っぽい色はその色味でうっすら染める、黒は据え置き
  const shinyHex = (h, deg) => { h = h.replace('#', ''); let [r, g, b] = [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16) / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let l = (mx + mn) / 2; if (l < .14) return '#' + h;
    let s = d ? d / (1 - Math.abs(2 * l - 1)) : 0, hu = 0;
    if (d) hu = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hu = (hu * 60 + 360) % 360;
    if (s < .12 || d < .09) { hu = deg % 360; s = .55; l = Math.min(l, .76) } else { hu = (hu + deg) % 360; s = Math.min(1, s * 1.15) }
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((hu / 60) % 2 - 1)), m = l - c / 2;
    const [R, G, B] = hu < 60 ? [c, x, 0] : hu < 120 ? [x, c, 0] : hu < 180 ? [0, c, x] : hu < 240 ? [0, x, c] : hu < 300 ? [x, 0, c] : [c, 0, x];
    return '#' + [R, G, B].map(v => Math.round(Math.max(0, Math.min(1, v + m)) * 255).toString(16).padStart(2, '0')).join('') };
  const hx = h => { h = h.replace('#', ''); return [0, 2, 4].map(i => Math.pow(parseInt(h.substr(i, 2), 16) / 255, 2.2)) };
  const f4 = x => (Math.abs(x) < 1e-6 ? 0 : x).toFixed(4);
  const g4 = x => x < 0 ? `(${f4(x)})` : f4(x);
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
  // まるほむ（まるい体）の表面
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
  TYPES.star = { ...TYPES.rock, HOFF: .22, HSC: .8, eyeY: .14, eyePhi: 15 };
  let CURL = false, CUR = 'rock', TY = TYPES.rock, SHIRT = false;
  // 無貌（長身）の服の表面：胸まわりの楕円
  const surfTall = (phi, y, out = 0) => { const n = norm([Math.sin(phi * R) / .62, 0, Math.cos(phi * R) / .36]), p = [.62 * Math.sin(phi * R), y, .36 * Math.cos(phi * R)], tt = norm(cross([0, 1, 0], n)); return { p: add(p, n, out), n, t: tt, b: cross(n, tt) } };
  // 星の子の表面：正面（と背面）のふくらんだ面
  const starD = (x, y, z) => { y -= .02; const l = Math.hypot(x, y), t = Math.min(1, l / .6), sm = t * t * (3 - 2 * t), a = (l - 0.53 - 0.165 * Math.cos(5 * Math.atan2(x, y)) * sm) * .86, b = Math.abs(z) - (.05 + 0.2 * Math.exp(-l * l * 1.7)); return Math.min(Math.max(a, b), -.36) + Math.hypot(Math.max(a + .36, 0), Math.max(b + .36, 0)) - 0.38 };
  const surfStar = (phi, y, out = 0) => { const sg = Math.abs(phi) > 90 ? -1 : 1, w = y > .45 ? Math.max(.2, .40 - .42 * (y - .45)) : .86 * Math.sqrt(Math.max(.1, 1 - (y / .80) ** 2)), x = w * Math.sin(phi * R); let lo = 0, hi = 1; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; starD(x, y, m) < 0 ? lo = m : hi = m } const z = Math.max(.12, lo) * sg; return { p: [x, y, z + out * sg], n: [0, 0, sg], t: [sg, 0, 0], b: [0, 1, 0] } };
  const surf = (...a) => CUR === 'star' ? surfStar(...a) : SHIRT ? surfTall(...a) : CUR === 'round' ? surfRound(...a) : surfRock(...a);
  // 帽子は頭の上に合わせた座標（まるほむの寸法）で作り、ここで変換する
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
uniform vec2 uRes; uniform vec2 uJit; uniform float uYaw, uBlink, uBob, uSq, uT, uWave;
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
${CUR === 'star' ? `float smax2(float a,float b){ vec2 u=max(vec2(a,b)+.36,0.); return min(max(a,b),-.36)+length(u); }
float body0(vec3 p){ vec3 q=p-vec3(0.,.02,0.); float s=sin(uT*2.4)*.03; q.xy=mat2(cos(s),-sin(s),sin(s),cos(s))*q.xy; float l2=length(q.xy); float d2=(l2-0.53-0.165*cos(5.0*atan(q.x,q.y))*smoothstep(.0,.6,l2))*.86; float z=abs(q.z)-(.05+0.2*exp(-dot(q.xy,q.xy)*1.7)); return (smax2(d2,z)-0.38)*.68; }` : CUR === 'round' ? `float body0(vec3 p){ vec3 q=p; q.xz*=1.0+0.09*p.y; return sdEll(q, vec3(1.0,1.1,0.92))*0.92; }` : `float body0(vec3 p){ vec3 q=p-vec3(0.,${BC.toFixed(3)},0.); float d=-1e3; ${BODYPOLY} return d; }`}
float body(vec3 p){ return body0(p); }
float hb(vec3 q){ return body0(q*${f4(HSC)}+vec3(0.,${f4(HOFF)},0.))/${f4(HSC)}; }
vec3 frameQ(vec3 p, vec3 c, vec3 t, vec3 b, vec3 n){ vec3 d=p-c; return vec3(dot(d,t),dot(d,b),dot(d,n)); }
${CUR === 'round' ? `float limbs(vec3 p){ return min(sdEll(p-vec3(-.56,-1.0,.3),vec3(.3,.17,.36)), sdEll(p-vec3(.56,-1.0,.3),vec3(.3,.17,.36))); }
` : `float legP(vec3 p, float x){ vec3 q=p-vec3(x,-.9,.01); float r=mix(.17,.2,clamp((q.y+.18)/.36,0.,1.)); vec2 d=vec2(plen6(q.xz)-r, abs(q.y)-.18); return min(max(d.x,d.y),0.)+length(max(d,0.)); }
float limbs(vec3 p){ float l=1e3;
  float f=min(pe(p-vec3(-.3,-.88,.12),vec3(.26,.14,.33)), pe(p-vec3(.3,-.88,.12),vec3(.26,.14,.33)));
  return min(l,f); }
`}vec3 pp(vec3 p){ return (p-vec3(${f4(TY.PX)},${f4(TY.GY)}+.07*abs(sin(uT*3.0)),${f4(TY.PZ)}))/${f4(PSC)}; }
vec3 toLocal(vec3 p){ p.y-=uBob; float c=cos(uYaw), s=sin(uYaw); p.xz=mat2(c,s,-s,c)*p.xz; p.y=(p.y-(${f4(TY.GY)}))/uSq+(${f4(TY.GY)}); p.xz*=sqrt(uSq); return p; }
`;

  // 見た目から形と色のシェーダーを組み立てる（色そのものは uBase などで後から渡す）
  let PSC = 1.4; const PSCALE = { d_skull: 2.0, d_wisp: 1.75, d_raven: 1.75, d_cerberus: 1.7, l_firefly: 1.6, l_sheep: 1.75, l_dove: 1.75, l_sprite: 1.75, l_unicorn: 1.75, l_phoenix: 1.75 };
  let TEX = {}, AURA = false, PSH = 0, PAU = false, AUC = null, AUK = 1, AUP = [1, 1, 2.6, 1.4], AUW = '(.25+1.1*fl*fl)'; const BIGPET = ['reaper', 'bigrock', 'ryudai'];
  function build(a) {
    PSC = PSCALE[a.pet] || 1.4; TEX = {}; AURA = false; AUC = null; PSH = 0; PAU = false; AUK = 1; AUP = [1, 1, 2.6, 1.4]; AUW = '(.25+1.1*fl*fl)';
    if (a.fx === 'fx_mustache' && (!a.acc || a.acc === 'none')) a = { ...a, acc: 'mustache' };
    CUR = a.body === 'round' ? 'round' : 'rock'; TY = TYPES[CUR]; HOFF = TY.HOFF; HSC = TY.HSC;
    // 死神はアバターの2倍の大きさで後ろに浮かぶので、カメラを引いて全身が入るようにする
    const STAR = a.body === 'l_starkid', TALL = a.body === 'd_faceless'; SHIRT = false;
    CURL = !a.hat || a.hat === 'none' || a.hat === 'l_halo' || a.hat === 'l_sunpin'; if (a.cloth === 'd_armor') CURL = false;
    if (STAR) { CUR = 'star'; TY = { ...TY, eyeY: .14, eyePhi: 15, HOFF: .22, HSC: .8 }; HOFF = TY.HOFF; HSC = TY.HSC }
    if (TALL && !BIGPET.includes(a.pet)) TY = { ...TY, F: TY.F * .83, TA: TY.TA + .11, RO: TY.RO + .5, PX: TY.PX - (a.pet && a.pet !== 'none' ? .06 : 0) };
    if (BIGPET.includes(a.pet)) TY = { ...TY, F: TY.F * .5, TA: TY.TA + 1.05, RO: TY.RO + 1.5 };
    if (PSCALE[a.pet]) { const w = a.pet === 'd_cerberus' || a.pet === 'l_unicorn' || a.pet === 'l_phoenix'; TY = { ...TY, PX: TY.PX - (w ? .13 : 0), PZ: TY.PZ + (w ? .16 : 0) } }
    const RND = CUR === 'round';
    const parts = [], fns = [], pre = []; let SEC = 'h';
    const mats = [];
    const mat = (c, k = 0, code = '', hat = false) => { if (PSH && typeof c === 'string') c = shinyHex(c, PSH); if (PAU && !/em=1\.6/.test(code) && !(typeof c === 'string' && (([0, 2, 4].map(i => parseInt(c.replace('#', '').substr(i, 2), 16)).reduce((x, y) => x + y, 0)) / 765 < .3))) code += `{ float rim=pow(1.0-clamp(n.z*.75+.1,0.,1.),1.5); col=col*(1.0-rim*.35)+vec3(1.,.74,.22)*rim*.95; em=max(em,rim*1.3); }`; mats.push({ sec: SEC, c: c === null ? null : (typeof c === 'string' ? hx(c) : c), k, code, hat }); return mats.length - 1 };
    const part = (d, id) => parts.push({ d, id, sec: SEC });
    const hpart = (d, id) => { fns.push(`float hp${fns.length}(vec3 p){ return ${d}; }`); parts.push({ d: `hp${fns.length - 1}((p-vec3(0.,${f4(HOFF)},0.))/${f4(HSC)})*${f4(HSC)}`, id, sec: SEC }) };
    const gal = a.color === 'galaxy', rbw = a.color === 'rainbow', plat = a.color === 'platinum', aur = a.color === 'aurora', metalB = ['gold', 'silver', 'bronze', 'rainbow', 'platinum'].includes(a.color), abyss = a.color === 'd_abyss';
    const ES = TY.ES;  // 目の大きさ（2Dアバターの単位 → 3D）
    const eyes = [surf(-TY.eyePhi, TY.eyeY), surf(TY.eyePhi, TY.eyeY)];
    const decals = [];
    const BODY = mat(null, metalB ? (rbw ? 2 : 4) : 0, `
      col=uBase;
      ${gal ? `{ float nb=vn(lp*2.0+vec3(uT*.04,0.,0.))*.6+vn(lp*5.0)*.4;
        vec3 deep=pow(vec3(.02,.05,.2),vec3(2.2)), blu=pow(vec3(.1,.32,.82),vec3(2.2)), sky=pow(vec3(.45,.78,1.),vec3(2.2)), lav=pow(vec3(.55,.55,1.),vec3(2.2));
        col=mix(deep, blu, smoothstep(.3,.75,nb)); col=mix(col, sky, smoothstep(.68,.95,nb)*.55); col=mix(col, lav, smoothstep(.6,.9,vn(lp*3.1+vec3(7.0)))*.18);
        float st=0.0;
        for(int k=0;k<4;k++){ float sc=7.0+float(k)*8.0; vec3 q=lp*sc; vec3 cell=floor(q); float h=hash(cell+float(k)*13.0);
          if(h>.5){ vec3 f=fract(q)-.5-(vec3(hash(cell+1.7),hash(cell+3.1),hash(cell+5.3))-.5)*.5; float d=length(f); float tw=.35+.65*pow(.5+.5*sin(uT*(2.5+h*4.0)+h*60.0),3.0);
            st+=(smoothstep(.16-float(k)*.03,0.,d)+smoothstep(.03,0.,min(abs(f.x),abs(f.y))+d*.12)*.9)*tw*(1.4-float(k)*.25); } }
        col+=vec3(.85,.93,1.)*st*2.6; em=.25+st; }` : ''}
      ${rbw ? `{ float hh=fract(lp.y*.35+atan(lp.x,lp.z)*.08+dot(n,vec3(.3,.2,.4))*.6+uT*.12); col=pow(clamp(abs(fract(hh+vec3(0.,.6667,.3333))*6.0-3.0)-1.0,0.,1.)*.7+.3,vec3(2.2)); }` : ''}
      ${plat ? `{ vec3 gp=n*3.2+lp*1.5; vec3 gi=floor(gp); float md=9.0; vec3 bc=vec3(0.); for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){ vec3 c=gi+vec3(float(x),float(y),float(z)); vec3 o=vec3(hash(c+1.3),hash(c+4.7),hash(c+8.1)); float d=length(c+o-gp); if(d<md){md=d;bc=c;} } float fh=hash(bc+7.0); col=mix(vec3(.62,.66,.72), vec3(1.,1.,1.02), fh*.7+.2);
        vec3 fire=clamp(abs(fract(fh*3.7+dot(n,vec3(.4,.7,.2))+uT*.06+vec3(0.,.333,.667))*6.0-3.0)-1.0,0.,1.); col=mix(col, pow(fire,vec3(1.2)), .45*smoothstep(.4,.8,fh));
        float sp=pow(.5+.5*sin(uT*2.6+fh*60.0),14.0)*step(.62,fh); col+=vec3(1.2)*sp; em=sp*.9; }` : ''}
      ${aur ? `{ float y=lp.y*1.6+vn(lp*1.7+vec3(0.,uT*.18,0.))*1.3; float w1=.5+.5*sin(y*3.2+uT*.9+atan(lp.x,lp.z)*1.0), w2=.5+.5*sin(y*2.1-uT*.6+lp.x*2.0);
        vec3 nig=pow(vec3(.02,.04,.12),vec3(2.2)), grn=pow(vec3(.15,1.,.6),vec3(2.2)), tea=pow(vec3(.1,.75,.9),vec3(2.2)), vio=pow(vec3(.65,.35,1.),vec3(2.2));
        col=mix(nig, mix(grn, tea, w2), smoothstep(.25,.9,w1)); col=mix(col, vio, smoothstep(.7,1.,w2)*.55*(1.0-w1));
        float st=0.0; vec3 q=lp*14.0; vec3 cl=floor(q); float h=hash(cl+2.0); if(h>.82){ vec3 f=fract(q)-.5; st=smoothstep(.12,0.,length(f))*(.4+.6*pow(.5+.5*sin(uT*3.0+h*40.0),4.0)); }
        col+=vec3(.9,1.,1.)*st*2.0; em=.35+.45*w1+st; }` : ''}
      ${a.color === 'd_iron' ? `{ float g1=vn(lp*9.0), g2=vn(lp*vec3(70.0,24.0,70.0)), sc=smoothstep(.9,1.0,vn(vec3(lp.x*60.0+lp.y*20.0,lp.y*8.0,lp.z*50.0))); col=pow(vec3(.30,.31,.36),vec3(2.2))*(.55+.6*g1+.35*g2)+vec3(.10)*sc; float up=clamp(n.y*.6+n.z*.35-n.x*.35,0.,1.); col=col*(.7+1.5*up*up)+vec3(.05,.055,.075)*pow(up,4.0); }` : ''}
      ${abyss ? `{ vec3 gp=lp*2.7+vec3(vn(lp*4.0),vn(lp*4.0+9.0),vn(lp*4.0+21.0))*.55; vec3 gi=floor(gp); float d1=9.0,d2=9.0; for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){ vec3 c=gi+vec3(float(x),float(y),float(z)); vec3 o=vec3(hash(c+1.3),hash(c+4.7),hash(c+8.1)); float d=length(c+o-gp); if(d<d1){d2=d1;d1=d;} else if(d<d2) d2=d; }
        float k=d2-d1, pu=.65+.35*sin(uT*1.7+lp.y*4.0+vn(lp*3.0)*5.0); float cr=smoothstep(.075,.015,k), gl=smoothstep(.34,.0,k);
        vec3 hot=mix(vec3(.62,.02,.95), vec3(1.,.04,.16), smoothstep(-.5,1.0,lp.y+.5*vn(lp*2.0)));
        col=vec3(.012,.008,.02)*(.7+.8*vn(lp*16.0)); col+=hot*gl*.32*pu; col+=mix(hot,vec3(1.,.6,.7),.22)*cr*1.8*pu; em=clamp(gl*.55+cr,0.,1.); }` : ''}
      ${a.color === 'l_pearl' ? `{ float w=dot(n,vec3(.55,.75,.35))*1.15+lp.y*.35+vn(lp*2.4)*.35; vec3 ir=.5+.5*cos(6.2831*(w+vec3(0.,.33,.67))); col=mix(vec3(.80,.74,.74), ir, .30); col=mix(col, vec3(.95,.92,.9), .3+.3*n.y); kind=1.0; em=.08; }` : ''}
      ${a.color === 'l_amber' ? `{ float d=vn(lp*2.2)*.6+vn(lp*6.0)*.4, f=pow(1.0-clamp(n.z,0.,1.),1.3); col=mix(vec3(1.,.50,.06), vec3(.40,.10,.004), smoothstep(.3,.8,d*.8+f*.55)); float bub=smoothstep(.80,.88,vn(lp*17.0)); col=mix(col, vec3(1.,.74,.3), bub*.7); col+=vec3(1.,.55,.12)*pow(clamp(-n.y*.5+.55,0.,1.),2.0)*.35; kind=1.0; em=.34; }` : ''}
      ${a.color === 'l_glass' ? `{ vec3 gp=lp*vec3(3.0,2.5,3.0); vec3 gi=floor(gp); float d1=9.0,d2=9.0; vec3 bc=vec3(0.); for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){ vec3 c=gi+vec3(float(x),float(y),float(z)); vec3 o=vec3(hash(c+1.3),hash(c+4.7),hash(c+8.1)); float d=length(c+o-gp); if(d<d1){d2=d1;d1=d;bc=c;} else if(d<d2) d2=d; } float k=d2-d1, h=hash(bc+5.0); vec3 pal=h<.2?vec3(.02,.12,.75):h<.38?vec3(.75,.02,.05):h<.55?vec3(1.,.50,.02):h<.7?vec3(.02,.42,.22):h<.86?vec3(.35,.05,.62):vec3(.15,.62,.9);
        float pu=.8+.25*sin(uT*1.4+h*30.0); col=pal*(.55+.75*smoothstep(.0,.45,k)+.25*vn(lp*22.0))*pu*1.25; float ld=smoothstep(.075,.05,k); kind=ld>.5?2.0:1.0; col=mix(col, vec3(.34,.20,.05), ld); em=mix(.62,.0,ld); }` : ''}
      ${a.color === 'l_dawn' ? `{ float y=lp.y*.5+.42+.14*vn(lp*2.2+vec3(0.,-uT*.25,0.)); vec3 c0=vec3(.93,.20,.22), c1=vec3(1.,.58,.10), c2=vec3(1.,.93,.66); col=y<.45?mix(c0,c1,clamp(y/.45,0.,1.)):mix(c1,c2,smoothstep(.45,.95,y));
        vec3 gp=lp*2.5+vec3(vn(lp*3.0),vn(lp*3.0+9.0),vn(lp*3.0+21.0))*.5+vec3(0.,-uT*.05,0.); vec3 gi=floor(gp); float d1=9.0,d2=9.0; vec3 bc=vec3(0.); for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){ vec3 c=gi+vec3(float(x),float(y),float(z)); vec3 o=vec3(hash(c+1.3),hash(c+4.7),hash(c+8.1)); float d=length(c+o-gp); if(d<d1){d2=d1;d1=d;bc=c;} else if(d<d2) d2=d; } float k=d2-d1, h=hash(bc+5.0); float pu=.6+.4*sin(uT*1.6-lp.y*5.0+h*9.0); float cr=smoothstep(.07,.012,k), gl=smoothstep(.36,.0,k);
        col+=vec3(1.,.78,.35)*gl*.28*pu; col=mix(col, vec3(1.35,1.28,1.1), cr*(.45+.55*pu)); vec3 q=lp*11.0; vec3 cl=floor(q); float hs=hash(cl+2.0); if(hs>.8){ vec3 f=fract(q)-.5; col+=vec3(1.2,1.1,.8)*smoothstep(.16,0.,length(f))*pow(.5+.5*sin(uT*3.2+hs*50.0),5.0)*1.6; }
        col+=vec3(1.,.72,.4)*pow(1.0-clamp(n.z*.8+.15,0.,1.),2.0)*.55; em=clamp(.62+gl*.2+cr*.4,0.,1.); }` : ''}
      ${TALL || STAR ? '' : RND ? `col*=.95+.08*vn(lp*12.0);` : `{ float c0=cos(uYaw), s0=sin(uYaw); vec3 nl=n; nl.xz=mat2(c0,s0,-s0,c0)*n.xz; float fv=hash(floor(nl*5.0+.5)+3.0); col*=${metalB ? '.94+.12*fv' : '.88+.2*fv'}; }`}`);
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
    pre.push(STAR ? `float egg(vec3 p){ vec3 q=p; q.y=max(q.y,-.30); return body0(vec3(q.x,q.y,q.z))*1.25; }` : RND ? `float egg(vec3 p){ return body0(p); }` : `float egg(vec3 p){ vec3 q=p-vec3(0.,${f4(BC)},0.); float u=smoothstep(-.5,.5,q.y); return sdEll(q, vec3(mix(${f4(BOTX)},${f4(TOPX)},u),${f4(BRY)},mix(${f4(BOTZ)},${f4(TOPZ)},u))); }`);
    fns.push(`float sdHeart2(vec2 p){ p.x=abs(p.x); if(p.y+p.x>1.0) return length(p-vec2(.25,.75))-.35355; return sqrt(min(dot(p-vec2(0.,1.),p-vec2(0.,1.)), dot(p-.5*max(p.x+p.y,0.),p-.5*max(p.x+p.y,0.))))*sign(p.x-p.y); }
float sdStar5(vec2 p, float r, float rf){ const vec2 k1=vec2(.809017,-.587785); const vec2 k2=vec2(-k1.x,k1.y); p.x=abs(p.x); p-=2.0*max(dot(k1,p),0.)*k1; p-=2.0*max(dot(k2,p),0.)*k2; p.x=abs(p.x); p.y-=r; vec2 ba=rf*vec2(-k1.y,k1.x)-vec2(0.,1.); float h=clamp(dot(p,ba)/dot(ba,ba),0.,r); return length(p-ba*h)*sign(p.y*ba.x-p.x*ba.y); }`);
    const decalC = (e, side, expr, col, thr = '1.15', em = '0.0') => decals.push(`{ vec3 q=frameQ(lp, ${v3(e.p)}, ${v3(e.t)}, ${v3(e.b)}, ${v3(e.n)})*${f4(ES)}; float sd=1e3; float s=${side.toFixed(1)}; ${expr} if(sd<${thr} && q.z>-4.0) { col=${col}; kd=0.2; em=${em}; } }`);
    const decal2 = (e, side, expr) => decals.push(`{ vec3 q=frameQ(lp, ${v3(e.p)}, ${v3(e.t)}, ${v3(e.b)}, ${v3(e.n)})*${f4(ES)}; float sd=1e3; float s=${side.toFixed(1)}; ${expr} if(sd<1.15 && q.z>-4.0) { col=uInk; kd=0.15; } }`);
    eyes.forEach((e, i) => {
      const side = i ? 1 : -1;
      switch (RND && a.face === 'red' ? 'derp' : a.face) {  // まるほむは元の「ちぐはぐ」の目
        case 'derp': if (side < 0) eyeWhite(e, 5.4, 6.2, -1.9, -1.9, 2.4); else eyeWhite({ ...e, p: add(e.p, e.b, -1.4 / ES) }, 3.6, 4, 1.5, 1.2, 1.6); break;
        case 'deadpan': eyeWhite(e, 5, 4.6, 0, 1.6, 2.3, -0.02); break;
        case 'smug': eyeWhite(e, 4.8, 4.2, 2.5, 1.1, 2.1, 0.02);
          if (side > 0) decal2(e, side, `sd=seg2(q.xy, vec2(-4.5,7.0), vec2(0.5,8.6)); sd=min(sd,seg2(q.xy, vec2(0.5,8.6), vec2(5.0,8.0)));`); break;
        case 'wide': eyeWhite(e, 5.6, 6, 0, 0, 1.3); break;
        case 'red': { const rd = mat('#e0303a', 0, 'em=.35;'); part(`sdEll(frameQ(p, ${v3(add(e.p, e.n, -.01))}, ${v3(e.t)}, ${v3(e.b)}, ${v3(e.n)}), vec3(.072,.088*uBlink,.05))`, rd); break; }
        case 'dot': part(`sdEll(frameQ(p, ${v3(add(e.p, e.n, .0))}, ${v3(e.t)}, ${v3(e.b)}, ${v3(e.n)}), vec3(.075,.075*uBlink,.05))`, PUP); break;
        case 'l_star': decalC(e, side, `sd=length(q.xy)-4.7;`, 'mix(vec3(.02,.05,.26),vec3(.004,.008,.05),clamp(length(q.xy)/4.7,0.,1.))', '.0', '.35');
          decalC(e, side, `{ vec2 u=abs(q.xy-vec2(0.,.1)); sd=sqrt(u.x)+sqrt(u.y)-1.92; }`, 'mix(vec3(1.,.98,.85),vec3(1.,.62,.08),clamp(length(q.xy)/3.4,0.,1.))*(1.0+.2*sin(uT*2.6))', '.0', '1.0');
          decalC(e, side, `sd=length(q.xy-vec2(2.3,2.4))-.62;`, 'vec3(1.)', '.0', '1.0'); break;
        case 'l_rest': decal2(e, side, `{ vec2 u=q.xy-vec2(0.,2.2); sd=u.y<-1.3?abs(length(u)-3.5)+.42:1e3; vec2 d=vec2(s*.94,-.34); sd=min(sd, seg2(u,d*3.5,d*4.9)+.55); d=vec2(s*.72,-.69); sd=min(sd, seg2(u,d*3.5,d*4.8)+.6); }`); break;
        case 'l_halo': decalC(e, side, `sd=length(q.xy)-4.9;`, 'mix(vec3(1.,.97,.86),vec3(.95,.42,.02),smoothstep(1.4,4.6,length(q.xy)))*(.92+.16*sin(atan(q.y,q.x)*16.0)*step(2.0,length(q.xy)))', '.0', '1.0');
          decalC(e, side, `sd=abs(length(q.xy)-4.9)-.42;`, 'vec3(.30,.10,.01)', '.0', '.2'); decalC(e, side, `sd=(length(q.xy/vec2(.75,2.6))-1.0)*.75;`, 'vec3(.20,.04,.0)', '.0', '.6'); decalC(e, side, `sd=length(q.xy-vec2(1.7,2.1))-.75;`, 'vec3(1.)', '.0', '1.0'); break;
        case 'd_evil': decalC(e, side, `sd=max(length(q.xy-vec2(s*.5,-2.3+s*q.x*.16))-5.1,length(q.xy-vec2(s*.5,2.3+s*q.x*.16))-5.1);`, 'vec3(.006,.002,.01)', '.75', '.6');
          decalC(e, side, `sd=max(length(q.xy-vec2(s*.5,-2.3+s*q.x*.16))-5.1,length(q.xy-vec2(s*.5,2.3+s*q.x*.16))-5.1);`, 'mix(vec3(.95,.3,1.),vec3(.28,.02,.75),clamp(length(q.xy)/4.6,0.,1.))*(1.1+.25*sin(uT*2.4))', '0.0', '1.0');
          decalC(e, side, `sd=(length((q.xy-vec2(s*.5,0.))/vec2(.8,2.5))-1.0)*.8;`, 'vec3(.004)', '0.0', '1.0'); break;
        case 'd_hollow': decals.push(`{ vec3 q=frameQ(lp, ${v3(e.p)}, ${v3(e.t)}, ${v3(e.b)}, ${v3(e.n)})*${f4(ES)}; float s=${side.toFixed(1)}; if(q.z>-6.0){
            vec2 u=mat2(.95,${f4(side * .3)},${f4(-side * .3)},.95)*q.xy; float r=length((u-vec2(0.,-.2))/vec2(3.7,u.y>-.2?3.0:4.4)); float a=atan(u.y,u.x);
            float cr=0.0; for(int k=0;k<4;k++){ float b=float(k)*1.75+.5+s*.4+.22*sin(r*5.0+float(k)*2.0); float da=abs(mod(a-b+3.14159,6.28318)-3.14159); cr=max(cr, smoothstep(.13,.03,da*r)*smoothstep(1.95,1.0,r)); }
            float k=max(smoothstep(1.12,.72,r), cr*.8); col=mix(col, vec3(.004,.002,.006), k); kd=mix(kd,.1,k);
            float g=length(u*vec2(.8,1.15)); float fl=.85+.15*sin(uT*7.0+s)+.1*sin(uT*2.3); float h=exp(-g*g*.42)*fl, c=smoothstep(1.15,.55,g);
            col+=vec3(1.,.03,.02)*h*.9; col=mix(col, vec3(1.,.62,.42), c); em=clamp(max(em,h+c)+k*.35,0.,1.); } }`); break;
        case 'f_tall': part(`sdEll(frameQ(p, ${v3(add(e.p, e.n, .0))}, ${v3(e.t)}, ${v3(e.b)}, ${v3(e.n)}), vec3(${f4(2.6 / ES)},${f4(4.6 / ES)}*uBlink,${f4(2.2 / ES)}))`, PUP); break;
        case 'f_ring': decal2(e, side, `sd=min(abs(length(q.xy)-3.1)+.15, length(q.xy)-.2);`); break;
        case 'f_angry': decal2(e, side, `sd=max((length(q.xy/vec2(4.4,3.6))-1.0)*3.6, q.y-(.8+.65*s*q.x)); sd=min(sd, seg2(q.xy, vec2(-s*4.8,2.6), vec2(s*4.6,6.2))-.4);`); break;
        case 'f_flat': decal2(e, side, `sd=length(max(abs(q.xy)-vec2(2.4,1.2),0.))-.6;`); break;
        case 'f_big': decal2(e, side, `sd=abs(length(q.xy)-3.3)+.1;`); break;
        case 'f_glasses': decal2(e, side, `sd=min(min(abs(length(q.xy)-6.2)-.25, length(q.xy)-1.5), min(seg2(q.xy, vec2(-s*6.3,1.0), vec2(-s*9.8,1.4)), seg2(q.xy, vec2(s*6.2,1.4), vec2(s*8.8,2.2))));`); break;
        case 'f_hero': {
          const L = `vec2 r=mat2(cos(s*.45),-sin(s*.45),sin(s*.45),cos(s*.45))*(q.xy-vec2(s*.6,.4)); float ls=max((length(r/vec2(5.4,3.2))-1.0)*3.2, -r.y*1.6-q.y*.0-2.2);`;
          decalC(e, side, L + `sd=ls;`, 'uInk', '1.0'); decalC(e, side, L + `sd=ls+.9;`, 'vec3(1.)', '0.0', '.3'); break; }
        case 'f_line': decal2(e, side, `sd=seg2(q.xy, vec2(-3.0,0.), vec2(3.0,0.))-.1;`); break;
        case 'f_sad': decal2(e, side, `vec2 r=mat2(cos(-s*.5),-sin(-s*.5),sin(-s*.5),cos(-s*.5))*q.xy; sd=(length(r/vec2(2.4,4.4))-1.0)*2.4;`); break;
        case 'f_33': decal2(e, side, `vec2 d1=q.xy-vec2(-.6,2.1), d2=q.xy-vec2(-.6,-2.1); sd=min(max(abs(length(d1)-2.1), -(d1.x+.2)), max(abs(length(d2)-2.1), -(d2.x+.2)));`); break;
        case 'f_dollar': decalC(e, side, `vec2 d1=q.xy-vec2(0.,1.9), d2=q.xy-vec2(0.,-1.9); float a1=abs(length(d1)-1.9); if(d1.x>0.0 && d1.y<0.0) a1=1e3; float a2=abs(length(d2)-1.9); if(d2.x<0.0 && d2.y>0.0) a2=1e3; sd=min(min(a1,a2), seg2(q.xy, vec2(0.,-5.0), vec2(0.,5.0))-.1);`, 'pow(vec3(.15,.55,.22),vec3(2.2))'); break;
        case 'f_heart': decalC(e, side, `sd=sdHeart2(q.xy/8.5+vec2(0.,.5))*8.5;`, 'pow(vec3(.95,.18,.32),vec3(2.2))', '0.3', '.35'); break;
        case 'f_star': decalC(e, side, `sd=sdStar5(q.xy, 5.0, .45);`, 'uInk', '1.0'); decalC(e, side, `sd=sdStar5(q.xy, 5.0, .45)+.9;`, 'pow(vec3(1.,.82,.2),vec3(2.2))', '0.0', '.45'); break;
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

    // ---- 顔プラス ----
    if (a.fx && a.fx !== 'none') {
      const mo = surf(0, TY.eyeY - .27, 0);
      switch (a.fx) {
        case 'fx_blush': eyes.forEach((e, i) => decalC(e, i ? 1 : -1, `sd=(length((q.xy-vec2(s*4.5,-7.2))/vec2(3.4,1.9))-1.0)*1.9;`, 'pow(vec3(1.,.55,.62),vec3(2.2))', '0.0', '.25')); break;
        case 'fx_whisker': eyes.forEach((e, i) => decal2(e, i ? 1 : -1, `for(int k=0;k<3;k++){ float y=-6.0+float(k)*1.8; sd=min(sd, seg2(q.xy, vec2(s*3.0,y), vec2(s*10.0,y+float(k-1)*1.6))); }`)); break;
        case 'fx_tongue': { const tg = mat('#ef7d93', 0, 'em=.15;'); part(`sdEll(frameQ(p, ${v3(add(add(mo.p, mo.b, -.05), mo.n, .02))}, ${v3(mo.t)}, ${v3(mo.b)}, ${v3(mo.n)}), vec3(.06,.08,.03))`, tg); decals.push(`{ vec3 q=frameQ(lp, ${v3(mo.p)}, ${v3(mo.t)}, ${v3(mo.b)}, ${v3(mo.n)}); if(abs(length((q.xy-vec2(0.,.06))*vec2(1.,1.6))-.1)<.012 && q.y<.03 && q.z>-.1) { col=uInk; kd=.2; } }`); break; }
        case 'fx_bubble': { const bb = mat('#bfe6ff', 1, 'em=.45;'); const bp = add(add(add(mo.p, mo.b, .12), mo.n, .04), mo.t, .07); part(`length(p-${v3(bp)}-${v3(mo.n)}*(.1+.06*sin(uT*1.8)))-(.08+.06*sin(uT*1.8))`, bb); break; }
        case 'l_tear': eyes.forEach((e, i) => { decalC(e, i ? 1 : -1, `{ float w=.62+.16*sin(q.y*1.3); sd=min(seg2(q.xy,vec2(s*.9,-5.0),vec2(s*1.5,-10.0))-w, length((q.xy-vec2(s*1.6,-11.6))*vec2(1.,.82))-1.45); sd=min(sd, length((q.xy-vec2(s*1.75,-15.6))*vec2(1.,.8))-.85); }`, 'vec3(.42,.15,.01)', '.42', '.4'); decalC(e, i ? 1 : -1, `{ float w=.62+.16*sin(q.y*1.3); sd=min(seg2(q.xy,vec2(s*.9,-5.0),vec2(s*1.5,-10.0))-w, length((q.xy-vec2(s*1.6,-11.6))*vec2(1.,.82))-1.45); sd=min(sd, length((q.xy-vec2(s*1.75,-15.6))*vec2(1.,.8))-.85); }`, 'mix(vec3(1.,.72,.16),vec3(.95,.40,.02),clamp((-q.y-5.0)/11.0,0.,1.))+vec3(.5,.45,.3)*smoothstep(.55,.2,length(q.xy-vec2(s*1.6-.4,-11.1)))', '.0', '.8') }); break;
        case 'l_mark': { const f = surf(0, TY.eyeY + (RND ? .30 : .285)); const c = 'mix(vec3(1.,.66,.14),vec3(.86,.30,.02),clamp(length(q.xy)/6.0,0.,1.))*(1.05+.15*sin(uT*2.2))';
          decalC(f, 1, `{ float a=atan(q.y,q.x), r=length(q.xy); float ray=max(abs(mod(a+.3927,.7854)-.3927)*r-.78*(1.0-(r-2.7)/4.1), max(2.7-r, r-(6.3+.9*cos(a*4.0)))); sd=min(abs(r-1.75)-.38, min(length(q.xy)-.75, ray)); }`, c, '.0', '.9'); break; }
        case 'd_tears': eyes.forEach((e, i) => { decalC(e, i ? 1 : -1, `sd=min(seg2(q.xy,vec2(s*.6,-3.6),vec2(s*.9,-12.5))-(.75-.25*sin(q.y*.9)), min(seg2(q.xy,vec2(-s*1.7,-4.0),vec2(-s*1.8,-8.0+s*1.5))-.5, length((q.xy-vec2(s*.9,-13.2))*vec2(1.,.8))-1.25));`, 'mix(vec3(.55,.0,.02),vec3(.22,.0,.01),clamp(-q.y/14.0,0.,1.))', '0.0', '.35') }); break;
        case 'd_stitch': decals.push(`{ vec3 q=frameQ(lp, ${v3(mo.p)}, ${v3(mo.t)}, ${v3(mo.b)}, ${v3(mo.n)})*${f4(ES)}; float y=q.y+.05*q.x*q.x*.6; float sd=max(abs(y),abs(q.x)-7.5)-.42; for(int k=0;k<6;k++){ float x=-6.25+float(k)*2.5; sd=min(sd, seg2(vec2(q.x,y),vec2(x-.35,-1.7),vec2(x+.35,1.7))-.4); } if(sd<0.0&&q.z>-6.0){ col=uInk; kd=.2; } }
          { vec3 q=frameQ(lp, ${v3(eyes[1].p)}, ${v3(eyes[1].t)}, ${v3(eyes[1].b)}, ${v3(eyes[1].n)})*${f4(ES)}; vec2 u=mat2(.86,-.5,.5,.86)*(q.xy-vec2(1.5,7.5)); float sd=max(abs(u.y),abs(u.x)-4.6)-.36; for(int k=0;k<4;k++){ float x=-3.4+float(k)*2.3; sd=min(sd, seg2(u,vec2(x,-1.4),vec2(x,1.4))-.36); } if(sd<0.0&&q.z>-6.0){ col=uInk; kd=.2; } }`); break;
        case 'fx_chalk': { // チョークまみれ：白い手形とこすれた粉
          decals.push(`{ vec3 q=lp; float n1=vn(q*9.0), n2=vn(q*31.0); float k=smoothstep(.74,.8,n1+.25*n2)*.85; vec2 h=vec2(atan(q.x,q.z)*.9-.55, q.y-.1); float hp=length(h*vec2(1.,1.2))-.13; for(int i=0;i<4;i++){ vec2 fo=h-vec2(-.1+float(i)*.065,.17+.02*float(i==1||i==2)); hp=min(hp,length(fo*vec2(1.6,1.))-.035); } k=max(k, smoothstep(.01,-.01,hp)*.92); col=mix(col, vec3(.96,.96,.95), k); kd=mix(kd,1.,k); }`);
          eyes.forEach((e, i) => decalC(e, i ? 1 : -1, `sd=(length((q.xy-vec2(s*3.0,-7.5))/vec2(5.0,1.6))-1.0)*1.6+ .6*sin(q.x*2.0);`, 'vec3(.93)', '0.0', '.05')); break; }
        case 'fx_zzz': {
          const zm = mat('#cfd8ff', 0, 'em=.5;'), top = RND ? 1.15 : 1.15;
          const Zs = [0, 1, 2].map(k => { const ph = `fract(uT*.35+${k}.0/3.0)`, sc = `(.08+.08*${ph})`, c = `vec3(.55+.25*${ph},${f4(top)}+.7*${ph},.1)`;
            const q = `((p-${c})/${sc})`;
            return `(min(min(sdCap(${q},vec3(-1.,1.,0.),vec3(1.,1.,0.),.22), sdCap(${q},vec3(1.,1.,0.),vec3(-1.,-1.,0.),.22)), sdCap(${q},vec3(-1.,-1.,0.),vec3(1.,-1.,0.),.22))*${sc}+.04*step(.85,${ph}))` });
          part(Zs.reduce((x, y) => `min(${x},${y})`), zm); break; }
      }
    }

    // ---- 体（岩）＋手足 ----
    part(RND ? `smin(smin(body(p), limbs(p), .1), ${a.acc === 'cape' || (a.back && a.back !== 'none') ? '1e3' : 'length(p-vec3(0.,-.55,-.9))-.17'}, .06)` : `min(body(p), limbs(p))`, BODY);

    SEC = 'H';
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
      case 'l_laurel': { // 黄金の月桂冠：左右から額へ向かう葉
        const g = hm('#d9a93a', 2, 'col*=.85+.25*vn(lp*18.0);');
        fns.push(`float laurel(vec3 p){ float b=length(p-vec3(0.,.95,0.))-.85; if(b>.2) return b; float sx=sign(p.x), a=atan(abs(p.x),p.z); float d=max(sdTor(p-vec3(0.,.95+.10*(1.-a/3.14),0.),vec2(.57,.022)), .16-a);
  float st=.30; for(int j=0;j<2;j++){ float i=clamp(floor((a-.16)/st+.5)+float(j)-.5>0.?floor((a-.16)/st)+float(j):0., 0., 9.); for(int k=0;k<2;k++){ float t=i*st+.27+float(k)*.13; vec2 c=vec2(sin(t),cos(t)); vec3 o=vec3(c.x*.585,.95+.10*(1.-t/3.14),c.y*.585); vec3 q=vec3(abs(p.x),p.yz)-o; vec3 T=vec3(-c.y,0.,c.x), N=vec3(c.x,0.,c.y); vec3 l=vec3(dot(q,T),q.y,dot(q,N)); float up=k==0?.78:-.55; l.xy=mat2(cos(up),-sin(up),sin(up),cos(up))*l.xy; l.x-=.125; l.z-=.035+.8*l.y*l.y+.35*l.x*l.x; float w=.062*(1.0-pow(abs(l.x)/.15,2.0)); d=min(d, max(max(abs(l.y)-w, abs(l.x)-.15), abs(l.z)-.013+.006*smoothstep(.012,.0,abs(l.y)))*.8); } } return d*.75; }`);
        hpart('laurel(p)', g); hpart(`sdEll(p-vec3(0.,1.06,.60), vec3(.05,.05,.04))`, hm('#ff9a2a', 1, 'em=.6;')); break; }
      case 'l_sunpin': { // 日輪の髪飾り
        const Fq = `((p-vec3(.34,${RND ? '1.10' : '1.0'},.38))/1.15)`, r = `vec3(mat2(.9,.43,-.43,.9)*vec2((${Fq}).x,(${Fq}).y),(${Fq}).z)`, q = `vec3((${r}).x,(${r}).y,(${r}).z+.55*(${r}).x-.1*(${r}).y)`;
        fns.push(`float sunpin(vec3 q){ float a=atan(q.y,q.x), r=length(q.xy); float m=abs(mod(a+.2618,.5236)-.2618), al=step(.5,fract(floor((a+.2618)/.5236)*.5)); float R=mix(.30,.235,al); float ray=max(m*r-.055*(1.0-(r-.12)/(R-.12)), max(.11-r,r-R)); return min(max(ray,abs(q.z)-.022), length(vec2(r-.125,q.z))-.026)*.8; }`);
        hpart(`sunpin(${q})*1.15`, hm('#e9b13c', 2)); hpart(`sdEll(${q}, vec3(.108,.108,.06))*1.15`, hm('#ff7a1c', 1, 'col=mix(vec3(1.,.62,.12),vec3(.85,.14,.01),pow(1.0-clamp(n.z,0.,1.),.8)); em=.6;')); break; }
      case 'l_halo': { // 天使の輪
        const g = hm('#ffe9a0', 0, 'col=mix(vec3(1.,.72,.22),vec3(1.2,1.12,.85),clamp(n.y*.5+.6,0.,1.)); em=1.0;'), y = RND ? 1.42 : 1.5, H = `vec3(p.x,mat2(.97,.24,-.24,.97)*(p.yz-vec2(${y}+.035*sin(uT*1.9),-.03)))`;
        hpart(`sdTor(${H}, vec2(.43,.052))`, g); hpart(`sdTor(${H}, vec2(.55,.012))`, g);
        if (!AURA) { AURA = true; AUC = ['vec3(.6,.32,.03)', 'vec3(1.,.8,.35)']; AUK = .9; AUP = [3.0, .06, 13.0, 1.0]; AUW = '(.35+.6*fl)'; fns.push(`float auraD(vec3 q){ vec3 p=(q-vec3(0.,${f4(HOFF)},0.))/${f4(HSC)}; return sdTor(${H}, vec2(.43,.05))*${f4(HSC)}; }`) } break; }
      case 'l_starcrown': { // 巡る星の冠：大小の星が頭のまわりを回る
        const g = hm('#ffd45a', 0, 'col=mix(vec3(1.,.52,.06),vec3(1.1,.95,.55),clamp(n.z*.4+n.y*.5+.45,0.,1.)); em=.72;'), w = hm('#e9b13c', 2);
        const st = Array.from({ length: 7 }, (_, i) => { const A = `(uT*.5+${f4(i * 2 * Math.PI / 7)})`, z = i % 2 ? .1 : .15, c = `vec3(.66*sin(${A}),${f4(RND ? 1.02 : 1.12)}+.05*sin(uT*1.6+${f4(i * 1.9)}),.66*cos(${A}))`; return `star3(vec3(cos(${A})*(p-${c}).x-sin(${A})*(p-${c}).z,(p-${c}).y,sin(${A})*(p-${c}).x+cos(${A})*(p-${c}).z), ${z})` });
        fns.push(`float star3(vec3 q, float r){ float d=sdStar5(q.xy, r, .46); return max(d, abs(q.z)-.045*(1.0-clamp(length(q.xy)/r,0.,1.))-.008)*.75; }`);
        hpart(st.reduce((x, y) => `min(${x},${y})`), g); hpart(`length(vec2(length(p.xz)-.66,p.y-${f4(RND ? 1.02 : 1.12)}))-.011`, w); break; }
      case 'l_suncrown': { // 太陽の冠：額の太陽と、放射状に伸びる光条
        const g = hm('#e6ac34', 2, 'col*=.8+.4*vn(lp*20.0);'), gm = hm('#ff8a1c', 1, 'col=mix(vec3(1.2,.85,.35),vec3(.95,.22,.01),pow(1.0-clamp(n.z,0.,1.),.7)); em=.85;'), wh = hm('#fff3d0', 0, 'em=.75;');
        const sp = Array.from({ length: 13 }, (_, i) => { const q = (i - 6) * 26 * R, h = [.2, .3, .24, .36, .3, .46, .34, .46, .3, .36, .24, .3, .2][i] * .62; return `sdCone(vec3(mat2(${f4(Math.cos(q))},${f4(Math.sin(q))},${f4(-Math.sin(q))},${f4(Math.cos(q))})*(p.xz),p.y).xzy*vec3(1.3,1.,1.9)-vec3(0.,${f4(1.08 + h)},1.02+.55*(p.y-1.08)), ${f4(h)}, ${i % 2 ? '.075' : '.05'}, .003)*.42` }).reduce((x, y) => `min(${x},${y})`);
        fns.push(`float sunF(vec3 q){ float a=atan(q.y,q.x)+uT*.12, r=length(q.xy), id=floor(a/.3927), m=abs(fract(a/.3927)-.5)*.3927; float R=.24+.10*step(.5,fract(id*.5)); m=abs(m-.0+.03*sin(r*40.0)*step(.5,fract(id*.5+.5))); return max(min(max(m*r-.052*(1.0-(r-.13)/(R-.13)), max(.12-r,r-R)), abs(r-.15)-.022), abs(q.z)-.02)*.6; }`);
        hpart(`min(max(abs(length(p.xz)-.545)-.045, abs(p.y-1.0)-.075), min(max(abs(length(p.xz)-.545)-.065, abs(p.y-.92)-.022), max(abs(length(p.xz)-.545)-.065, abs(p.y-1.08)-.022)))`, g);
        hpart(sp, g); hpart('sunF(p-vec3(0.,1.12,.65))', g); hpart(`sdEll(p-vec3(0.,1.12,.65), vec3(.122,.122,.075))`, gm);
        hpart([-64, -38, 38, 64, 100, -100].map(q => `pe(p-vec3(${f4(.58 * Math.sin(q * R))},1.0,${f4(.58 * Math.cos(q * R))}),vec3(.045))`).reduce((x, y) => `min(${x},${y})`), wh);
        break; }
      case 'd_candle': { // 蝋燭：黒い燭台に、溶けたロウソクと紫の火
        const ir = hm('#2a2730', 2), wx = hm('#e6dcc8', 0, 'col*=.92+.12*vn(lp*14.0); em=.08;'), fl = hm('#b070ff', 0, 'col=mix(vec3(.95,.85,1.),vec3(.35,.06,.95),smoothstep(.0,.16,length(lp.xz)+max(0.,fract(lp.y)*.0))); em=1.0;');
        const C3 = [[0, 1.27, 0, .17, .3], [-.36, 1.12, .06, .13, .17], [.35, 1.16, .02, .13, .21]];
        hpart(`min(sdCyl(p-vec3(0.,.95,0.), .56, .035, .02), sdCyl(p-vec3(0.,.9,0.), .3, .06, .02))`, ir);
        hpart(C3.map(([x, y, z, r, h]) => `smin(sdConeS(p-vec3(${f4(x)},${f4(y)},${f4(z)}), ${f4(h)}, ${f4(r)}, ${f4(r * .88)}), min(sdCap(p,vec3(${f4(x + r * .8)},${f4(y + h)},${f4(z + r * .5)}),vec3(${f4(x + r * .85)},${f4(y - h * .2)},${f4(z + r * .55)}),.035), sdCap(p,vec3(${f4(x - r * .6)},${f4(y + h)},${f4(z + r * .75)}),vec3(${f4(x - r * .65)},${f4(y - h * .5)},${f4(z + r * .8)}),.03)), .04)`).reduce((x, y) => `min(${x},${y})`), wx);
        hpart(C3.map(([x, y, z, r, h], i) => { const q = `(p-vec3(${f4(x)}+.03*sin(uT*5.0+${i}.0+p.y*6.0),${f4(y + h + .15)},${z}))`; return `sdEll(${q}*vec3(1.,1.0,1.), vec3(.062-.04*clamp((${q}).y*5.0,-1.,1.)*.6,.14,.06))` }).reduce((x, y) => `min(${x},${y})`), fl); break; }
      case 'd_batclip': { // 蝙蝠の髪飾り
        const b = hm('#241c30', 0), m = hm('#4a2c6a', 0), r = hm('#ff2a44', 0, 'em=1.0;'), Fq = `((p-vec3(.3,${RND ? '1.12' : '1.02'},.34))/1.35)`;
        const fq = `vec3(mat2(.94,.34,-.34,.94)*(${Fq}).xy,(${Fq}).z)`, ax = `vec2(abs((${fq}).x),(${fq}).y)`;
        hpart(`max(sdEll(vec3(${ax}-vec2(.3,.05),(${fq}).z+.25*abs((${fq}).x)-.05), vec3(.36,.24,.035)), -min(min(length(${ax}-vec2(.17,-.23))-.13, length(${ax}-vec2(.42,-.2))-.13), length(${ax}-vec2(.36,.36))-.13))*1.3`, m);
        hpart(`min(sdEll(${fq}, vec3(.105,.14,.1)), sdConeS(vec3(${ax}-vec2(.055,.16),(${fq}).z), .07, .045, .004))*1.3`, b);
        hpart(`(length(vec3(${ax}-vec2(.042,.04),(${fq}).z-.092))-.024)*1.3`, r); break; }
      case 'd_crown': { // 夜帝の冠：黒鉄のとげと、宙に浮く魔石
        const g = hm('#6a6478', 4), gm = hm('#a44bff', 1, 'col*=.8+.5*pow(.5+.5*sin(uT*2.0),2.0); em=.75;'), gd = hm('#c9a45c', 2);
        const sp = Array.from({ length: 9 }, (_, i) => { const q = i * 40, h = [.4, .22, .3, .2, .26, .26, .2, .3, .22][i]; return `sdCone(vec3(mat2(${f4(Math.cos(q * R))},${f4(Math.sin(q * R))},${f4(-Math.sin(q * R))},${f4(Math.cos(q * R))})*(p.xz),p.y).xzy*vec3(1.6,1.,1.)-vec3(0.,${f4(1.1 + h)},${f4(.52)}+.35*max(p.y-1.1,0.)*max(p.y-1.1,0.)), ${f4(h)}, .13, .004)*.45` }).reduce((x, y) => `min(${x},${y})`);
        hpart(`min(max(abs(length(p.xz)-.52)-.055, abs(p.y-1.02)-.1), ${sp})`, g);
        hpart(`min(max(abs(length(p.xz)-.52)-.075, abs(p.y-.93)-.025), max(abs(length(p.xz)-.52)-.075, abs(p.y-1.12)-.022))`, gd);
        hpart(`min(pe(p-vec3(0.,1.04,.58),vec3(.085,.1,.06)), min(pe(p-vec3(.41,1.04,.41),vec3(.055)), pe(p-vec3(-.41,1.04,.41),vec3(.055))))`, gm);
        hpart(`(abs(p.x)*1.5+abs(p.y-1.66-.04*sin(uT*1.8))*.85+abs(p.z)*1.5-.2)*.5`, gm); break; }
      case 'd_hood': { // 影の頭巾：深くかぶった布。中は影で、目だけが光る
        const cy = TY.eyeY + (RND ? -.02 : -.06), ox = RND ? .56 : .43, oy = RND ? .36 : .36, y0 = RND ? -.42 : .02, tY = RND ? 1.06 : 1.36;
        fns.push(`float hoodO(vec3 p){ float y=(p.y-(${g4(cy)})); float yy=y>0.?y*(.66+.75*min(abs(p.x)*1.6,1.)):y*1.02; return (length(vec2(p.x,yy)/vec2(${ox},${oy}))-1.0)*${g4(oy)}; }
float hoodD(vec3 p){ float e=egg(p); if(e>.75) return e-.5; float o=p.z>0.?hoodO(p):1.0; float a=atan(p.x,p.z), lw=smoothstep(${g4(y0 + .5)},${g4(y0)},p.y);
  float fold=.022*sin(a*9.0+p.y*3.0+1.2*sin(p.y*5.0))+.012*sin(a*17.0-p.y*7.0); float ring=.022*sin(o*34.0)*smoothstep(.42,.1,o)*smoothstep(-.02,.08,o);
  float k=.115+.16*lw*lw+fold*(.35+1.3*lw)+ring+.15*exp(-o*o*70.0)*step(-.2,p.z);
  float d=max(abs(e-k*.62)-k*.38-.004, ${g4(y0)}+.05*sin(a*7.0+1.0)+.09*vn(vec3(a*7.0,0.,2.0))-p.y);
  d=smin(d, sdRC(p,vec3(0.,${g4(tY - .2)},-.18),vec3(.05,${g4(tY + .13)},-.5),.3,.09)+.012*sin(p.y*22.0+p.x*6.0), .16);
  d=smin(d, sdRC(p,vec3(.05,${g4(tY + .13)},-.5),vec3(.14,${g4(tY - .16)},-.86),.09,.02), .08);
  return max(d, p.z>0.?-o:-1.0)*.55; }`);
        const h = mat('#17131f', 0, `{ float w=vn(lp*vec3(70.0,150.0,70.0))*.5+vn(lp*26.0)*.5; col=pow(vec3(.115,.10,.155),vec3(2.2))*(.55+.95*w); col+=pow(vec3(.33,.28,.47),vec3(2.2))*pow(1.0-abs(n.z),2.6)*.8; float o=lp.z>0.?hoodO(lp):1.0; float st=smoothstep(.012,.004,abs(o-.075)); float dash=smoothstep(.1,.3,abs(fract(atan(lp.x,lp.y-(${g4(cy)}))*9.0)-.5)); col=mix(col,pow(vec3(.52,.44,.68),vec3(2.2)),st*dash*.75); if(o<.03) col*=.35; kd=.95; }`);
        part('hoodD(p)', h);
        // 中の影（体の色に関係なく暗く落とす。目はそのあとに描かれるので光って見える）
        decals.unshift(`{ float o=lp.z>0.?hoodO(lp):1.0; if(lp.y>${g4(y0 + .02)}){ float sh=lp.z>0.?smoothstep(-${g4(oy * 1.02)},-.05,o):1.0; float lo=smoothstep(${g4(cy - oy * .3)},${g4(cy - oy * 1.05)},lp.y); col=mix(col*.018+vec3(.0012,.0008,.002), col*.006, sh)*(1.0-.0*lo); kd=.12; em=.72; } }`);
        break; }
      case 'halo': { const g = hm('#ffe27a', 3); hpart(`sdTorP(p-vec3(0.,1.48+.03*sin(uT*2.0),0.), vec2(.46,.055))`, g); break; }
    }

    SEC = 'h';
    // ---- アクセ ----
    let capeCode = false;
    switch (a.acc) {
      case 'scarf': {
        const s = mat('#e8434b', 0, `col*=0.85+0.15*step(0.5,fract(lp.x*6.0+lp.y*2.0));`);
        if (STAR) { part(`sdTorP(vec3(p.x, (p.y+.27)*1.3, p.z/.82), vec2(.82,.12))*.75`, s); part(`sdCap(p, vec3(.34,-.30,.66), vec3(.42,-.70,.64), .085)`, s) }
        else if (RND) { part(`sdTorP(vec3(p.x, (p.y+.4)*1.3, p.z/.92), vec2(.94,.13))*.75`, s); part(`sdCap(p, vec3(.42,-.42,.78), vec3(.5,-.92,.72), .1)`, s) }
        else { part(`sdTorP(vec3(p.x, (p.y-.1)*1.3, p.z/.9), vec2(.85,.12))*.75`, s); part(`sdCap(p, vec3(.38,.06,.68), vec3(.46,-.38,.68), .09)`, s) } break;
      }
      case 'bow': {
        const b = mat('#3a6fd8', 1), e = surf(0, STAR ? -.24 : RND ? -.678 : -.1, .06);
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
        const my = STAR ? -.045 : RND ? -.05 : .42, a1 = surf(-10, my, .03), a2 = surf(10, my, .03);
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
      case 'santa': { // サンタ帽：先が横に垂れた赤い帽子・白いふち・ぽんぽん
        const r = hm('#c9232f', 0, `col*=.9+.12*vn(lp*50.0);`), w = hm('#f6f3ee', 0, `col*=.88+.14*vn(lp*90.0); em=.08;`);
        hpart(`max(hb(p)-.1, .52-p.y)`, r);
        hpart(`sdCone(vec3(p.x+.42*pow(clamp((p.y-.95)/.75,0.,1.),2.0), p.y-1.32, p.z), .5, .5, .03)*.75`, r);
        hpart(`max(max(hb(p)-.17, .42-p.y), p.y-.64)`, w);
        hpart(`${EL}(p-vec3(-.47,1.8,0.),vec3(.16))`, w); break; }
      case 'antler': { // トナカイの角カチューシャ
        const ah = hm('#7a4e2c', 0, `col*=.85+.2*vn(lp*60.0);`), bd = hm('#3a2a1c');
        hpart(`max(max(hb(p)-.05, .74-p.y), p.y-.86)`, bd);
        const ant = sg => `min(min(sdCap(p, vec3(${sg * .42},.95,0.), vec3(${sg * .62},1.55,0.), .055), sdCap(p, vec3(${sg * .52},1.25,0.), vec3(${sg * .82},1.42,.05), .04)), min(sdCap(p, vec3(${sg * .58},1.45,0.), vec3(${sg * .46},1.72,.02), .035), sdCap(p, vec3(${sg * .62},1.55,0.), vec3(${sg * .78},1.75,-.02), .03)))`;
        hpart(`min(${ant(-1)}, ${ant(1)})`, ah); break; }
      case 'holly': { // ヒイラギの髪かざり：とげのある葉っぱと赤い実
        const lf = hm('#1f7a3a', 1, `col*=.8+.25*vn(lp*40.0);`), be = hm('#e3202c', 1, 'em=.15;');
        const e = hsurf(-35, .88, .05);
        hpart(`min(pe(frameQ(p, ${v3(add(e.p, e.t, .12))}, ${v3(e.t)}, ${v3(e.b)}, ${v3(e.n)}), vec3(.2,.08,.025))-.012*sin(atan(p.y,p.x)*40.0), pe(frameQ(p, ${v3(add(add(e.p, e.t, -.1), e.b, .08))}, ${v3(e.b)}, ${v3(e.t)}, ${v3(e.n)}), vec3(.19,.08,.025)))`, lf);
        hpart(`min(min(pe(p-${v3(add(e.p, e.n, .06))},vec3(.06)), pe(p-${v3(add(add(e.p, e.n, .05), e.t, .09))},vec3(.055))), pe(p-${v3(add(add(e.p, e.n, .05), e.b, -.08))},vec3(.055)))`, be); break; }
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
      case 'cowboy': { // カウボーイ帽：へこんだ山と、両わきが反りあがったつば
        const b = hm('#8a5a34', 0, `col*=.88+.2*vn(lp*40.0);`), bd = hm('#3b2618');
        hpart(`max(smin(max(hb(p)-.1, .55-p.y), ${EH('0.,1.0,0.', '.37,.32,.33')}, .12), -${EH('0.,1.34,0.', '.07,.12,.36')})`, b);
        hpart(`max(max(hb(p)-.115, .6-p.y), p.y-.72)`, bd);
        hpart(`max((length(p.xz/vec2(.95,.82))-1.0)*.6, abs(p.y-(.6+1.3*pow(max(abs(p.x)-.42,0.),2.0)-.03*p.z))-.035)*.7`, b); break; }
      case 'horns': { // あくまのツノ
        const r = hm('#b8222a', 1);
        for (const sg of [-1, 1]) {
          const e = hsurf(sg * 30, .9, 0), Fq = `frameQ(p, ${v3(e.p)}, ${v3(e.t)}, ${v3(e.n)}, ${v3(e.b)})`;
          hpart(`${CN}(vec3((${Fq}).x-(${sg}.0)*.6*((${Fq}).y)*((${Fq}).y), (${Fq}).y-.2, (${Fq}).z), .28, .12, .012)`, r);
        } break; }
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
    SEC = 'c'; SHIRT = TALL && !['d_armor', 'd_robe', 'l_paladin', 'l_vest'].includes(a.cloth);
    const PAL = a.cloth === 'l_paladin', VST = a.cloth === 'l_vest';
    // ---- 服（体にぴったり沿う布） ----
    const Z = STAR ? { y0: -1.0, y1: -.17, tail: -.45, wing: .10, pack: -.35 } : RND ? { y0: -1.12, y1: -.24, tail: -.62, wing: -.12, pack: -.5 } : { y0: -.93, y1: .34, tail: -.55, wing: .32, pack: -.12 };
    const SH = (k, y0 = Z.y0, y1 = Z.y1) => TALL ? `max(max(shirt${SEC}(p)-${k}, (${f4(y0)})-p.y), p.y-(${f4(y1 >= Z.y1 ? y1 + .11 : y1)}))` : `max(max(body0(p)-${k}, (${f4(y0)})-p.y), p.y-(${f4(y1)}))`;
    const top = Z.y1;
    switch (a.cloth) {
      case 'simple': { const c = mat(COLS[a.cc] || '#f6f3ec'); part(SH('.035'), c); break; }
      case 'c_hold': { // ホールド柄の服：黒地にカラフルなホールド模様
        const c = mat('#26232b', 0, `{ vec3 q=lp*4.2; vec3 cl=floor(q); float h=hash(cl); vec3 f=fract(q)-.5; float r=length(f*vec3(1.,1.3,1.)); float sp=smoothstep(.33,.3,r+.06*sin(atan(f.y,f.x)*3.0+h*20.0)); vec3 k=h<.2?vec3(.95,.25,.45):h<.4?vec3(.98,.78,.2):h<.6?vec3(.25,.75,.45):h<.8?vec3(.3,.55,.95):vec3(.7,.4,.95); col=mix(col, pow(k,vec3(2.2)), sp*step(.35,h+.2)); if(r<.05 && sp>.5) col=vec3(.05); }`);
        part(SH('.035'), c); break; }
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
      case 'l_toga': { // 白のトーガ：肩からななめに掛けた布
        const cl = code => mat('#f4eee0', 0, `{ float w=vn(lp*vec3(80.0,160.0,80.0)); col*=.86+.16*w; ${code} }`);
        part(SH('.055+.012*sin(atan(p.x,p.z)*22.0+p.y*2.0)'), cl(`col*=.88+.14*sin(atan(lp.x,lp.z)*22.0+lp.y*2.0); float h=lp.y-(${g4(Z.y0)}); if(h<.14&&h>.06) { col=vec3(.62,.36,.05)*(.8+.4*vn(lp*30.0)); kind=2.0; }`));
        const DG = `(p.y-(${g4((Z.y0 + Z.y1) / 2)})-.62*p.x)`, DL = DG.replace(/p\./g, 'lp.');
        part(`max(${SH('.125+.018*sin(' + DG + '*46.0)', Z.y0, Z.y1)}, abs(${DG})-.21)*.7`, cl(`float d=${DL}; col*=.8+.24*sin(d*46.0); if(abs(abs(d)-.185)<.022){ col=vec3(.72,.42,.06); kind=2.0; }`));
        const k = surf(TALL ? 30 : 34, Z.y1 - .16, .16), F = `frameQ(p, ${v3(k.p)}, ${v3(k.t)}, ${v3(k.b)}, ${v3(k.n)})`; part(`sdEll(${F}, vec3(.095,.095,.04))`, mat('#e0a836', 2)); part(`sdEll(${F}-vec3(0.,0.,.02), vec3(.05,.05,.04))`, mat('#3a9ae0', 1, 'em=.5;')); break; }
      case 'l_vest':
      case 'd_robe': { // 黒衣：床まで届く重い布。ひだと破れたすそ、銀糸のふち
        const gy = TY.GY, top = Z.y1 - (TALL ? .24 : a.hat === 'd_hood' ? .2 : 0);
        fns.push(`float robeD(vec3 p){ float e=egg(vec3(p.x,max(p.y,${g4(RND ? -.45 : -.25)}),p.z)); if(e>1.0) return e-.6; float a=atan(p.x,p.z), u=clamp((${g4(top)}-p.y)/${g4(top - gy)},0.,1.);
  float fold=(.05*sin(a*8.0+.6*sin(p.y*3.0))+.022*sin(a*19.0+p.y*2.0)+.012*sin(a*31.0-p.y*4.0))*(.15+u*1.0);
  float sl=smoothstep(.17+.1*u,.04,abs(a)); float k=.085+.2*u*u+fold-.05*sl*u;
  float hem=${g4(gy + .02)}${VST ? '' : '+.1*pow(vn(vec3(a*9.0,1.0,4.0)),2.0)+.05*abs(sin(a*13.0))'};
  float d=max(e-k, max(hem-p.y, p.y-${g4(top + .02)}-.02*sin(a*6.0)));
  float m=max(e-(.135+.05*smoothstep(${g4(top - .1)},${g4(top - .42)},p.y)+.018*sin(a*12.0)), max(p.y-${g4(top + .06)}, ${g4(top - .36)}-.12*pow(abs(cos(a*.5)),6.0)${VST ? '' : '+.09*vn(vec3(a*10.0,2.0,7.0))'}-p.y));
  return min(d,m)*.55; }`);
        const c = mat(VST ? '#e9e4d8' : '#15111d', 0, `{ float a=atan(lp.x,lp.z), u=clamp((${g4(top)}-lp.y)/${g4(top - gy)},0.,1.); float w=vn(lp*vec3(70.0,150.0,70.0))*.5+vn(lp*24.0)*.5; ${VST ? `col=vec3(.80,.77,.70)*(.80+.3*w); col*=.8+.25*smoothstep(-.4,.9,n.y+n.z);` : `col=pow(vec3(.11,.095,.15),vec3(2.2))*(.5+1.0*w); col+=pow(vec3(.32,.27,.46),vec3(2.2))*pow(1.0-abs(n.z),2.6)*.8;`}
          vec3 sv=${VST ? 'vec3(.70,.40,.05)' : 'pow(vec3(.56,.5,.7),vec3(2.2))'}; float hy=abs(lp.y-(${g4(gy + .3)}+.02*sin(a*8.0))); float ln=max(smoothstep(.009,.003,abs(hy-.05)), smoothstep(.009,.003,abs(hy+.0-.005)));
          vec2 g=vec2(fract(a*7.0)-.5,(lp.y-${g4(gy + .3)}-.02*sin(a*8.0))/.045); float gi=hash(vec3(floor(a*7.0),2.0,5.0)); float gl=min(min(seg2(g*vec2(1.,.55),vec2(-.18,-.3),vec2(-.18+.36*step(.4,gi),.3)), seg2(g*vec2(1.,.55),vec2(.18*step(gi,.6),.3),vec2(.2,-.1))), seg2(g*vec2(1.,.55),vec2(-.18,.0),vec2(.18,.12*gi)))-.035;
          col=mix(col,sv,ln*.8*step(hy,.07)); if(gl<0.&&hy<.045){ ${VST ? 'col=vec3(.66,.36,.04); kind=2.0;' : 'col=vec3(.42,.12,1.)*(.8+.35*sin(uT*2.0+a*3.0)); em=.85;'} }
          if(lp.z>0.&&abs(a)<.035*(1.0+u)&&lp.y<${g4(top - .4)}) ${VST ? 'col=vec3(.05,.16,.42);' : 'col*=.12;'} kd=.95; }`);
        part('robeD(p)', c);
        if (TALL || a.hat === 'd_hood') break;
        const k = surf(0, top - .08, .17), gd = mat(VST ? '#e0a836' : '#9a8a6a', 2), g = mat('#6a20e0', 1, VST ? 'col=mix(vec3(1.2,.9,.4),vec3(.9,.3,.02),pow(1.0-clamp(n.z,0.,1.),.6)); em=.8;' : 'col=mix(vec3(.75,.45,1.),vec3(.16,.02,.5),pow(1.0-clamp(n.z,0.,1.),.6)); em=.7;');
        const F = `frameQ(p, ${v3(k.p)}, ${v3(k.t)}, ${v3(k.b)}, ${v3(k.n)})`;
        part(`min(length(vec2(length((${F}).xy)-.075,(${F}).z))-.016, sdTor(vec3((${F}).x,(${F}).z,(${F}).y), vec2(.075,.01)))`, gd); part(`sdEll(${F}, vec3(.06,.06,.035))`, g);
        const ch = [-1, 1].map(sg => { const a = surf(sg * 9, top - .06, .16), b = surf(sg * 34, top + .0, .17), m = surf(sg * 22, top - .1, .18); return `min(sdCap(p,${v3(a.p)},${v3(m.p)},.012),sdCap(p,${v3(m.p)},${v3(b.p)},.012))` }); part(`min(${ch[0]},${ch[1]})`, gd);
        break; }
      case 'l_paladin': // 聖騎士の鎧（形は同じ鋼板。白銀と金、青いマント）
      case 'd_armor': { // 黒騎士の鎧：曲面の鋼板を重ねる
        const ym = Z.y0 + (top - Z.y0) * (RND ? .5 : .5), H3 = (ym - Z.y0 - .02) / 3;
        const steel = `{ float g1=vn(lp*vec3(16.0,60.0,16.0)), g2=vn(lp*7.0), sc=smoothstep(.93,1.0,vn(vec3(lp.x*55.0+lp.y*18.0,lp.y*9.0,lp.z*40.0))); ${PAL ? 'col=vec3(.86,.90,1.)*(.84+.12*g1+.12*g2); kind=2.0; em=.12;' : 'col=pow(vec3(.40,.41,.47),vec3(2.2))*(.55+.35*g1+.45*g2); col+=vec3(.25)*sc*.35; kind=4.0;'} }`;
        const gold = `col=${PAL ? 'vec3(.72,.40,.05)' : 'pow(vec3(.62,.47,.24),vec3(2.2))'}*(.7+.5*vn(lp*30.0)); kind=2.0;`;
        fns.push(`float brk(vec3 p){ float a=atan(p.x,p.z); return .105+.075*exp(-abs(a)*6.0)*smoothstep(${g4(ym - .1)},${g4(ym + .25)},p.y)+.025*smoothstep(${g4(ym + .16)},${g4(ym)},p.y); }
float eggA(vec3 p){ ${TALL ? 'p.xz/=mix(.70,1.0,smoothstep(-.75,.1,p.y)); p.z/=.86;' : ''} return egg(p)${TALL ? '*.8' : ''}; }
float cuir(vec3 p){ float e=eggA(p); if(e>.6) return e-.3; float a=atan(p.x,p.z); float t=(${g4(ym)}-p.y)/${g4(H3)}, i=floor(t), fr=t-i;
  float b=max(e-brk(p), max(${g4(ym)}-.09*exp(-abs(a)*2.2)-p.y, p.y-${g4(top)}+.03*cos(a*2.0)));
  float l=max(e-(.075+.05*fr+.028*i), max(p.y-${g4(ym)}, ${g4(Z.y0 + .02)}-p.y));
  float go=max(max(abs(e-(.1+.32*max(p.y-${g4(top - .05)},0.)))-.018, ${g4(top - .06)}-p.y), p.y-${g4(top + .1)}-.05*cos(a+3.14159));
  return min(min(b,l),go)*.5; }`);
        const c = mat('#5a5c68', 4, `${steel} { float a=atan(lp.x,lp.z), e=eggA(lp); float t=(${g4(ym)}-lp.y)/${g4(H3)}, fr=fract(t); float yb=${g4(ym)}-.09*exp(-abs(a)*2.2);
          if(lp.y>${g4(top + .045)}-.03+.05*cos(a+3.14159)&&e>.09){ ${gold} }
          else if(lp.y>yb){ float ed=lp.y-yb; float v=abs(lp.y-(${g4(top - .34)}+abs(a)*.42)); if(ed<.03||(v<.012&&lp.z>0.&&abs(a)<1.1)){ ${gold} } if(abs(ed-.045)<.006||abs(v-.03)<.005) col*=.15; if(abs(abs(a)-1.45)<.012) col*=.1; if(length(vec2((abs(a)-1.3)*.8,mod(lp.y,.14)-.07))<.016){ ${gold} } }
          else { if(fr>.9){ ${gold} } else if(fr>.84||fr<.05) col*=.18; if(length(vec2((mod(a+.2,.8)-.4)*.8,(fr-.62)*${g4(H3)}))<.017){ ${gold} } } }`);
        part('cuir(p)', c);
        // 肩当て：3枚重ね＋角
        const e = surf(76, top - .03, .03); if (STAR) e.p = [.84, top + .02, .02]; const  M = `vec3(mat2(.86,.5,-.5,.86)*(vec3(abs(p.x),p.yz)-${v3(e.p)}).xy,p.z-(${g4(e.p[2])}))`;
        fns.push(`vec2 paul(vec3 p){ vec3 m=${M}; float d=length(m)-.75; if(d>.3) return vec2(d,0.); float best=1e3, id=0.; for(int i=0;i<3;i++){ float k=float(i); vec3 q=m-vec3(.045*k,-.105*k,0.); float s=sdEll(q, vec3(.27+.02*k,.235,.36+.012*k)); float c=max(abs(s)-.02, -(q.y+.0+(.03*cos(q.z*4.0)))); float tr=max(abs(s-.012)-.02, abs(q.y+.012+(.03*cos(q.z*4.0)))-.02); if(c<best){best=c;id=0.;} if(tr<best&&k>1.5){best=tr;id=1.;} }
  vec3 h=m-vec3(-.02,.2,0.); h.x-=.55*h.y*h.y; float ho=sdConeS(h-vec3(0.,.17,0.), .19, .075, .004); ${PAL ? '' : 'if(ho<best){best=ho;id=2.;}'} float rg=length(vec2(length(h.xz)-.082,h.y-.02))-.02; if(rg<best){best=rg;id=1.;} return vec2(best*.7,id); }`);
        part('paul(p).x', mat('#5a5c68', 4, `${steel} { float i=paul(lp).y; if(i>1.5){ col=pow(vec3(.2,.18,.22),vec3(2.2))*(.6+.8*vn(lp*vec3(20.0,60.0,20.0))); kind=1.0; } else if(i>.5){ ${gold} } }`));
        // 帽子をかぶっていないときは、兜もつく（目のところだけ開いた面頬。中は影）
        if (!PAL && (!a.hat || a.hat === 'none')) {
          const ey = TY.eyeY, eh = RND ? .17 : .105, ew = RND ? .62 : .43, by = top + (RND ? -.02 : .02);
          fns.push(`float helmO(vec3 p){ float x=abs(p.x), y=p.y-${g4(ey)}; float s1=max(abs(y-.10*x*x+.0)-${g4(eh)}*(1.0-.45*smoothstep(.0,${g4(ew)},x)*step(0.,-y)), x-${g4(ew)}); float s2=max(x-.05-.05*smoothstep(-.2,-.45,y), max(y, -.5-y)); return min(s1,s2); }
float helmD(vec3 p){ float e=egg(p); if(e>.8) return e-.55; float o=p.z>0.?helmO(p):1.0, x=abs(p.x), y=p.y-${g4(ey)};
  float k=.085+.05*exp(-x*26.0)*smoothstep(${g4(eh + .02)},${g4(eh + .14)},y)+.03*smoothstep(.03,.0,abs(y-${g4(eh + .1)}-.12*x)-.045)*step(-.1,p.z)+.02*smoothstep(.055,.03,o)+.05*smoothstep(-.3,-.55,y);
  float d=max(max(e-k, .02-e), max(${g4(by)}+.05*x-.1*smoothstep(.25,.0,x)*step(0.,p.z)-p.y, -o)); return d*.6; }
vec2 hornD(vec3 p){ vec3 q=vec3(abs(p.x),p.yz)-${v3(((h) => [h.p[0], h.p[1], h.p[2]])(surf(62, ey + (RND ? .5 : .33), .05)))}; float b=length(q-vec3(.25,.3,-.05))-.6; if(b>.25) return vec2(b,0.); vec3 A=vec3(-.05,-.02,0.),B=vec3(.2,.06,-.02),C=vec3(.36,.3,-.06),D=vec3(.36,.66,-.1); float d=min(sdRC(q,A,B,.125,.1),min(sdRC(q,B,C,.1,.062),sdRC(q,C,D,.062,.004))); d+=.008*sin(length(q)*52.0); float r=length(q-vec3(.0,.0,0.))-.15; return r<d?vec2(r,1.):vec2(d*.7,0.); }`);
          part('helmD(p)', mat('#5a5c68', 4, `${steel} { float x=abs(lp.x), y=lp.y-${g4(ey)}, o=lp.z>0.?helmO(lp):1.0; if(o<.032&&o>-.02){ ${gold} } else if(o<.045) col*=.15; float kl=abs(y-${g4(eh + .1)}-.12*x); if(lp.z>-.1&&kl<.05&&kl>.04) col*=.2; if(lp.z>0.&&y<-.12&&x>.12&&x<.36){ float v=length(vec2(mod(x,.075)-.037,(mod(y+.02*x,.09)-.045))); if(v<.014) col*=.03; } if(lp.z>-.1&&kl<.03&&length(vec2(mod(x+.05,.16)-.08,kl))<.016){ ${gold} } if(lp.y<${g4(by + .06)}+.05*x-.1*smoothstep(.25,.0,x)*step(0.,lp.z)){ ${gold} } }`));
          part('hornD(p).x', mat('#1c1a22', 1, `{ vec2 h=hornD(lp); if(h.y>.5){ ${steel} col*=.8; } else col=pow(vec3(.17,.155,.19),vec3(2.2))*(.5+.9*vn(lp*vec3(26.0,60.0,26.0)))+pow(vec3(.42,.40,.44),vec3(2.2))*smoothstep(${g4(ey + .75)},${g4(ey + 1.15)},lp.y)*.6; }`));
          decals.unshift(`{ if(lp.y>${g4(by - .1)}&&lp.z>0.){ col*=.012; kd=.1; em=.7; } }`);
        }
        // 胸の宝石（小さく、枠つき）
        const k = surf(0, top - .3, .175), F = `frameQ(p, ${v3(k.p)}, ${v3(k.t)}, ${v3(k.b)}, ${v3(k.n)})`, dm = r => `(abs((${F}).x)*1.5+abs((${F}).y)*.85-${r})*.5`;
        part(`max(${dm('.1')}, abs((${F}).z)-.03)`, mat('#9a7436', 2)); part(`max(${dm('.07')}, abs((${F}).z)-.05+.3*abs((${F}).x))`, mat(PAL ? '#1c7ae8' : '#c00a1c', 1, 'em=.55+.2*sin(uT*2.2);'));
        // 腰布と、背中が空いているときは破れたマント
        const rag = `col=${PAL ? 'vec3(.05,.17,.52)' : 'pow(vec3(.34,.05,.09),vec3(2.2))'}*(.5+.9*vn(lp*vec3(60.0,120.0,60.0))); col*=.55+.6*smoothstep(-.3,.6,n.z*n.z);`;
        fns.push(`float ragF(vec3 p){ float e=eggA(p); if(e>.7) return e-.4; float a=atan(p.x,p.z), u=clamp((${g4(ym)}-p.y)/${g4(ym - TY.GY)},0.,1.); float hem=${g4(TY.GY + .1)}+${PAL ? '.01' : '.13'}*pow(vn(vec3(a*22.0,3.0,1.0)),2.0)+.12*abs(a); return max(max(abs(e-(.2+.1*u+.02*sin(a*24.0)*u))-.012, abs(a)-.24-.03*u), max(hem-p.y, p.y-${g4(ym - .04)}))*.55; }`);
        part('ragF(p)', mat('#4a1018', 0, rag));
        if (!a.back || a.back === 'none') { fns.push(`float ragB(vec3 p){ float e=eggA(p); if(e>.9) return e-.6; float a=atan(p.x,-p.z), u=clamp((${g4(top + .02)}-p.y)/${g4(top - TY.GY)},0.,1.); float hem=${g4(TY.GY + .06)}+${PAL ? '.03' : '.34'}*pow(vn(vec3(a*8.0,3.0,1.0)),2.0); float k=.17+.34*u*u+(.05*sin(a*7.0+uT*1.2)+.02*sin(a*17.0))*u; return max(max(abs(e-k)-.013, abs(a)-1.25-.15*u), max(hem-p.y, p.y-${g4(top + .02)}))*.5; }`); part('ragB(p)', mat('#4a1018', 0, rag)) }
        break; }
      case 'prisoner': {
        const s = mat('#f2efe8', 0, `if(fract(lp.y*6.5)<.5) col=pow(vec3(.12,.11,.13),vec3(2.2));`), m = mat('#2a2830', 2);
        part(SH('.04'), s);
        const gy = TY.GY, b0 = TALL ? [.2, gy + .16, .1] : [RND ? .58 : .34, gy + .1, RND ? .45 : .32], ball = TALL ? [.62, gy + .19, .42] : [RND ? 1.05 : .9, gy + .19, RND ? .75 : .62]; if (TALL) SEC = 'z';
        const pts = [0, 1, 2, 3, 4].map(i => { const t = i / 4; return [b0[0] + (ball[0] - b0[0]) * t, b0[1] + (ball[1] - b0[1]) * t - Math.sin(t * Math.PI) * .06, b0[2] + (ball[2] - b0[2]) * t] });
        part(`min(length(p-${v3(ball)})-.19, ${pts.slice(0, 4).map((q, i) => `sdCap(p, ${v3(q)}, ${v3(pts[i + 1])}, .028)`).reduce((x, y) => `min(${x},${y})`)})`, m); break; }
    }
    SEC = 'b'; SHIRT = false;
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
      case 'b_cape': { // マント：肩から背中へたれさがり、すそが広がってゆれる
        const c = mat('#b8323e', 0, `col*=.88+.18*vn(lp*50.0); if(dot(n,lp)<0.0) col=pow(vec3(.5,.1,.14),vec3(2.2));`);
        const top = Z.wing + (RND ? .42 : .3), bot = Z.y0 + .05, U2 = `clamp((${f4(top)}-p.y)/${f4(top - bot)},0.,1.)`;
        const K = `(.03+.22*${U2}*${U2}+.025*${U2}*sin(atan(p.x,-p.z)*7.0+uT*1.8+p.y*2.0))`;
        part(`max(max(abs(body0(p)-${K})-.018, p.y-(${f4(top)})), max((${f4(bot)})-p.y-.03*sin(p.x*9.0+uT*2.0), p.z-.02-.12*${U2}))*.8`, c); break; }
      case 'd_coffin': { // 棺桶
        const pk = bk(Z.pack + .3, .17 + (a.cloth === 'd_robe' || a.hat === 'd_hood' ? (RND ? .2 : .1) : 0)), T3 = `${v3(pk.p)}, ${v3(pk.t)}, ${v3(pk.b)}, ${v3(pk.n)}`, w = mat('#3a2836', 0, `{ vec3 q=frameQ(lp, ${T3}); col*=.6+.6*vn(vec3(q.x*34.0,q.y*5.0,q.z*20.0)); }`), g = mat('#b98a3c', 2);
        const q = `frameQ(p, ${T3})`, wd = `(.34-.42*max((${q}).y-.24,0.)-.2*max(.24-(${q}).y,0.))`, sh = (k, z0, dz) => `max(max(abs((${q}).x)-${wd}-(${k}), abs((${q}).y)-.56-(${k}))*.85, abs((${q}).z-${z0})-${dz})`;
        part(sh('0.', '0.', '.12'), w); part(`max(${sh('.018', '.09', '.02')}, -(${sh('-.03', '.09', '.1')}))`, g);
        part(`min(sdBox(${q}-vec3(0.,.1,.13), vec3(.035,.25,.02), .008), sdBox(${q}-vec3(0.,.18,.13), vec3(.14,.035,.02), .008))`, g); break; }
      case 'd_sword': { // 魔剣：幅広の大剣。樋（ひ）に赤いルーンが灯る
        const zb = RND ? -1.1 : -.9, ox = RND ? .98 : .84, oyy = Z.wing + (RND ? 1.08 : .98);
        fns.push(`vec3 swQ(vec3 p){ return vec3(mat2(.78,.62,-.62,.78)*(p.xy-vec2(${g4(ox)},${g4(oyy)})), p.z-(${g4(zb)})); }
float swB(vec3 p){ vec3 q=swQ(p); float b=length(q-vec3(0.,-1.2,0.))-1.5; if(b>.2) return b; float y=-q.y; float w=.165+.03*smoothstep(.9,.1,y)-.035*smoothstep(.3,1.9,y); w*=clamp((2.42-y)/.5,0.,1.); w-=.018*step(.93,vn(vec3(y*13.0,sign(q.x),2.0)))+.012*step(.8,vn(vec3(y*21.0,sign(q.x)*3.0,5.0)));
  float x=abs(q.x), th=.058*clamp(1.0-x/max(w,.01),0.,1.)+.004; th=min(th,.036); th-=.014*smoothstep(.05,.03,x)*step(.2,y)*step(y,1.95); float d=max(max(x-w, abs(q.z)-th), max(.02-y, y-2.42));
  vec2 k=vec2(x-.17,y-.3); float br=max(max(k.x-.13+abs(k.y+k.x*.7)*1.3, -k.x-.05), abs(q.z)-.02); return min(d,br)*.6; }`);
        part('swB(p)', mat('#5a5c68', 4, `{ vec3 q=swQ(lp); float x=abs(q.x), y=-q.y; col=pow(vec3(.26,.27,.33),vec3(2.2))*(.5+.6*vn(lp*vec3(30.0,30.0,30.0))+.4*vn(vec3(q.x*90.0,q.y*4.0,1.0))); if(x>.1) col=pow(vec3(.62,.64,.7),vec3(2.2))*(.6+.5*vn(lp*40.0)); if(x<.045&&y>.2&&y<1.95){ col*=.12; vec2 g=vec2(q.x/.034,fract(y*5.2)*2.0-1.0); float i=hash(vec3(floor(y*5.2),3.0,1.0)), j=hash(vec3(floor(y*5.2),7.0,2.0)); float r=min(min(seg2(g,vec2(-.5+i,-.75),vec2(-.5+i,.75)), seg2(g,vec2(-.5+i,.5-j),vec2(.7-j*1.2,.1))), seg2(g,vec2(-.5+i,-.1),vec2(.6*sign(j-.5),-.65))); float pu=.7+.3*sin(uT*2.4-y*3.0); col+=vec3(1.,.02,.05)*(smoothstep(.24,.1,r)*2.2+exp(-r*2.2)*.5)*pu; em=clamp(smoothstep(.3,.1,r)+.35,0.,1.); } }`));
        const q = 'swQ(p)', ir = mat('#2c2a34', 4, 'col*=.7+.6*vn(lp*30.0);'), au = mat('#8f6d34', 2);
        const G = `vec3(abs((${q}).x),(${q}).yz)`;
        part(`min(smin(sdRC(${G}, vec3(0.,0.,0.), vec3(.24,.05,0.), .085, .05), sdRC(${G}, vec3(.24,.05,0.), vec3(.44,-.13,0.), .05, .008), .03), sdRC(${G}, vec3(.2,.05,0.), vec3(.33,.2,0.), .035, .005))`, ir);
        part(`min(sdCap(${q}, vec3(0.,.08,0.), vec3(0.,.44,0.), .042)+.006*sin((${q}).y*70.0+atan((${q}).x,(${q}).z)), 1e3)`, mat('#2a1418', 0, 'col*=.6+.7*vn(lp*40.0);'));
        part(`min(min(length(vec2(length((${q}).xz)-.045,(${q}).y-.1))-.018, length(vec2(length((${q}).xz)-.045,(${q}).y-.44))-.018), pe((${q})-vec3(0.,.52,0.), vec3(.075,.085,.075)))`, au);
        part(`sdEll((${q})-vec3(0.,.01,0.), vec3(.055,.055,.1))`, mat('#c00a1c', 1, 'em=.6+.2*sin(uT*2.4);')); break; }
      case 'l_harp': { // 竪琴
        const pk = bk(Z.pack + .42, .19), F = `frameQ(p, ${v3(pk.p)}, ${v3(pk.t)}, ${v3(pk.b)}, ${v3(pk.n)})`, q = `(vec3(mat2(.96,.26,-.26,.96)*(${F}).xy,(${F}).z)/1.18)`, g = mat('#e0a836', 2, 'col*=.8+.35*vn(lp*24.0);');
        const m = `vec3(abs((${q}).x),(${q}).yz)`, C = [[.0, -.42], [.2, -.37], [.31, -.18], [.3, .06], [.2, .26], [.27, .43], [.38, .42]];
        part(`${C.slice(0, -1).map((c, i) => `sdRC(${m},vec3(${f4(c[0])},${f4(c[1])},0.),vec3(${f4(C[i + 1][0])},${f4(C[i + 1][1])},0.),${f4(.052 - i * .004)},${f4(.048 - i * .005)})`).reduce((x, y) => `smin(${x},${y},.03)`)}*1.18`, g);
        part(`min(sdCap(${m},vec3(0.,.3,0.),vec3(.2,.3,0.),.026), sdBox(${q}-vec3(0.,-.46,0.),vec3(.16,.035,.07),.015))*1.18`, g);
        part([-.15, -.09, -.03, .03, .09, .15].map(x => `sdCap(${q},vec3(${f4(x)},.3,.0),vec3(${f4(x * .8)},-.4,0.),.007)`).reduce((x, y) => `min(${x},${y})`) + '*1.18', mat('#fff6d8', 0, 'em=.8;')); part(`sdEll(${q}-vec3(0.,-.33,.05), vec3(.05,.05,.03))*1.18`, mat('#3a9ae0', 1, 'em=.6;')); break; }
      case 'l_sword': { // 聖剣：光の芯が通った細身の剣。つばは翼
        const zb = RND ? -1.1 : -.9, ox = RND ? .98 : .84, oyy = Z.wing + (RND ? 1.08 : .98);
        fns.push(`vec3 swQ(vec3 p){ return vec3(mat2(.78,.62,-.62,.78)*(p.xy-vec2(${g4(ox)},${g4(oyy)})), p.z-(${g4(zb)})); }
float swB(vec3 p){ vec3 q=swQ(p); float b=length(q-vec3(0.,-1.2,0.))-1.5; if(b>.2) return b; float y=-q.y, x=abs(q.x); float w=.125-.02*smoothstep(.2,1.4,y)+.02*smoothstep(1.4,1.9,y); w*=clamp((2.5-y)/.6,0.,1.); float th=.045*clamp(1.0-x/max(w,.01),0.,1.)+.005; return max(max(x-w,abs(q.z)-th),max(.02-y,y-2.5))*.6; }
float swW(vec3 p){ vec3 q=swQ(p); float b=length(q)-.75; if(b>.2) return b; q.x=abs(q.x); float d=1e3; for(int i=0;i<5;i++){ float k=float(i); vec2 c=vec2(.07+.075*k,.03+.012*k); float an=.95-.22*k; vec2 r=q.xy-c; vec2 u=vec2(dot(r,vec2(cos(an),sin(an))),dot(r,vec2(-sin(an),cos(an)))); float L=.27-.018*k; d=min(d, max(length(max(abs(u-vec2(L*.5,0.))-vec2(L*.5-.03,.0),0.))-.036*(1.0-.4*u.x/L), abs(q.z)-.03+.004*k)); } return min(d, sdRC(q,vec3(0.),vec3(.34,.06,0.),.06,.03))*.8; }`);
        const q = 'swQ(p)', au = mat('#e0a836', 2, 'col*=.8+.35*vn(lp*30.0);');
        part('swB(p)', mat('#e8eef8', 4, `{ vec3 q=swQ(lp); float x=abs(q.x), y=-q.y; col=vec3(.72,.78,.9); if(x<.034&&y>.12&&y<2.1){ float pu=.75+.25*sin(uT*2.6-y*5.0); float c=smoothstep(.034,.008,x); col=mix(vec3(1.,.66,.16),vec3(1.3,1.2,.9),c)*pu; kind=0.0; em=1.0; } }`));
        part('swW(p)', au); part(`sdCap(${q}, vec3(0.,.08,0.), vec3(0.,.44,0.), .04)+.005*sin((${q}).y*80.0)`, mat('#234a8c', 0));
        part(`min(length(vec2(length((${q}).xz)-.044,(${q}).y-.1))-.017, min(length(vec2(length((${q}).xz)-.044,(${q}).y-.43))-.017, length((${q})-vec3(0.,.51,0.))-.068))`, au); part(`sdEll((${q})-vec3(0.,.0,0.), vec3(.062,.062,.1))`, mat('#2a8cf0', 1, 'em=.65+.2*sin(uT*2.4);')); break; }
      case 'l_nimbus': { // 日輪の光背：頭の後ろに浮かぶ金の輪と光条
        const zc = RND ? -1.02 : -.86, yc = TY.eyeY + (RND ? .12 : .14), q = `(p-vec3(0.,${f4(yc)}+.02*sin(uT*1.6),${f4(zc)}))`;
        fns.push(`float nimb(vec3 q){ float b=length(q)-1.5; if(b>.2) return b; float r=length(q.xy), a=atan(q.x,q.y); float d=min(abs(r-.80)-.03, abs(r-.93)-.014); float N=24.0, st=6.28318/N, id=floor(a/st+.5), m=abs(a-id*st)*r; float R=1.42-.2*step(.5,fract(id*.5)), w=.052*(1.0-(r-.95)/(R-.95)); d=min(d, max(m-max(w,.0), max(.95-r, r-R)));
  float a2=a+.1309, i2=floor(a2/.5236), m2=abs(fract(a2/.5236)-.5)*.5236*r; d=min(d, length(vec2(m2,r-.865))-.03); return max(d, abs(q.z)-.022)*.75; }`);
        part(`nimb(${q})`, mat('#e6ae38', 2, `{ vec3 q=lp-vec3(0.,${f4(yc)},${f4(zc)}); float r=length(q.xy); col*=.85+.3*vn(lp*16.0); if(r>.95){ col=mix(vec3(1.,.55,.08),vec3(1.2,1.05,.6),smoothstep(1.4,.95,r)); em=.6+.2*sin(uT*2.0-r*6.0); kind=0.0; } }`));
        part(`max(abs(length((${q}).xy)-.70)-.06, abs((${q}).z)-.006)`, mat('#fff0c0', 0, 'col=vec3(1.,.82,.42); em=.85;'));
        if (!AURA) { AURA = true; AUC = ['vec3(.5,.24,.02)', 'vec3(1.,.74,.3)']; AUK = .55; AUP = [2.4, .05, 9.0, .8]; AUW = '(.3+.4*fl)'; fns.push(`float auraD(vec3 p){ vec3 q=${q}; return length(vec2(length(q.xy)-.95,q.z))-.12; }`) } break; }
      case 'l_seraph': { // 熾天使の六翼：上・中・下の三対。羽根の先が金に灯る
        const o = bk(Z.wing + .1, -.02, 160).p, WK = RND ? 1.1 : 1;
        fns.push(`vec4 serW(vec3 q, float ln, float sp, float ph){ float A=.06*sin(uT*1.8+ph); q.xy=mat2(cos(A),-sin(A),sin(A),cos(A))*q.xy; q.z+=.14*q.x; float b=max(length(q-vec3(.55*ln,.25*ln,0.))-.98*ln, abs(q.z-.03)-.13); if(b>.05) return vec4(b,0.,0.,-1.); vec4 r=vec4(1e3,0.,0.,-1.);
  vec2 W=vec2(.42,.46)*ln; for(int i=0;i<18;i++){ float k=float(i); vec2 c0; float an,L,w,z; if(i<9){ float t=k/8.0; c0=mix(W,W*.5,t); an=mix(1.28,1.28-sp*1.05,t); L=(1.10-.12*pow(1.0-t,3.0)-.38*t*t)*ln; w=.074; z=.012*k-.05; } else if(i<14){ float t=(k-9.0)/4.0; c0=mix(W*1.02,W*.3,t); an=mix(1.12,1.0-sp*.95,t); L=mix(.62,.46,t)*ln; w=.078; z=.058+.009*(k-9.0); } else { float t=(k-14.0)/3.0; c0=mix(W*1.04,W*.15,t); an=mix(1.05,.9-sp*.9,t); L=mix(.34,.26,t)*ln; w=.07; z=.108; }
    vec2 l=q.xy-c0; float rl=length(l)-L; if(rl>r.x) continue; vec2 d=vec2(cos(an),sin(an)); float a=dot(l,d), u=clamp(a/L,0.,1.), c=dot(l,vec2(-d.y,d.x))+.12*L*u*u; float ww=w*sqrt(clamp(u*6.0+.2,0.,1.))*(u<.5?1.0:pow(max(1.0-pow((u-.5)/.5,2.3),0.),.72)); ww*=c>0.?.72:1.12; float e=max(max(abs(c)-ww,-a-.02),a-L*.975), dz=abs(q.z-z-.10*c*c)-.0075-.006*smoothstep(.02,.0,abs(c))*smoothstep(.9,.6,u); float dd=e>0.?length(vec2(e,max(dz,0.))):max(e,dz); if(dd<r.x) r=vec4(dd,u,c/w,k); }
  float bn=sdRC(q,vec3(-.02,.0,.03),vec3(W,.03),.06,.045); if(bn<r.x) r=vec4(bn,0.,0.,-1.); return r; }
vec4 serF(vec3 p){ vec3 q=(vec3(abs(p.x),p.yz)-${v3([Math.abs(o[0]) * .8, o[1], o[2]])})/${g4(WK)}; float b=length(q-vec3(.6,.1,0.))-1.9; if(b>.3) return vec4(b,0.,0.,-1.);
  vec3 u=q-vec3(0.,.10,.0); u.xy=mat2(.90,-.44,.44,.90)*u.xy; vec4 r=serW(u,1.12,1.0,0.); vec3 m=q-vec3(.02,-.06,-.05); m.xy=mat2(.88,.48,-.48,.88)*m.xy; vec4 t=serW(m,1.0,1.05,.7); if(t.x<r.x) r=t; vec3 l=q-vec3(.02,-.24,-.1); l.xy=mat2(.34,.94,-.94,.34)*l.xy; t=serW(l,.86,.95,1.4); if(t.x<r.x) r=t; r.x*=${g4(WK * .62)}; return r; }`);
        part('serF(p).x', mat('#fbf4e4', 0, `{ vec4 f=serF(lp); float u=f.y, c=f.z, k=f.w; col=vec3(.97,.94,.88); if(k>-.5){ float bb=.5+.5*sin(u*70.0-abs(c)*16.0); float sd=smoothstep(-1.15,-.3,c)*smoothstep(1.02,.45,c); col*=mix(1.0,.80+.24*bb,smoothstep(450.0,900.0,uRes.y*uZoom)); col*=mix(vec3(.60,.52,.56),vec3(1.),.22+.78*sd); col=mix(col*vec3(.66,.62,.70),col,smoothstep(.0,.40,u)); float tp=smoothstep(k<9.0?.66:.74,.99,u); vec3 gd=mix(vec3(.98,.50,.07),vec3(1.2,.88,.36),sd); col=mix(col, gd, tp*.95); em=.16+tp*.45*(.85+.15*sin(uT*2.2+k)); col=mix(col,vec3(1.15,.95,.6),smoothstep(.07,.025,abs(c))*.75); } else { col=vec3(.86,.62,.22); kind=2.0; } }`));
        break; }
      case 'l_wings': // 大天使の翼（羽根の作りは同じ。白と金）
      case 'd_wings': { // 堕天使の翼：羽根を1枚ずつ重ねる（風切り羽・雨おおい羽・翼の骨）
        const o = bk(Z.wing + .1, -.04, 180 - 20).p, WK = RND ? 1.12 : 1;
        fns.push(`vec4 wingF(vec3 p){ vec3 q=(vec3(abs(p.x),p.yz)-${v3([Math.abs(o[0]), o[1], o[2]])})/${g4(WK)}; float A=.07*sin(uT*2.0)*clamp(length(q.xy),0.,1.); q.xy=mat2(cos(A),-sin(A),sin(A),cos(A))*q.xy; q.z+=.16*q.x-.1*q.x*q.x;
  float b=max(length(q-vec3(.6,.42,0.))-1.12, abs(q.z-.01)-.13); if(b>.06) return vec4(b,0.,0.,-1.);
  vec2 W=vec2(.44,.72), E=vec2(.3,.18); vec4 r=vec4(1e3,0.,0.,-1.);
  for(int i=0;i<23;i++){ float k=float(i); vec2 c0; float an,L,w,z,th;
    if(i<9){ float t=k/8.0; c0=W+vec2(.02,-.05*t); an=mix(1.32,-.42,pow(t,.9)); L=.92*(1.0-.28*t*t)*(1.0-.12*pow(1.0-t,3.0)); w=.098; z=.012*k-.05; th=.007; }
    else if(i<16){ float t=(k-9.0)/6.0; c0=t<.5?mix(W,E,t*2.0):mix(E,vec2(.03,.05),t*2.0-1.0); an=mix(-.52,-1.28,t); L=mix(.66,.44,t); w=.108; z=.06+.008*(k-9.0); th=.007; }
    else { float t=(k-16.0)/6.0; c0=t<.5?mix(W+vec2(.03,.06),E,t*2.0):mix(E,vec2(.05,.08),t*2.0-1.0); an=mix(.55,-1.15,t); L=mix(.42,.3,t); w=.105; z=.02; th=.055*(1.0-.4*t); }
    vec2 d=vec2(cos(an),sin(an)), rl=q.xy-c0; float a=dot(rl,d), u=clamp(a/L,0.,1.); float c=dot(rl,vec2(-d.y,d.x))+.13*L*u*u;
    float pw=sqrt(clamp(u*7.0+.15,0.,1.))*(u<.55?1.0:pow(max(1.0-pow((u-.55)/.45,2.2),0.),.8)); float ww=w*pw*(c>0.?.62:1.12); ww-=.03*smoothstep(.05,.0,abs(fract(u*3.0+k*.37)-.5))*step(.35,u)*step(c,0.);
    float e=max(max(abs(c)-ww,-a-.02),a-L*.965); float dz=abs(q.z-z)-th*(1.0-.75*clamp(abs(c)/max(w,.01),0.,1.))-.0035; float dd=e>0.?length(vec2(e,max(dz,0.))):max(e,dz); if(dd<r.x) r=vec4(dd,u,c/w,k); }
  float bn=min(sdRC(q,vec3(-.03,.0,.03),vec3(E,.03),.075,.062), sdRC(q,vec3(E,.03),vec3(W,.02),.062,.05)); bn=min(bn, sdRC(q,vec3(W,.02),vec3(W+vec2(.1,.17),.0),.05,.018)); if(bn<r.x) r=vec4(bn,0.,0.,-1.);
  r.x*=${g4(WK * .62)}; return r; }`);
        part('wingF(p).x', a.back === 'l_wings' ? mat('#f6f1e6', 0, `{ vec4 f=wingF(lp); float u=f.y, c=f.z, k=f.w; float h=hash(vec3(k,2.0,4.0)); col=vec3(.93,.92,.90)*(.94+.08*h); if(k>-.5){ float bb=.5+.5*sin((u*58.0-abs(c)*15.0)*(k<16.0?1.6:1.0)); col*=mix(1.0,.90+.12*bb,smoothstep(500.0,1000.0,uRes.y*uZoom)); float sd=smoothstep(-1.15,-.35,c)*smoothstep(1.0,.45,c); col*=mix(vec3(.50,.55,.70),vec3(1.),.30+.70*sd); col*=mix(vec3(.62,.66,.78),vec3(1.),smoothstep(.0,.42,u)); col=mix(col,vec3(1.05,1.0,.9),smoothstep(.075,.03,abs(c+.02))*.7); float tp=k<9.0?smoothstep(.70,1.05,u):k<16.0?smoothstep(.78,1.05,u)*.8:0.0; col=mix(col, vec3(.95,.58,.14)*(.86+.2*sd), tp*.9); } else col*=.9+.2*vn(lp*34.0); col+=vec3(.10,.13,.2)*pow(1.0-abs(n.z),2.0); em=.14; }`) : mat('#14121c', 0, `{ vec4 f=wingF(lp); float u=f.y, c=f.z, k=f.w; float h=hash(vec3(k,2.0,4.0)); col=pow(vec3(.105,.10,.14),vec3(2.2))*(.75+.6*h);
          if(k>-.5){ float bb=.5+.5*sin((u*46.0-abs(c)*11.0)*(k<16.0?1.7:1.1)); col*=mix(1.0,.72+.5*bb,smoothstep(400.0,900.0,uRes.y*uZoom)); col*=.45+.75*smoothstep(-1.15,-.3,c)*smoothstep(1.0,.4,c); col+=pow(vec3(.46,.44,.56),vec3(2.2))*smoothstep(.08,.03,abs(c))*(1.0-u*.5); col*=.45+.75*smoothstep(.0,.35,u);
            float tp=k<9.0?smoothstep(.62,1.05,u+.08*sin(k*5.0)):k<16.0?smoothstep(.72,1.05,u)*.7:0.0; col=mix(col, pow(vec3(.62,.03,.07),vec3(2.2))*(.55+.7*bb), tp*.9); em=tp*.22; }
          else col*=.7+.9*vn(lp*vec3(34.0,34.0,34.0));
          float fr=pow(1.0-abs(n.z),2.0); col+=vec3(.045,.05,.14)*fr+vec3(.03,.035,.085)*clamp(n.y,0.,1.); kd=1.0; }`)); break; }
      case 'scythe': { // カマ：背中にななめに背負う
        const w = mat('#5b3b25', 0, `col*=.85+.25*vn(lp*vec3(8.0,60.0,8.0));`), m = mat('#c9cdd4', 2), dk = mat('#2b2a2e', 1);
        const A = RND ? [-.75, -.95, -.78] : [-.62, -.8, -.7], T = RND ? [.62, 1.15, -.78] : [.55, 1.25, -.7];
        part(`sdCap(p, ${v3(A)}, ${v3(T)}, .035)`, w);
        part(`sdCap(p, ${v3([T[0] - .02, T[1] - .05, T[2]])}, ${v3([T[0] + .03, T[1] + .06, T[2]])}, .05)`, dk);
        const B = `vec2((p.x-(${f4(T[0])})), (p.y-(${f4(T[1])})))`, C = `(${B}-vec2(-.42,-.2))`;
        const an = `atan((${C}).y,(${C}).x)`, tt = `clamp((${an}-.45)/1.85,0.,1.)`, wd = `(.17*(1.0-${tt}*${tt})+.006)`;
        part(`max(max(abs(length(${C})-(.46-${wd}*.5))-${wd}*.5, max(.45-${an}, ${an}-2.3)), abs(p.z-(${f4(T[2])}))-.016)`, m); break; }
      case 'b_chalkbag': { // チョークバッグ：腰に下げる筒型の袋
        const bg = mat('#d84a3a', 0, `col*=.85+.25*vn(lp*80.0);`), rim = mat('#f2efe8', 0, `col*=.9+.1*vn(lp*120.0); { if(lp.y>.0) col=mix(col,vec3(1.),.2); }`), bl = mat('#2b2a2e', 1);
        const P = RND ? [0, -.55, -.98] : [0, -.35, -.86];
        part(`sdCap(p, ${v3([P[0], P[1] - .12, P[2] - .04])}, ${v3([P[0], P[1] + .12, P[2] - .04])}, .17)`, bg);
        part(`max(length(vec2(length((p-${v3([P[0], P[1] + .27, P[2] - .04])}).xz)-.15,(p.y-(${f4(P[1] + .27)}))))-.04, 0.)`, rim);
        part(`length(vec2(length((p-${v3([0, P[1] + .02, 0])}).xz*vec2(1.,1.))-${RND ? '1.06' : '.86'}, p.y-(${f4(P[1] + .02)})))-.025`, bl);
        break; }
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
    SEC = 'p';
    // ---- ペット（右足元でぴょこぴょこ。なめらかで細かく作り込む） ----
    const Q = `pp(p)`, ppart = (d, id) => { part(`(${d})*${f4(PSC)}`, id); parts[parts.length - 1].pet = !!PSCALE[a.pet]; };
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
    // 色違い（Lv.5で解放）：ペットの色相をずらす
    PSH = a.pshiny && a.pet && a.pet !== 'none' ? 70 + ([...a.pet].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 997, 7) % 200) : 0;
    PAU = !!(a.paura && a.pet && a.pet !== 'none' && !BIGPET.includes(a.pet));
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
        const b = mat('#f4f2fb', 0, 'em=.28;'), G = `(${Q}-vec3(-.15,1.1+.08*sin(uT*2.0),0.))`;
        ppart(SU('.05', E('0.,.12,0.', '.18,.2,.16', G), E('-.1,-.07,0.', '.07,.09,.07', G), E('.1,-.07,0.', '.07,.09,.07', G), E('0.,-.09,-.02', '.07,.1,.07', G), E('-.19,.03,.02', '.06,.03,.03', G), E('.19,.05,.02', '.06,.03,.03', G)), b);
        petEyes(.06, .16, .14, .03, G); ppart(E('0.,.07,.16', '.025,.03,.012', G), mat('#2a1a2a', 1)); break; }
      case 'dragon': { // ミニドラゴン（高精度）：ウロコ・蛇腹の腹・骨のある皮膜の翼・ツノ・背のトゲ・ツメ
        if (!fns.some(x => x.startsWith('float udTri'))) fns.push(`float udTri(vec3 p, vec3 a, vec3 b, vec3 c){ vec3 ba=b-a,pa=p-a,cb=c-b,pb=p-b,ac=a-c,pc=p-c; vec3 nr=cross(ba,ac);
  return sqrt((sign(dot(cross(ba,nr),pa))+sign(dot(cross(cb,nr),pb))+sign(dot(cross(ac,nr),pc))<2.0) ? min(min(dot(ba*clamp(dot(ba,pa)/dot(ba,ba),0.,1.)-pa,ba*clamp(dot(ba,pa)/dot(ba,ba),0.,1.)-pa), dot(cb*clamp(dot(cb,pb)/dot(cb,cb),0.,1.)-pb,cb*clamp(dot(cb,pb)/dot(cb,cb),0.,1.)-pb)), dot(ac*clamp(dot(ac,pc)/dot(ac,ac),0.,1.)-pc,ac*clamp(dot(ac,pc)/dot(ac,ac),0.,1.)-pc)) : dot(nr,pa)*dot(nr,pa)/dot(nr,nr)); }`);
        const BB = `(length(${Q}-vec3(.03,.3,-.08))-.66)`, bp = (d, m) => ppart(`(${BB}>.05?${BB}:(${d}))`, m);
        const P3 = a3 => `vec3(${a3.map(f4).join(',')})`;
        // ウロコ：小さな鱗の並び（細胞模様）＋鱗ごとの明暗、ふちは暗く
        const scale = `{ vec3 q=lp*52.0; vec3 gi=floor(q); float md=9.0, md2=9.0; vec3 bc=vec3(0.); for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){ vec3 c=gi+vec3(float(x),float(y),float(z)); vec3 o=vec3(hash(c+1.3),hash(c+4.7),hash(c+8.1))*.8+.1; float d=length(c+o-q); if(d<md){md2=md;md=d;bc=c;} else if(d<md2) md2=d; }
          float edge=smoothstep(.0,.12,md2-md); float hv=hash(bc+2.0); col*=(.35+.65*edge)*(.8+.35*hv); col+=vec3(.3,.07,.02)*pow(max(1.0-md*1.3,0.),3.0)*.5; }
        { vec3 q=pp(lq); float bm=smoothstep(.02,-.02,q.y-.16+abs(q.x)*1.2)*step(-.14,q.z)*step(q.z,.17)*step(.02,q.y);
          float nm=smoothstep(-.01,.015,q.z-(.11+(q.y-.22)*.55))*step(.2,q.y)*step(q.y,.46)*smoothstep(.05,.02,abs(q.x));
          float m=max(bm,nm); float bnd=fract((q.y*1.2-q.z*.9)*30.0); vec3 bc2=pow(vec3(.86,.68,.42),vec3(2.2))*(.7+.35*smoothstep(.0,.3,bnd)*smoothstep(1.0,.7,bnd));
          col=mix(col, bc2, m); }`;
        const body = mat('#a82a24', 0, `col*=.9+.1*vn(lp*12.0); ${scale} kd=.95;`);
        const belly = mat('#e7c58a', 1, `{ vec3 q=pp(lq); float bnd=fract((q.y*1.4-q.z*1.0)*26.0); col*=.75+.3*smoothstep(.0,.25,bnd)*smoothstep(1.0,.75,bnd); col*=.9+.12*vn(lp*60.0); }`);
        const bone = mat('#efe3c6', 1, `{ vec3 q=pp(lq); col=mix(pow(vec3(.35,.24,.16),vec3(2.2)), col, smoothstep(.0,1.0,fract(q.y*6.0+q.z*3.0)*.3+.6)); col*=.85+.2*vn(lp*90.0); }`);
        const memb = mat('#6e1a1c', 0, `col*=.75+.35*vn(lp*18.0); { float v=abs(sin(lp.x*60.0+lp.y*20.0)); col*=.85+.15*smoothstep(.0,.15,v); } em=.08;`);
        const tooth = mat('#fbf6ea', 1), eyeM = mat('#ffb21a', 1, `em=.9; { vec3 q=pp(lq); }`), slit = mat('#120806', 1);
        const NECK = [[0, .22, .1], [0, .3, .16], [0, .4, .19], [0, .47, .22]];
        const TAIL = [[0, .18, -.14], [.02, .15, -.27], [.06, .11, -.38], [.12, .09, -.47], [.19, .1, -.53], [.25, .14, -.56]];
        const chain = (pts, r0, r1) => pts.slice(1).map((p2, k) => `sdCap(${Q},${P3(pts[k])},${P3(p2)},${f4(r0 + (r1 - r0) * k / (pts.length - 1))})`);
        const legs = [], claws = [];
        for (const sg of [-1, 1]) {
          legs.push(E(`${sg * .08},.17,-.08`, '.05,.07,.075'), `sdCap(${Q},${P3([sg * .09, .13, -.1])},${P3([sg * .095, .07, -.14])},.026)`, `sdCap(${Q},${P3([sg * .095, .07, -.14])},${P3([sg * .095, .02, -.1])},.018)`);
          legs.push(E(`${sg * .075},.2,.09`, '.04,.05,.045'), `sdCap(${Q},${P3([sg * .08, .19, .11])},${P3([sg * .095, .11, .12])},.022)`, `sdCap(${Q},${P3([sg * .095, .11, .12])},${P3([sg * .095, .025, .15])},.016)`);
          for (const [fx, fz] of [[sg * .095, .16], [sg * .095, -.085]]) {
            legs.push(E(`${fx},.014,${fz}`, '.024,.013,.026'));
            for (const t of [-1, 0, 1]) { claws.push(`sdCap(${Q},${P3([fx + t * .014, .012, fz + .015])},${P3([fx + t * .02, .006, fz + .045])},.006)`) }
          }
        }
        bp(`(${SU('.045', E('0.,.2,0.', '.11,.1,.17'), ...chain(NECK, .062, .045), ...chain(TAIL, .055, .014), ...legs)}-.002*vn(${Q}*70.0))`, body);
        // 頭：頭蓋・鼻先・下あご・眉の張り出し
        const head = SU('.025', E('0.,.5,.27', '.058,.05,.07'), E('0.,.485,.35', '.04,.032,.06'), E('0.,.53,.25', '.05,.025,.05'), E('-.035,.525,.29', '.025,.015,.03'), E('.035,.525,.29', '.025,.015,.03'));
        bp(`(${head}-.0015*vn(${Q}*90.0))`, body);
        bp(`sdEll(vec3((${Q}).x, mat2(.97,.24,-.24,.97)*((${Q}).yz-vec2(.455,.33))), vec3(.034,.016,.055))`, body);
        // 歯
        const teeth = [];
        for (const sg of [-1, 1]) for (let k = 0; k < 4; k++) { const z = .31 + k * .02, x = sg * (.026 - k * .004); teeth.push(`sdConeS((${Q}-${P3([x, .468, z])})*vec3(1.,-1.,1.), .008, .005, .0)`) }
        bp(U(...teeth), tooth);
        // ツノ（後ろへ反る）と頬のトゲ、背中から尾のトゲ
        const horns = [];
        for (const sg of [-1, 1]) {
          horns.push(`sdCap(${Q},${P3([sg * .03, .54, .25])},${P3([sg * .05, .6, .2])},.016)`, `sdCap(${Q},${P3([sg * .05, .6, .2])},${P3([sg * .06, .63, .13])},.011)`, `sdCap(${Q},${P3([sg * .06, .63, .13])},${P3([sg * .055, .63, .09])},.005)`);
          horns.push(`sdCap(${Q},${P3([sg * .05, .48, .25])},${P3([sg * .09, .47, .21])},.006)`, `sdCap(${Q},${P3([sg * .045, .5, .23])},${P3([sg * .085, .52, .19])},.006)`);
          horns.push(`sdConeS((${Q}-${P3([sg * .1, .012, .2])}).zyx*vec3(1.,1.,1.), .012, .006, .0)`);
        }
        const spines = [[0, .56, .2, .03], [0, .5, .19, .025], [0, .43, .16, .028], [0, .36, .13, .03], [0, .3, .09, .032], [0, .3, .02, .034], [0, .3, -.05, .032], [0, .27, -.12, .03], [.02, .22, -.24, .026], [.06, .17, -.35, .022], [.12, .15, -.44, .018], [.19, .15, -.5, .015]];
        spines.forEach(([x, y, z, h]) => horns.push(`sdConeS(vec3((${Q}).x-(${f4(x)}), mat2(.94,.34,-.34,.94)*vec2((${Q}).y-(${f4(y + h * .5)}),(${Q}).z-(${f4(z)}))), ${f4(h * .55)}, ${f4(h * .4)}, .0)`));
        horns.push(`max(sdEll(${Q}-${P3([.27, .16, -.57])}, vec3(.045,.03,.012)), -sdEll(${Q}-${P3([.29, .13, -.57])}, vec3(.025,.02,.04)))`);
        bp(U(...horns, ...claws), bone);
        // 目：金色で縦長のひとみ
        for (const sg of [-1, 1]) { bp(E(`${sg * .042},.52,.31`, '.014,.012,.012'), eyeM); bp(E(`${sg * .047},.52,.315`, '.004,.011,.01'), slit) }
        // 翼：腕の骨＋3本の指の骨、その間に皮膜（はばたく）
        for (const sg of [-1, 1]) {
          const A = `(${sg}.0*(.35+.28*sin(uT*3.2)))`;
          const W = `(vec3(mat2(cos(${A}),-sin(${A}),sin(${A}),cos(${A}))*((${Q}).xy-vec2(${f4(sg * .07)},.3)), (${Q}).z-.03))`;
          const S0 = [0, 0, 0], Wr = [sg * .18, .17, -.06], T1 = [sg * .42, .27, -.18], T2 = [sg * .44, .05, -.22], T3 = [sg * .32, -.09, -.19], B0 = [sg * .02, -.08, -.14];
          bp(U(`udTri(${W},${P3(Wr)},${P3(T1)},${P3(T2)})-.003`, `udTri(${W},${P3(Wr)},${P3(T2)},${P3(T3)})-.003`, `udTri(${W},${P3(Wr)},${P3(T3)},${P3(B0)})-.003`, `udTri(${W},${P3(S0)},${P3(Wr)},${P3(B0)})-.003`), memb);
          bp(U(`sdCap(${W},${P3(S0)},${P3(Wr)},.014)`, `sdCap(${W},${P3(Wr)},${P3(T1)},.007)`, `sdCap(${W},${P3(Wr)},${P3(T2)},.006)`, `sdCap(${W},${P3(Wr)},${P3(T3)},.005)`), body);
          bp(`sdConeS(${W}-${P3([sg * .19, .2, -.05])}, .02, .008, .0)`, bone);
        }
        break; }
      case 'mouse': { // 魔術師のネズミ：とんがり帽子と光る杖
        const b = mat('#2b2730', 0, `{ float fr=vn(lp*vec3(30.0,140.0,30.0))*.6+vn(lp*vec3(80.0,300.0,80.0))*.4; col*=.6+.7*fr; col+=vec3(.05,.04,.07)*pow(fr,3.0); }`), pk = mat('#e98aa2', 0, 'em=.12;'), wh = mat('#4a4450');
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
        const gold = mat('#ffcc3a', 1, 'em=.85;'), sl = mat('#100a04', 1), wsk = mat('#d8d2c8', 1);
        for (const sg of [-1, 1]) { ppart(E(`${sg * .05},.335,.2`, '.02,.022,.014'), gold); ppart(E(`${sg * .053},.335,.212`, '.0045,.016,.006'), sl) }
        ppart(U(...[-1, 1].flatMap(sg => [0, 1, 2].map(k => `sdCap(${Q},vec3(${f4(sg * .035)},${f4(.275 - k * .008)},.235),vec3(${f4(sg * .15)},${f4(.29 - k * .03)},${f4(.22 - k * .015)}),.0018)`))), wsk);
        ppart(U(...[0, 1, 2, 3].map(k => `sdCap(${Q},vec3(.27,.37,.165),vec3(${f4(.27 + .07 * Math.cos(k * 1.5708))},${f4(.37 + .07 * Math.sin(k * 1.5708))},.165),.0025+.002*sin(uT*6.0))`)), star);
        break; }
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
      case 'reaper': { // 死神（新デザイン）：何枚も重なったボロボロの衣、垂れ下がる裂けた布、床に広がるすそ、骨の手と大きなカマ
        const RK = 8.6, RP = `vec3(.95,${f4(TY.GY)},-1.35)`;
        if (!fns.some(x => x.startsWith('float sdTorus'))) fns.push('float sdTorus(vec3 p, vec2 t){ return length(vec2(length(p.xz)-t.x,p.y))-t.y; }');
        const G = `((p-${RP})/${f4(RK)})`, P3 = a3 => `vec3(${a3.map(f4).join(',')})`;
        const BBr = `(length(${G}-vec3(.03,.33,0.))-.52)`, rp = (d, m) => part(`(${BBr}>.04?${BBr}:(${d}))*${f4(RK)}`, m);
        // 布の色：青みがかった黒、ざらついた織り目、ほつれ、裂け目のふちは少し明るい
        const cloth = `{ vec3 q=(lq-${RP})/${f4(RK)}; float a=atan(q.x,q.z);
          float w=vn(lp*vec3(90.0,240.0,90.0))*.55+vn(lp*30.0)*.45; float crease=.6+.5*vn(vec3(a*6.0,q.y*9.0,0.)+vec3(0.,uT*.15,0.));
          col=pow(vec3(.11,.13,.18),vec3(2.2))*(.55+.6*w)*crease; col+=pow(vec3(.22,.26,.34),vec3(2.2))*pow(1.0-abs(n.z),3.0)*.6*w; kd=.9; }`;
        const robe = mat('#1c2230', 0, cloth), robe2 = mat('#161b27', 0, cloth);
        const voidM = mat('#000000', 0, 'col=vec3(.004); kd=0.0; em=1.0;');
        const sway = `(.012*sin(uT*1.1+(${G}).y*5.0)*smoothstep(.6,.0,(${G}).y))`;
        const H = `(${G}+vec3(${sway},0.,${sway}*.6))`, ang = `atan((${H}).x,(${H}).z)`;
        // 本体の衣：上は肩幅、下に向かって大きく広がり、床でたまる
        const uu = `clamp((.5-(${H}).y)/.5,0.,1.)`;
        const fold = `(${uu}*(.03*sin(${ang}*7.0+(${H}).y*3.0)+.018*sin(${ang}*13.0-(${H}).y*5.0)+.009*sin(${ang}*23.0+(${H}).y*11.0)))`;
        const rad = `(.1+.05*smoothstep(.0,.2,${uu})+.13*pow(${uu},1.4)+${fold})`;
        const torso = `max(((length(vec2((${H}).x,(${H}).z*1.2))-${rad})*.7), (${H}).y-.48)`;
        // すその裂け目：角度ごとに長さの違う布の帯が垂れる
        const strip = `(abs(fract(${ang}*6.0+.5*sin(${ang}*1.7))-.5))`;
        const hem = `(.0+.09*${strip}+.04*vn(vec3(${ang}*14.0,0.,1.)))`;
        const tear = (fq, th, top) => `max((${f4(th)}-vn(vec3(${ang}*${fq},(${H}).y*2.2,7.0)))*.06, (${H}).y-${f4(top)})`;
        const robeD = `max(max(abs(${torso}+.007)-.007, ${hem}-(${H}).y), -${tear('7.0', .62, .36)})`;
        // 床に広がるすそ（しわの寄った布のたまり）
        const pool = `max(sdEll(${H}-vec3(-.03,.0,.02), vec3(.36,.035,.28))+.01*sin(${ang}*9.0+length((${H}).xz)*30.0)+.012*vn(${H}*25.0), -(${H}).y-.002)`;
        // フードと、首まわりに何重にも巻いた布
        const hood = `smin(smin(${E('0.,.53,-.01', '.1,.11,.1', H)}, ${E('0.,.6,-.07', '.06,.065,.07', H)}, .05), ${E('0.,.545,.07', '.085,.08,.06', H)}, .03)`;
        const drape = (y0, sag, z0, r) => { const pts = [-1, -.6, -.2, .2, .6, 1].map(t => [t * .11, y0 - sag * (1 - t * t), z0 + .03 * (1 - t * t)]); return pts.slice(1).map((q, k) => `sdCap(${H},${P3(pts[k])},${P3(q)},${f4(r)})`).reduce((a, b) => `min(${a},${b})`) };
        const cowl = `min(min(${drape(.44, .05, .06, .016)}, ${drape(.43, .1, .075, .014)}), ${drape(.42, .15, .085, .012)})`;
        const holes = `(.05-vn(${H}*vec3(14.0,9.0,14.0))*.1+.035)`;
        rp(`max(smin(smin(${robeD}, ${hood}, .05), ${pool}, .04), -${E('0.,.51,.13', '.055,.075,.11', H)})-.005*vn(${H}*vec3(30.0,12.0,30.0))`, robe);
        rp(`${cowl}+.004*vn(${H}*60.0)`, robe2);
        // 垂れ下がるボロ布（前と横に数本、裂けて先がとがる）
        // 肩から胸までの外套（2枚目の布）：すそが裂けて細長くとがって垂れる
        const tails = `(.3-.21*pow(1.0-abs(fract(${ang}*4.2+.35*sin(${ang}*3.1))-.5)*2.0,4.0)-.06*vn(vec3(${ang}*16.0,0.,3.0)))`;
        const shawlR = `(.115+.04*smoothstep(.48,.3,(${H}).y)+.05*smoothstep(.36,.1,(${H}).y)+.015*sin(${ang}*9.0+(${H}).y*4.0))`;
        const shawl = `max(max(max(abs((length(vec2((${H}).x,(${H}).z*1.2))-${shawlR})*.7)-.005, (${H}).y-.47), ${tails}-(${H}).y), -${tear('11.0', .66, .3)})`;
        rp(`${shawl}-.003*vn(${H}*vec3(30.0,12.0,30.0))`, robe2);
        // フードの奥の暗がりと、ぼんやり浮かぶドクロ
        const skull = mat('#77716a', 0, `{ vec3 q=(lq-${RP})/${f4(RK)}; vec2 e=vec2(abs(q.x)-.022,q.y-.522); float so=length(e*vec2(1.,.8));
            float nose=length(vec2(q.x*1.5,(q.y-.495)*1.1));
            col*=.6+.35*vn(lp*26.0); col*=smoothstep(.03,.09,q.z)*.9+.1;
            col=mix(col, vec3(.0), smoothstep(.019,.013,so)); col=mix(col, vec3(.0), smoothstep(.01,.006,nose)*step(q.y,.505));
            float teeth=step(abs(q.y-.47),.008)*step(abs(q.x),.026); col=mix(col, vec3(.01), teeth*step(.5,fract(q.x*95.0))*.95);
            float gl=smoothstep(.006,.0,length(e-vec2(.002,-.003))); col+=vec3(1.,.06,.03)*gl*(1.5+.7*sin(uT*2.7)); em=.18+gl; kd=.75; }`);
        rp(E('0.,.51,.02', '.07,.085,.07', H), voidM);
        // 右手：上げた袖からのびる骨の手がカマを握る／左手：だらりと下げた袖と骨の指
        const bone2 = mat('#b9b1a0', 0, `col*=.6+.4*vn(lp*40.0);`);
        rp(`smin(sdCap(${H},vec3(.1,.42,.02),vec3(.17,.33,.1),.035), sdConeS(vec3(mat2(.8,-.6,.6,.8)*((${H}).xy-vec2(.19,.3)),(${H}).z-.12), .035, .028, .05), .02)`, robe);
        rp(`smin(sdCap(${H},vec3(-.11,.41,.0),vec3(-.15,.24,.05),.032), sdConeS((${H})-vec3(-.155,.2,.055), .04, .055, .03), .02)`, robe);
        const fing = (bx, by, bz, dx, dy, dz) => [0, 1, 2, 3].map(k => `sdCap(${H},${P3([bx, by - k * .014, bz])},${P3([bx + dx, by - k * .014 + dy, bz + dz])},.0055)`);
        rp(`min(min(sdEll(${H}-vec3(.215,.28,.135), vec3(.02,.026,.013)), ${fing(.222, .295, .14, .024, -.004, .024).reduce((a, b) => `min(${a},${b})`)}), min(sdEll(${H}-vec3(-.16,.15,.06), vec3(.018,.024,.012)), ${fing(-.17, .14, .065, -.006, -.04, .01).reduce((a, b) => `min(${a},${b})`)}))`, bone2);
        // カマ：少し曲がった木の柄、欠けのある黒鉄の刃
        const wood = mat('#2c2219', 0, `col*=.6+.5*vn(lp*vec3(6.0,90.0,6.0));`), iron = mat('#3a3d44', 4, `{ col*=.7+.3*vn(lp*50.0); }`);
        rp(`min(sdCap(${H},vec3(.25,-.01,.2),vec3(.23,.35,.16),.012), sdCap(${H},vec3(.23,.35,.16),vec3(.22,.68,.14),.011))`, wood);
        const B2 = `((${H}).xy-vec2(.22,.66))`, C2 = `(${B2}-vec2(-.27,-.1))`, an = `atan((${C2}).y,(${C2}).x)`, tt = `clamp((${an}-.25)/2.3,0.,1.)`, wd = `(.07*(1.0-${tt}*${tt})+.003)`;
        rp(`max(max(abs(length(${C2})-(.3-${wd}*.5))-${wd}*.5+.004*step(.8,fract(${an}*7.0)), max(.25-${an}, ${an}-2.55)), abs((${H}).z-.14)-.006)`, iron);
        AURA = true;
        fns.push(`float auraD(vec3 p){ vec3 g=(p-${RP})/${f4(RK)}; float r=.13+.16*pow(clamp((.62-g.y)/.6,0.,1.),.9); return max(length(vec2(g.x,g.z*1.1))-r, max(g.y-.66, -g.y))*${f4(RK)}; }`);
        break; }
      case 'mochiko': { // シマエナガのもち子：まっしろふわふわ・黒い羽と長いしっぽ
        const w = mat('#fbfaf7', 0, `col*=.9+.14*vn(lp*90.0)+.05*vn(lp*25.0);`), bk = mat('#2c2629', 0, `col*=.85+.25*vn(lp*70.0);`), br = mat('#8e6a5c', 0), k = mat('#141114', 1);
        ppart(SU('.06', E('0.,.18,0.', '.19,.175,.17'), E('0.,.3,.02', '.15,.12,.14')), w);
        ppart(U(`sdEll(vec3(mat2(.97,.24,-.24,.97)*((${Q}).xy-vec2(-.165,.16)),(${Q}).z+.03), vec3(.05,.1,.13))`, `sdEll(vec3(mat2(.97,-.24,.24,.97)*((${Q}).xy-vec2(.165,.16)),(${Q}).z+.03), vec3(.05,.1,.13))`, E('0.,.27,-.15', '.11,.07,.05')), bk);
        ppart(U(E('-.17,.15,.02', '.035,.06,.06'), E('.17,.15,.02', '.035,.06,.06')), br);
        ppart(U(`sdCap(${Q},vec3(-.02,.13,-.15),vec3(-.04,.07,-.5),.016)`, `sdCap(${Q},vec3(.02,.13,-.15),vec3(.04,.07,-.5),.016)`), bk);
        ppart(U(E('0.,.255,.175', '.016,.012,.02'), E('-.05,.0,.05', '.02,.012,.03'), E('.05,.0,.05', '.02,.012,.03')), k);
        petEyes(.058, .29, .145, .018); break; }
      case 'fox': { // きつね：オレンジの体・白いむね・先が黒い耳・ふさふさしっぽ
        const o = mat('#e5822f', 0, `col*=.9+.14*vn(lp*70.0);`), wt = mat('#f7f1e6', 0, `col*=.92+.1*vn(lp*70.0);`), dk = mat('#2a201c', 0), k = mat('#141014', 1);
        const ear = sg => `sdConeS(vec3((${Q}).x-(${sg}.08),(${Q}).y-.43,(${Q}).z-.03),.09,.05,.006)`;
        ppart(SU('.05', E('0.,.15,-.03', '.13,.15,.15'), E('0.,.35,.04', '.125,.105,.105'), ear('-'), ear(''), E('-.07,.03,.08', '.045,.03,.06'), E('.07,.03,.08', '.045,.03,.06')), o);
        ppart(SU('.03', E('0.,.2,.09', '.07,.1,.06'), E('0.,.32,.14', '.06,.045,.06'), E('0.,.3,.2', '.035,.03,.05')), wt);
        ppart(U(`max(${ear('-')}-.003, .5-(${Q}).y)`, `max(${ear('')}-.003, .5-(${Q}).y)`, E('-.07,.01,.1', '.035,.018,.035'), E('.07,.01,.1', '.035,.018,.035')), dk);
        ppart(`sdEll(vec3(mat2(.6,-.8,.8,.6)*((${Q}).xy-vec2(.16,.12)),(${Q}).z+.12), vec3(.08,.2,.08))`, o);
        ppart(`sdEll(vec3(mat2(.6,-.8,.8,.6)*((${Q}).xy-vec2(.3,.22)),(${Q}).z+.12), vec3(.06,.07,.06))`, wt);
        ppart(E('0.,.315,.245', '.018,.014,.013'), k);
        petEyes(.05, .37, .13, .02); break; }
      case 'frog': { // ヤドクガエル：青い体に黒いもよう
        const b = mat('#2f6fd8', 1, `col*=.95+.08*vn(lp*40.0); { vec3 q=pp(lq); float sp=vn(q*vec3(16.0,16.0,16.0)); if(sp>.62) col=vec3(.015); }`), dk = mat('#0f1830', 1), w = mat('#f4f4f6', 1), k = mat('#08080a', 1);
        ppart(SU('.06', E('0.,.11,0.', '.18,.11,.17'), E('0.,.17,.08', '.14,.08,.1'), E('-.16,.06,-.02', '.07,.06,.1'), E('.16,.06,-.02', '.07,.06,.1')), b);
        ppart(U(E('-.15,.015,.1', '.05,.015,.05'), E('.15,.015,.1', '.05,.015,.05'), E('-.19,.02,-.1', '.06,.018,.08'), E('.19,.02,-.1', '.06,.018,.08')), dk);
        ppart(U(S('-.075,.23,.1', '.055'), S('.075,.23,.1', '.055')), b);
        ppart(U(S('-.078,.24,.135', '.033'), S('.078,.24,.135', '.033')), k);
        ppart(U(S('-.068,.255,.16', '.009'), S('.088,.255,.16', '.009')), w);
        ppart(`max(max(abs(length(((${Q}).xy-vec2(0.,.2))*vec2(1.,1.6))-.09)-.004, abs((${Q}).z-.2)-.04), max(.13-(${Q}).y, -(${Q}).z+.12))`, dk); break; }
      case 'snake': { // ヘビ：アバターの体にぐるぐる巻きつく
        const y0 = Z.y0 + .2, y1 = (RND ? -.1 : .12), T = 2.2, pit = (y1 - y0) / T;
        const g = mat('#5fae3a', 0, `col*=.9+.1*vn(lp*50.0); { float a=atan(lp.x,lp.z); float dm=abs(fract(a*3.0+lp.y*4.0)-.5)+abs(fract(lp.y*9.0+a*.5)-.5); if(dm<.28) col=pow(vec3(.12,.32,.1),vec3(2.2)); }`);
        part(`length(vec2(body0(p)-.09, p.y-((${f4(y0)})+${f4(pit)}*clamp(floor((p.y-(${f4(y0)}))/${f4(pit)}-atan(p.x,p.z)/6.2832+.5)+atan(p.x,p.z)/6.2832,0.,${T}))))-.085`, g);
        const end = surf(72, y1, .09), hs = surf(60, y1 + .22, .22), hp = hs.p;
        part(`sdCap(p, ${v3(end.p)}, ${v3(hp)}, .08)`, g);
        part(`sdEll(frameQ(p, ${v3(hp)}, ${v3(hs.t)}, ${v3(hs.b)}, ${v3(hs.n)}), vec3(.14,.1,.16))`, g);
        const ey = mat('#f6e27a', 1), k = mat('#0c0c0c', 1), tg = mat('#d8303a', 0, 'em=.2;');
        const EP = sg => add(add(add(hp, hs.n, .09), hs.t, sg * .075), hs.b, .06);
        part(`min(length(p-${v3(EP(-1))})-.032, length(p-${v3(EP(1))})-.032)`, ey);
        part(`min(length(p-${v3(add(EP(-1), hs.n, .022))})-.016, length(p-${v3(add(EP(1), hs.n, .022))})-.016)`, k);
        part(`sdCap(p, ${v3(add(hp, hs.n, .15))}, ${v3(add(hp, hs.n, .27))}+${v3(hs.b)}*.03*sin(uT*9.0), .011)`, tg); break; }
      case 'gingerbread': { // ジンジャーブレッドマン：平たいクッキー・白いアイシング・ボタン
        const ck = mat('#b8743a', 0, `col*=.85+.2*vn(lp*70.0)+.05*vn(lp*200.0);`), ic = mat('#fbf8f2', 0, 'em=.12;'), bt = mat('#e3202c', 1);
        const sl = (d) => `max(${d}, abs((${Q}).z)-.035)`;
        ppart(sl(SU('.03', S('0.,.42,0.', '.1'), E('0.,.22,0.', '.1,.13,.2'), `sdCap(${Q},vec3(-.08,.28,0.),vec3(-.19,.33,0.),.045)`, `sdCap(${Q},vec3(.08,.28,0.),vec3(.19,.33,0.),.045)`, `sdCap(${Q},vec3(-.05,.12,0.),vec3(-.1,.02,0.),.05)`, `sdCap(${Q},vec3(.05,.12,0.),vec3(.1,.02,0.),.05)`)), ck);
        ppart(U(`max(abs(length((${Q}).xy-vec2(0.,.4))-.05)-.008, max((${Q}).y-.39, abs((${Q}).z-.036)-.006))`, ...[-1, 1].map(sg => `max(abs((${Q}).x-(${sg * .17}))-.008, max(abs((${Q}).y-.325)-.035, abs((${Q}).z-.036)-.006))`)), ic);
        ppart(U(S('0.,.26,.04', '.018'), S('0.,.19,.04', '.018')), bt);
        petEyes(.035, .44, .03, .022); break; }
      case 'present': { // プレゼント箱：リボン付きの箱がぴょこぴょこ跳ねる
        const J = `(${Q}-vec3(0.,.04*abs(sin(uT*3.0)),0.))`;
        const bx = mat('#2f7a46', 0, `col*=.9+.1*vn(lp*40.0);`), rb = mat('#e3202c', 1, 'em=.1;');
        ppart(`sdBox(${J}-vec3(0.,.16,0.), vec3(.15,.13,.15), .015)`, bx);
        ppart(U(`sdBox(${J}-vec3(0.,.16,0.), vec3(.035,.135,.155), .005)`, `sdBox(${J}-vec3(0.,.16,0.), vec3(.155,.135,.035), .005)`, `sdBox(${J}-vec3(0.,.3,0.), vec3(.17,.025,.17), .01)`), rb);
        ppart(U(E('-.07,.35,0.', '.07,.045,.03', J), E('.07,.35,0.', '.07,.045,.03', J), S('0.,.34,0.', '.03', J)), rb);
        petEyes(.05, .19, .15, .024, J); cheeks(.09, .15, .152, J); break; }
      case 'xtree': { // ミニツリー：てっぺんに光る星、きらめくオーナメント
        const lf = mat('#1f6b3a', 0, `col*=.8+.25*vn(lp*50.0);`), tr = mat('#6a4528'), st = mat('#ffd84a', 3, 'em=1.0;');
        const orn = mat('#ff3a4a', 2, `{ float h=hash(floor(lp*40.0)); col=h<.33?vec3(1.,.15,.2):h<.66?vec3(1.,.8,.2):vec3(.2,.5,1.); em=.4+.6*pow(.5+.5*sin(uT*4.0+h*30.0),3.0); }`);
        ppart(U(`sdConeS(${Q}-vec3(0.,.28,0.),.2,.17,.01)`, `sdConeS(${Q}-vec3(0.,.4,0.),.16,.13,.01)`, `sdConeS(${Q}-vec3(0.,.52,0.),.12,.09,.01)`), lf);
        ppart(`sdCyl(${Q}-vec3(0.,.04,0.), .045, .05, .005)`, tr);
        ppart(U(...[[.12, .16, .08], [-.1, .2, .11], [.02, .14, .17], [.08, .32, .08], [-.07, .34, .08], [.03, .44, .07], [-.13, .17, -.04]].map(([x, y, z]) => S(`${x},${y},${z}`, '.022'))), orn);
        ppart(`length(${Q}-vec3(0.,.71,0.))-(.05+.008*sin(uT*5.0))`, st);
        petEyes(.035, .3, .13, .02); break; }
      case 'd_skull': { // しゃれこうべ
        const b = mat('#d9cfba', 0, `{ vec3 q=pp(lp); col*=.75+.35*vn(lp*18.0); float ax=abs(q.x); float so=length((vec2(ax,q.y)-vec2(.072,.2))*vec2(1.,.92))-.052; float no=max(abs(q.x)*1.5+(q.y-.135)*.9-.02,-(q.y-.108)); if(q.z>0.){ if(so<0.){ col=mix(vec3(.55,.12,1.)*1.6,vec3(.01,.0,.02),smoothstep(.0,.034,length(vec2(ax,q.y)-vec2(.072,.195)))); em=1.0; } if(no<0.) {col=vec3(.01);em=1.0;} if(q.y<.085&&q.y>.0&&ax<.085){ if(abs(fract(q.x*26.0)-.5)>.4||abs(q.y-.048)<.006) col*=.12; } } float ck=abs(q.x-.05-.03*sin(q.y*40.0)); if(q.y>.27&&ck<.004) col*=.15; }`);
        ppart(SU('.045', E('0.,.225,-.02', '.17,.155,.175'), `sdBox(${Q}-vec3(0.,.07,.05), vec3(.085,.07,.08), .03)`, E('-.12,.15,.07', '.045,.035,.05'), E('.12,.15,.07', '.045,.035,.05')), b); break; }
      case 'l_firefly': { // 蛍
        const F = `(${Q}-vec3(.02*sin(uT*1.7),.36+.04*sin(uT*2.3),0.))`, bd = mat('#3a2c2a', 1, 'col*=.8+.4*vn(lp*40.0);'), gl = mat('#e8ff6a', 0, `{ vec3 q=pp(lp); col=mix(vec3(.45,.95,.05),vec3(1.2,1.25,.6),smoothstep(-.2,.9,n.z)); em=1.0; }`), rd = mat('#e0503a', 1), wg = mat('#eef6ff', 0, 'em=.55; col=mix(vec3(.75,.88,1.),vec3(1.),.4);');
        ppart(E('0.,-.09,-.03', '.115,.13,.11', F), gl); ppart(SU('.03', E('0.,.06,0.', '.1,.085,.095', F), E('0.,.15,.03', '.088,.075,.08', F)), bd); ppart(E('0.,.075,.02', '.104,.045,.095', F), rd);
        ppart(U(...[-1, 1].map(g => `min(sdEll(vec3(mat2(.62,${f4(g * .78)},${f4(-g * .78)},.62)*((${F}).xy-vec2(${f4(g * .17)},.12)),(${F}).z+.09+.05*sin(uT*22.0)*abs((${F}).x)), vec3(.055,.18,.012)), sdEll(vec3(mat2(.25,${f4(g * .97)},${f4(-g * .97)},.25)*((${F}).xy-vec2(${f4(g * .16)},.01)),(${F}).z+.09), vec3(.042,.14,.012)))`)), wg);
        ppart(U(...[-1, 1].map(g => `min(sdCap(${F},vec3(${f4(g * .035)},.2,.04),vec3(${f4(g * .09)},.3,.07),.009), length((${F})-vec3(${f4(g * .09)},.3,.07))-.018)`)), bd); petEyes(.037, '.155', .095, .026, F, '#fff7d8', '.9');
        if (!a.paura) { AURA = true; AUC = ['vec3(.12,.3,.0)', 'vec3(.75,1.,.25)']; AUK = 1.1; AUP = [3.0, .12, 7.5, .8]; AUW = '(.3+.5*fl)'; const c = `vec3(${f4(TY.PX)},${f4(TY.GY + .27 * 1.6)},${f4(TY.PZ)})`; fns.push(`float auraD(vec3 p){ return length(p-${c})-.2; }`) } break; }
      case 'l_sheep': { // 雲ひつじ
        const F = `(${Q}-vec3(0.,.05+.02*sin(uT*1.8),0.))`, w = mat('#f7f8ff', 0, `{ col=vec3(.86,.88,.95)*(.82+.2*n.y+.1*vn(lp*8.0)); em=.2; }`), fc = mat('#e9b98f', 0), hn = mat('#e0a836', 2), ck = mat('#f08a8a', 0, 'em=.2;');
        const b = [[0, .25, -.03, .165], [-.14, .22, -.04, .115], [.14, .22, -.04, .115], [-.08, .35, -.04, .115], [.09, .35, -.05, .11], [0, .15, .03, .13], [-.1, .13, -.06, .1], [.1, .13, -.06, .1], [0, .41, .0, .1], [0, .26, -.17, .12]];
        ppart(SU('.022', ...b.map(q => S(`${f4(q[0])},${f4(q[1])},${f4(q[2])}`, f4(q[3]), F))), w);
        ppart(SU('.03', E('0.,.285,.125', '.088,.095,.065', F), ...[-1, 1].map(g => `sdEll(vec3(mat2(.8,${f4(g * -.6)},${f4(g * .6)},.8)*((${F}).xy-vec2(${f4(g * .13)},.33)),(${F}).z-.08), vec3(.055,.026,.022))`)), fc);
        ppart(U(...[-1, 1].map(g => { const H = `((${F})-vec3(${f4(g * .15)},.385,.06))`; return `(length(vec2(length((${H}).yz*mat2(1.,0.,0.,1.))-.05,(${H}).x))-.024+.004*sin(atan((${H}).y,(${H}).z)*9.0))` })), hn);
        ppart(U(E('-.062,.262,.168', '.018,.012,.012', F), E('.062,.262,.168', '.018,.012,.012', F)), ck); petEyes(.036, '.3', .178, .0165, F); ppart(S('0.,.262,.192', '.012', F), mat('#7a3a34')); break; }
      case 'l_sprite': { // 光の精霊：四枚の羽と、めぐる光の粒
        const F = `(${Q}-vec3(0.,.34+.04*sin(uT*2.0),0.))`, b = mat('#fff2b0', 0, `{ col=mix(vec3(1.25,1.15,.8),vec3(1.,.52,.06),pow(1.0-clamp(n.z,0.,1.),1.1)); em=.95; }`), wg = mat('#cfe8ff', 0, `{ float e=vn(lp*30.0); col=mix(vec3(.45,.75,1.),vec3(1.,.95,.8),clamp(n.y*.5+.5+e*.3,0.,1.)); em=.62; }`);
        ppart(`smin(length(${F})-.13, sdConeS((${F})-vec3(.02*sin(uT*2.5),.17,-.01), .1, .06, .003), .05)`, b);
        ppart(U(...[-1, 1].flatMap(g => [[.8, .24, .06], [-.35, .16, -.07]].map(([t, l, y]) => `sdEll(vec3(mat2(${f4(Math.cos(t))},${f4(g * Math.sin(t))},${f4(-g * Math.sin(t))},${f4(Math.cos(t))})*(vec2((${F}).x,(${F}).y)-vec2(${f4(g * (.1 + l * .5 * Math.cos(t)))},${f4(y + l * .5 * Math.sin(t))})),(${F}).z+.05+.35*abs((${F}).x)*sin(uT*5.0)*.25), vec3(${f4(l * .55)},${f4(l * .24)},.012))`))), wg);
        ppart(U(...[0, 1, 2, 3].map(i => { const A = `(uT*1.3+${f4(i * 1.57)})`; return `(length((${F})-vec3(.27*cos(${A}),.12*sin(${A}*1.0+${f4(i)}),.2*sin(${A})))-.021)` })), b);
        petEyes(.045, '.015', .11, .024, F, '#5a2a04', '.6'); ppart(`max(abs(length((${F}).xy-vec2(0.,-.02))-.022)-.005, max((${F}).y+.025, abs((${F}).z-.123)-.02))`, mat('#5a2a04', 0, 'em=.6;'));
        if (!a.paura) { AURA = true; AUC = ['vec3(.5,.26,.03)', 'vec3(1.,.8,.4)']; AUK = 1.2; AUP = [3.4, .14, 8.0, 1.4]; AUW = '(.22+.7*fl)'; fns.push(`float auraD(vec3 p){ return length(p-vec3(${f4(TY.PX)},${f4(TY.GY + .34 * 1.75)},${f4(TY.PZ)}))-.22; }`) } break; }
      case 'l_unicorn': { // 一角獣：らせんの金の角と、暁色のたてがみ
        const w = mat('#f7f4ff', 0, `{ col=vec3(.88,.86,.92)*(.86+.12*vn(lp*20.0)); col+=vec3(.16,.10,.26)*pow(1.0-abs(n.z),2.4); em=.1; }`), gd = mat('#e6ac34', 2), mn = mat('#ff9ac0', 0, `{ vec3 q=pp(lp); float t=clamp(q.y*1.5+.25*sin(q.x*14.0+q.y*22.0+uT*1.2),0.,1.); col=mix(vec3(.38,.42,1.),mix(vec3(1.,.34,.55),vec3(1.,.74,.3),smoothstep(.45,1.,t)),smoothstep(.1,.55,t)); col*=.72+.4*sin(q.x*70.0+q.y*42.0+q.z*50.0)*.5+.2; em=.35; }`), pk = mat('#f3b8c4', 0);
        ppart(SU('.05', `sdRC(${Q},vec3(0.,.24,.07),vec3(0.,.24,-.14),.112,.105)`, `sdRC(${Q},vec3(0.,.28,.08),vec3(0.,.44,.15),.085,.06)`, ...[[-.062, .1], [.062, .1], [-.062, -.17], [.062, -.17]].map(([x, z]) => `sdRC(${Q},vec3(${x},.2,${z}),vec3(${x},.045,${z}),.046,.03)`)), w);
        ppart(U(...[[-.062, .1], [.062, .1], [-.062, -.17], [.062, -.17]].map(([x, z]) => `sdCyl(${Q}-vec3(${x},.022,${z}), .04, .024, .008)`)), gd);
        const H = `(${Q}-vec3(0.,.5+.008*sin(uT*2.2),.17))`;
        ppart(SU('.035', E('0.,.02,0.', '.082,.085,.09', H), `sdRC(${H},vec3(0.,.0,.05),vec3(0.,-.045,.15),.062,.045)`, ...[-1, 1].map(g => `sdConeS(vec3(mat2(.94,${f4(g * .34)},${f4(-g * .34)},.94)*((${H}).xy-vec2(${f4(g * .055)},.12)),(${H}).z+.02), .05, .026, .003)`)), w); ppart(E('0.,-.052,.165', '.043,.036,.036', H), pk);
        ppart(`sdConeS(vec3((${H}).x,mat2(.9,.43,-.43,.9)*((${H}).yz-vec2(.19,.085))), .13, .027, .002)+.0035*sin((${H}).y*120.0+atan((${H}).x,(${H}).z-.08)*1.0)`, mat('#ffca50', 2, 'em=.3;'));
        petEyes(.058, '.025', .062, .021, H, '#2a1a5a'); 
        ppart(SU('.03', ...[[0, .62, .11, .06], [-.05, .6, .1, .055], [-.09, .53, .08, .062], [-.105, .45, .09, .06], [-.12, .37, .1, .052], [-.13, .3, .12, .038], [.04, .6, .06, .055], [.07, .52, .02, .058], [.085, .43, .02, .05], [0, .56, .02, .07], [0, .46, .02, .07], [-.035, .6, .2, .036], [-.05, .555, .235, .024]].map(([x, y, z, r], i) => S(`${f4(x)}+.008*sin(uT*2.0+${i}.),${f4(y)},${f4(z)}`, f4(r)))), mn);
        ppart(SU('.03', `sdRC(${Q},vec3(0.,.3,-.22),vec3(.13+.03*sin(uT*2.0),.3,-.3),.035,.065)`, `sdRC(${Q},vec3(.13+.03*sin(uT*2.0),.3,-.3),vec3(.24+.04*sin(uT*2.0),.08,-.28),.065,.012)`), mn); break; }
      case 'l_phoenix': { // 不死鳥：燃える翼と長い尾羽
        const F = `(${Q}-vec3(0.,.4+.025*sin(uT*2.6),.02))`, FC = (a0, b0, c0, k = '1.0') => `{ vec3 q=pp(lp)-vec3(0.,.4,0.); float t=clamp(length(q*vec3(1.,1.,.8))*${k}+.18*vn(lp*9.0-vec3(0.,uT*2.4,0.)),0.,1.); col=t<.5?mix(${a0},${b0},t*2.0):mix(${b0},${c0},t*2.0-1.0); col*=.82+.3*vn(lp*vec3(40.0,18.0,40.0)); em=.82; }`;
        const b = mat('#ff9a2a', 0, FC('vec3(1.2,.95,.42)', 'vec3(1.,.5,.05)', 'vec3(.92,.2,.02)', '3.0')), w = mat('#ff7a1a', 0, FC('vec3(1.,.42,.04)', 'vec3(.95,.14,.02)', 'vec3(1.2,.82,.22)', '1.35')), gd = mat('#e6ac34', 2), ey = mat('#2a0a04', 1);
        ppart(SU('.05', `sdEll(vec3((${F}).x,mat2(.9,.43,-.43,.9)*(${F}).yz), vec3(.1,.14,.1))`, `sdRC(${F},vec3(0.,.08,.04),vec3(0.,.2,.08),.062,.05)`, S('0.,.235,.09', '.068', F)), b);
        fns.push(`float phxW(vec3 q){ q.x=abs(q.x); float A=.22*sin(uT*2.6); q.xy=mat2(cos(A),-sin(A),sin(A),cos(A))*q.xy; float b=length(q-vec3(.24,.14,0.))-.34; if(b>.12) return b; float d=sdRC(q,vec3(.05,.05,0.),vec3(.2,.17,-.02),.045,.03); for(int i=0;i<8;i++){ float t=float(i)/7.0; vec2 c=mix(vec2(.2,.18),vec2(.07,.05),t), l=q.xy-c; float an=mix(1.25,-.75,t), L=mix(.32,.2,t); vec2 u=vec2(dot(l,vec2(cos(an),sin(an))),dot(l,vec2(-sin(an),cos(an)))); u.y+=.25*u.x*u.x; float w=.036*sqrt(clamp(u.x*14.0+.2,0.,1.))*sqrt(clamp((L-u.x)/L*1.5,0.,1.)); d=min(d, max(max(abs(u.y)-w,-u.x),max(u.x-L, abs(q.z+.02-.005*float(i))-.012))); } return d*.8; }
float phxT(vec3 q){ float d=1e3; for(int i=0;i<3;i++){ float k=float(i)-1.0; vec3 l=q-vec3(0.,-.08,-.07); float y=clamp(-l.y,0.,.42); vec2 c=vec2(k*(.05+.5*y*y*1.6)+.02*sin(uT*2.4-y*9.0+k), -.12*sin(y*4.0)); float w=.022+.03*exp(-pow((y-.33)/.05,2.0)); d=min(d, max(length((l.xz-c)*vec2(1.,1.8))-w, max(l.y,-l.y-.42))); } return d*.7; }`);
        ppart(`phxW(${F}-vec3(0.,.03,-.03))`, w); ppart(`phxT(${F})`, w);
        ppart(U(...[-1, 0, 1].map(g => `sdRC(${F},vec3(${f4(g * .012)},.285,.07),vec3(${f4(g * .05)}+.01*sin(uT*3.0),${f4(g ? .37 : .41)},.0),.013,.022)`)), w);
        ppart(`sdConeS(vec3((${F}).x,(${F}).z-.175,(${F}).y-.225+3.0*max((${F}).z-.16,0.)*((${F}).z-.16)), .04, .026, .003)`, gd); ppart(U(S('-.05,.252,.135', '.0135', F), S('.05,.252,.135', '.0135', F)), ey);
        if (!a.paura) { AURA = true; AUC = ['vec3(.5,.10,.0)', 'vec3(1.,.55,.12)']; AUK = 1.2; AUP = [4.0, .26, 8.0, 2.8]; AUW = '(.05+1.6*fl*fl)'; fns.push(`float auraD(vec3 p){ return sdEll(p-vec3(${f4(TY.PX)},${f4(TY.GY + .75)},${f4(TY.PZ - .06)}), vec3(.42,.5,.16)); }`) } break; }
      case 'd_wisp': { // 人魂
        const F = `(${Q}-vec3(0.,.3+.05*sin(uT*2.1),0.))`, Wv = `(${F}+vec3(.05*sin(uT*3.2+(${F}).y*9.0)*clamp((${F}).y*4.0,0.,1.),0.,0.))`;
        const b = mat('#5fd6ff', 0, `{ vec3 q=pp(lp)-vec3(0.,.3+.05*sin(uT*2.1),0.); col=mix(vec3(.75,.98,1.),vec3(.04,.32,.95),smoothstep(-.06,.34,q.y+.12*vn(lp*9.0-vec3(0.,uT*2.0,0.)))); col=mix(col,vec3(.02,.12,.7),pow(1.0-abs(n.z),2.0)*.7); em=.95; }`);
        ppart(`smin(length(${Wv})-.15, sdConeS(${Wv}-vec3(0.,.22,0.), .17, .105, .004), .06)`, b);
        ppart(U(...[0, 1].map(i => { const A = `(uT*1.5+${f4(i * 3.14)})`; return `sdEll(${F}-vec3(.29*cos(${A}),.1*sin(${A})+.04,-.1), vec3(.035,.055,.035))` })), b);
        petEyes(.052, '.0', .125, .036, F, '#04081c', '1.0'); ppart(E('0.,-.055,.14', '.02,.028,.02', F), mat('#04081c', 0, 'em=1.0;'));
        if (!a.paura) { AURA = true; AUC = ['vec3(.0,.08,.5)', 'vec3(.25,.8,1.)']; AUK = 1.7; AUP = [4.6, .24, 12.0, 3.0]; AUW = '(.03+2.2*fl*fl*fl)';
          const RP = `vec3(${f4(TY.PX)},${f4(TY.GY + .52)},${f4(TY.PZ)})`; fns.push(`float auraD(vec3 p){ return sdEll(p-${RP}-vec3(0.,.14,0.), vec3(.36,.52,.36)); }`) }
        break; }
      case 'l_dove': { // 白鳩：雲にとまり、オリーブの枝をくわえる
        ppart(SU('.03', S('0.,.09,0.', '.12'), S('-.14,.07,.0', '.09'), S('.14,.075,.0', '.095'), S('.05,.1,.09', '.085'), S('-.07,.1,.08', '.08')), mat('#f2f6ff', 0, 'col=vec3(.82,.88,.97)*(.88+.14*n.y); em=.2;'));
        const F0 = `(${Q}-vec3(0.,.36+.008*sin(uT*2.4),-.02))`, F = `vec3(.96*(${F0}).x+.28*(${F0}).z,(${F0}).y,-.28*(${F0}).x+.96*(${F0}).z)`, k = mat('#ffffff', 0, `{ col=vec3(.90,.90,.92)*(.84+.18*vn(lp*vec3(50.0,30.0,50.0))); col+=vec3(.10,.14,.22)*pow(1.0-abs(n.z),2.0); em=.12; }`), gr = mat('#6a9a3a', 0);
        ppart(SU('.05', `sdEll(vec3((${F}).x,mat2(.8,.6,-.6,.8)*(${F}).yz), vec3(.105,.165,.11))`, S('0.,.17,.085', '.078', F), `sdEll(vec3((${F}).x,mat2(.4,.92,-.92,.4)*((${F}).yz-vec2(-.06,-.2))), vec3(.085,.13,.018))`), k);
        ppart(U(...[-1, 1].map(sg => `sdEll(vec3((${F}).x-(${f4(sg * .1)}),mat2(.55,.83,-.83,.55)*((${F}).yz-vec2(.02,-.09))), vec3(.028,.19,.085))`)), k);
        ppart(`sdConeS(vec3((${F}).x,(${F}).z-.18,(${F}).y-.155), .035, .022, .003)`, mat('#f0a04a', 1)); ppart(U(S('-.05,.195,.137', '.0165', F), S('.05,.195,.137', '.0165', F)), mat('#1c1420', 1));
        ppart(U(`sdCap(${F},vec3(-.09,.095,.2),vec3(.1,.115,.2),.006)`, ...[[-.085, .118, .7], [-.05, .078, -.6], [-.01, .13, .8], [.04, .085, -.6], [.085, .135, .7], [.115, .1, -.2]].map(([x, y, t]) => `sdEll(vec3(mat2(${f4(Math.cos(t))},${f4(Math.sin(t))},${f4(-Math.sin(t))},${f4(Math.cos(t))})*((${F}).xy-vec2(${x},${y})),(${F}).z-.2), vec3(.027,.0115,.009))`)), gr); break; }
      case 'd_raven': { // 大鴉：墓石にとまる
        const st = mat('#6d6a78', 0, `{ vec3 q=pp(lp); col*=.55+.6*vn(lp*13.0)*.7+.2*vn(lp*50.0); float cr=min(max(abs(q.x)-.014,abs(q.y-.16)-.075),max(abs(q.x)-.045,abs(q.y-.19)-.013)); if(q.z>0.&&cr<0.) col*=.2; col=mix(col,pow(vec3(.25,.35,.2),vec3(2.2)),smoothstep(.55,.8,vn(lp*7.0))*smoothstep(.2,.0,q.y)); }`);
        ppart(U(`sdBox(${Q}-vec3(0.,.13,-.03), vec3(.15,.13,.055), .015)`, `max(length((${Q}).xy-vec2(0.,.25))-.15, abs((${Q}).z+.03)-.055)`, `sdBox(${Q}-vec3(0.,.015,-.03), vec3(.2,.025,.1), .015)`), st);
        const F0 = `(${Q}-vec3(0.,.52+.008*sin(uT*2.4),-.02))`, F = `vec3(.76*(${F0}).x+.65*(${F0}).z,(${F0}).y,-.65*(${F0}).x+.76*(${F0}).z)`, k = mat('#1a1722', 0, `{ col*=.7+.7*vn(lp*vec3(50.0,30.0,50.0)); col+=vec3(.16,.06,.34)*pow(1.0-abs(n.z),1.6)+vec3(.0,.05,.09)*n.y; }`), bk2 = mat('#3a3640', 2), ey = mat('#ff1c34', 1, 'em=1.0;');
        ppart(SU('.05', `sdEll(vec3((${F}).x,mat2(.86,.5,-.5,.86)*(${F}).yz), vec3(.1,.155,.105))`, S('0.,.17,.07', '.082', F), `sdEll(vec3((${F}).x,mat2(.75,.66,-.66,.75)*((${F}).yz-vec2(-.14,-.13))), vec3(.05,.15,.022))`), k);
        ppart(U(...[-1, 1].map(sg => `sdEll(vec3((${F}).x-(${f4(sg * .095)}),mat2(.8,.6,-.6,.8)*((${F}).yz-vec2(-.02,-.05))), vec3(.03,.17,.085))`)), k);
        ppart(U(`sdConeS(vec3((${F}).x,(${F}).z-.225,(${F}).y-.165+3.5*((${F}).z-.14)*((${F}).z-.14)), .1, .036, .004)`, ...[-1, 1].map(sg => `sdCap(${F}, vec3(${f4(sg * .04)},-.11,.02), vec3(${f4(sg * .045)},-.14,.05), .012)`)), bk2);
        ppart(U(S('-.068,.19,.105', '.0145', F), S('.068,.19,.105', '.0145', F)), ey); break; }
      case 'd_cerberus': { // 冥府の番犬：三つ首、青い炎のたてがみ
        const f = mat('#1d1a24', 0, `{ col*=.65+.7*vn(lp*vec3(45.0,30.0,45.0)); col+=vec3(.02,.16,.3)*pow(1.0-abs(n.z),2.2); }`), fl = mat('#40c8ff', 0, `{ vec3 q=pp(lp); float k=vn(lp*8.0-vec3(0.,uT*2.6,0.)); col=mix(vec3(.02,.16,.85),vec3(.45,.95,1.),smoothstep(.3,.75,k)); em=.95; }`), ey = mat('#ff3a2a', 0, 'em=1.0; col*=1.4;'), ir = mat('#8d8a98', 2), nz = mat('#08070a', 1), th = mat('#f2ead8', 0, 'em=.2;');
        ppart(SU('.05', E('0.,.2,-.02', '.135,.17,.14'), E('-.12,.09,-.07', '.085,.095,.12'), E('.12,.09,-.07', '.085,.095,.12'), `sdRC(${Q},vec3(-.075,.24,.07),vec3(-.085,.03,.12),.052,.036)`, `sdRC(${Q},vec3(.075,.24,.07),vec3(.085,.03,.12),.052,.036)`, E('-.085,.022,.145', '.044,.026,.06'), E('.085,.022,.145', '.044,.026,.06'), E('-.15,.022,.04', '.045,.026,.075'), E('.15,.022,.04', '.045,.026,.075')), f);
        const HD = [[0, .53, .08, 0, 1.12], [-.205, .425, .05, -.55, .94], [.205, .425, .05, .55, .94]];
        HD.forEach(([x, y, z, w, sc], i) => {
          const cs = f4(Math.cos(w)), sn = f4(Math.sin(w)), q0 = `(${Q}-vec3(${x},${y}+.01*sin(uT*2.6+${f4(i * 1.7)}),${z}))`, H = `(vec3(${cs}*(${q0}).x-(${sn})*(${q0}).z,(${q0}).y,(${sn})*(${q0}).x+${cs}*(${q0}).z)/${sc})`, m = d => `(${d})*${sc}`;
          ppart(`smin(${m(SU('.03', E('0.,.02,0.', '.088,.08,.09', H), `sdRC(${H},vec3(0.,.0,.06),vec3(0.,-.022,.165),.052,.034)`, `sdRC(${H},vec3(0.,-.045,.05),vec3(0.,-.062,.135),.03,.018)`, ...[-1, 1].map(sg => `sdConeS(vec3(mat2(.95,${f4(sg * .3)},${f4(-sg * .3)},.95)*((${H}).xy-vec2(${f4(sg * .062)},.115)),(${H}).z+.01), .055, .032, .003)`)))}, sdRC(${Q},vec3(${f4(x * .35)},.28,0.),vec3(${x},${f4(y - .02)},${f4(z - .03)}),.095,.06), .05)`, f);
          ppart(m(U(S('-.037,.04,.075', '.0175', H), S('.037,.04,.075', '.0175', H))), ey); ppart(m(E('0.,-.005,.198', '.019,.015,.013', H)), nz);
          ppart(m(U(...[-1, 1].map(sg => `sdConeS(vec3((${H}).x-(${f4(sg * .024)}),-((${H}).y+.052),(${H}).z-.15), .018, .008, .0)`))), th);
          ppart(m(`sdEll(vec3((${H}).x,mat2(.8,-.6,.6,.8)*((${H}).yz-vec2(.09,-.09))), vec3(.105,.19,.06))+.05*vn((${H})*22.0-vec3(0.,uT*3.0,0.))-.012`), fl) });
        ppart(`sdRC(${Q},vec3(0.,.1,-.18),vec3(.12+.04*sin(uT*3.0),.42,-.3),.045,.03)+.03*vn(${Q}*20.0-vec3(0.,uT*3.0,0.))-.012`, fl);
        ppart(U(`length(vec2(length((${Q}).xz-vec2(0.,-.0))-.125,((${Q}).y-.315)))-.014`, ...[-40, 0, 40].map(g => `sdConeS(vec3((${Q}).x-(${f4(.13 * Math.sin(g * R))}),(${Q}).z-(${f4(.15 * Math.cos(g * R))}),-((${Q}).y-.325)), .03, .018, .001)`)), ir);
        if (!a.paura) { AURA = true; AUC = ['vec3(.0,.06,.42)', 'vec3(.2,.7,1.)']; AUK = 1.7; AUP = [4.6, .28, 11.0, 3.2]; AUW = '(.02+2.4*fl*fl*fl)*auraF(al)';
          const RP = `vec3(${f4(TY.PX)},${f4(TY.GY - .02)},${f4(TY.PZ - .1)})`; fns.push(`float auraD(vec3 p){ vec3 g=(p-${RP})/.68; float r=.8*(1.0-.55*clamp(g.y/2.6,0.,1.))+.05; return max(length(vec2(g.x,g.z*1.15))-r, max(g.y-2.6, -g.y+.02))*.68; }
float auraF(vec3 p){ vec3 g=(p-${RP})/.68; return smoothstep(2.6,.7,g.y)*smoothstep(-.02,.12,g.y); }`) }
        break; }
      case 'snowman': { // ゆきだるま：バケツの帽子・炭の目・にんじんの鼻
        const w = mat('#f7f9fc', 0, `col*=.93+.08*vn(lp*60.0); em=.08;`), k = mat('#1d1b1f', 0), c = mat('#f07a22', 0), bu = mat('#6b7f99', 1);
        ppart(U(S('0.,.14,0.', '.15'), S('0.,.35,.01', '.11')), w);
        ppart(U(`sdConeS(vec3((${Q}).x,(${Q}).y-.47,(${Q}).z),.07,.07,.055)`, `max(length(vec2(length((${Q}).xz)-.085,(${Q}).y-.448))-.012, 0.)`), bu);
        ppart(`sdCap(${Q},vec3(0.,.34,.1),vec3(0.,.33,.19),.016)`, c);
        ppart(U(S('-.04,.38,.095', '.014'), S('.04,.38,.095', '.014'), S('0.,.2,.145', '.016'), S('0.,.13,.15', '.016'), S('-.03,.305,.098', '.008'), S('0.,.298,.105', '.008'), S('.03,.305,.098', '.008')), k);
        ppart(U(`sdCap(${Q},vec3(-.1,.36,0.),vec3(-.22,.45,0.),.01)`, `sdCap(${Q},vec3(.1,.36,0.),vec3(.22,.45,0.),.01)`), mat('#5a3b22')); break; }
      case 'pumpkin': { // カボチャ：くりぬいた顔が中から光る
        const o = mat('#e8741c', 0, `{ vec3 q=pp(lq); float a=atan(q.x,q.z); col*=.78+.22*abs(sin(a*4.0)); if(length(q.xz)<.16 && q.y<.33) col=mix(col,vec3(1.,.55,.1),.0); }`), st = mat('#4f5f2a'), fl = mat('#ffcf4a', 0, `em=1.0; col=vec3(1.0,.72,.2)*(1.1+.25*sin(uT*9.0)*sin(uT*5.3));`);
        const ribs = `(length(vec2(length((${Q}).xz)*(1.0+.06*abs(sin(atan((${Q}).x,(${Q}).z)*4.0))), ((${Q}).y-.17)*1.25))-.2)`;
        const face = `min(min(sdConeS(vec3(((${Q}).x+.07)*1.0,(${Q}).y-.21,(${Q}).z-.2)*vec3(1.,-1.,1.),.05,.035,.0), sdConeS(vec3(((${Q}).x-.07),(${Q}).y-.21,(${Q}).z-.2)*vec3(1.,-1.,1.),.05,.035,.0)), max(abs((${Q}).y-.1-.025*abs(sin((${Q}).x*40.0)))-.025, abs((${Q}).x)-.12))`;
        ppart(`max(${ribs}, -max(${face}, -(${Q}).z+.05))`, o);
        ppart(`length(vec2(length((${Q}).xz)*1.05, ((${Q}).y-.17)*1.25))-.17`, fl);
        ppart(`sdCap(${Q},vec3(0.,.33,0.),vec3(.03,.42,-.01),.025)`, st); break; }
      case 'reindeer': { // トナカイ：ふせた体・枝わかれのツノ・赤い鼻
        const b = mat('#8a5a3a', 0, `col*=.9+.12*vn(lp*60.0);`), lt = mat('#e8d6b8', 0), ah = mat('#5a3a22', 0, `col*=.85+.2*vn(lp*80.0);`), rn = mat('#e2242c', 1, 'em=.25;'), k = mat('#141014', 1);
        ppart(SU('.06', E('0.,.11,-.08', '.14,.11,.22'), E('0.,.27,.14', '.1,.1,.1'), E('0.,.24,.22', '.06,.055,.07'), `sdCap(${Q},vec3(0.,.15,.05),vec3(0.,.24,.12),.07)`), b);
        ppart(SU('.03', E('0.,.08,.04', '.09,.07,.1'), E('0.,.22,.25', '.045,.04,.05')), lt);
        ppart(U(...[-1, 1].map(sg => `min(min(sdCap(${Q},vec3(${sg * .05},.34,.13),vec3(${sg * .13},.5,.08),.014), sdCap(${Q},vec3(${sg * .1},.44,.1),vec3(${sg * .05},.53,.13),.011)), sdCap(${Q},vec3(${sg * .13},.5,.08),vec3(${sg * .19},.55,.05),.01))`)), ah);
        ppart(U(E('-.1,.31,.1', '.05,.025,.02'), E('.1,.31,.1', '.05,.025,.02')), b);
        ppart(S('0.,.245,.29', '.03'), rn);
        ppart(U(E('-.08,.02,.18', '.03,.02,.05'), E('.08,.02,.18', '.03,.02,.05')), k);
        ppart(`sdEll(${Q}-vec3(0.,.16,-.31), vec3(.04,.05,.03))`, lt);
        petEyes(.05, .3, .21, .019); break; }
      case 'rabbit': { // うさぎ：しろくてまるい・長い耳
        const w = mat('#fbfafa', 0, `col*=.92+.1*vn(lp*80.0);`), pk = mat('#f6a7b8', 0, 'em=.12;');
        const ear = sg => `sdEll(vec3(mat2(.97,${sg}.24,${sg === '-' ? '' : '-'}.24,.97)*((${Q}).xy-vec2(${sg}.05,.5)), (${Q}).z-.0), vec3(.04,.14,.025))`;
        ppart(SU('.05', E('0.,.14,-.02', '.15,.14,.16'), S('0.,.32,.06', '.105'), ear('-'), ear(''), E('-.07,.025,.1', '.04,.025,.06'), E('.07,.025,.1', '.04,.025,.06'), S('0.,.1,-.17', '.05')), w);
        ppart(U(`max(${ear('-')}+.012, -(${Q}).z+.008)`, `max(${ear('')}+.012, -(${Q}).z+.008)`), pk);
        ppart(U(`sdEll(vec3(mat2(.97,-.24,.24,.97)*((${Q}).xy-vec2(-.05,.5)), (${Q}).z-.02), vec3(.022,.11,.008))`, `sdEll(vec3(mat2(.97,.24,-.24,.97)*((${Q}).xy-vec2(.05,.5)), (${Q}).z-.02), vec3(.022,.11,.008))`, E('0.,.31,.165', '.016,.012,.01')), pk);
        petEyes(.045, .34, .145, .02); cheeks(.07, .3, .14); break; }
      case 'bat': case 'angel': case 'bird': { // 右上を飛ぶシリーズ
        const F = `(${Q}-vec3(-.15,1.05+.07*sin(uT*2.3),0.))`;
        const wq = (sg, x, y, sp, amp) => { const A = `(${sg}.0*${amp}*sin(uT*${sp}.0))`; return `vec3(mat2(cos(${A}),-sin(${A}),sin(${A}),cos(${A}))*((${F}).xy-vec2(${sg * x},${y})),(${F}).z)` };
        if (a.pet === 'bat') {
          const b = mat('#2d2433', 0, `col*=.85+.2*vn(lp*70.0);`), m = mat('#3e2f47', 0), r = mat('#ff3b4a', 0, 'em=.9;'), wt = mat('#f4f0f4');
          ppart(SU('.04', S('0.,0.,0.', '.1', F), `sdConeS(vec3((${F}).x+.05,(${F}).y-.08,(${F}).z),.07,.03,.005)`, `sdConeS(vec3((${F}).x-.05,(${F}).y-.08,(${F}).z),.07,.03,.005)`), b);
          ppart(U(...[-1, 1].map(sg => { const W = wq(sg, .07, .02, 16, .55); return `min(max(sdEll(${W}-vec3(${sg * .14},-.01,0.),vec3(.16,.09,.008)), -min(length((${W}).xy-vec2(${sg * .09},-.11))-.05, length((${W}).xy-vec2(${sg * .2},-.1))-.05)), sdCap(${W}, vec3(0.), vec3(${sg * .27},.04,0.), .01))` })), m);
          ppart(U(S('-.035,.02,.085', '.016', F), S('.035,.02,.085', '.016', F)), r);
          ppart(U(`sdConeS(vec3((${F}).x+.02,-((${F}).y+.04),(${F}).z-.09),.025,.008,.0)`, `sdConeS(vec3((${F}).x-.02,-((${F}).y+.04),(${F}).z-.09),.025,.008,.0)`), wt);
        } else if (a.pet === 'angel') {
          const b = mat('#fff8ef', 0, `col*=.95+.06*vn(lp*60.0); em=.15;`), fw = mat('#ffffff', 0, `col*=.9+.12*vn(lp*90.0); em=.2;`), g = mat('#ffe27a', 3);
          ppart(S('0.,0.,0.', '.11', F), b);
          ppart(`sdTorP((${F})-vec3(0.,.17+.015*sin(uT*3.0),0.), vec2(.065,.013))`, g);
          ppart(U(...[-1, 1].map(sg => { const W = wq(sg, .08, .03, 7, .35); return [[.08, .04, .09, .05], [.07, -.01, .08, .04], [.05, -.05, .06, .03]].map(([x, y, rx, ry]) => `sdEll(${W}-vec3(${sg * x},${y},-.02),vec3(${rx},${ry},.02))`).reduce((x, y) => `min(${x},${y})`) })), fw);
          petEyes(.035, .01, .085, .018, F); cheeks(.06, -.025, .09, F);
        } else {
          const b = mat('#4f8fd8', 0, `col*=.9+.12*vn(lp*80.0);`), be = mat('#f4f0e6'), k = mat('#f0a032', 1);
          ppart(SU('.05', E('0.,0.,0.', '.09,.085,.12', F), S('0.,.06,.09', '.07', F), `sdEll(${F}-vec3(0.,.02,-.17), vec3(.05,.015,.09))`), b);
          ppart(E('0.,-.02,.05', '.065,.06,.07', F), be);
          ppart(U(...[-1, 1].map(sg => { const W = wq(sg, .07, .03, 13, .6); return `sdEll(${W}-vec3(${sg * .1},0.,-.01),vec3(.11,.025,.06))` })), b);
          ppart(`sdConeS(vec3((${F}).x,(${F}).y-.06,-((${F}).z-.2))*vec3(1.,1.,1.),.04,.022,.0)`, k);
          petEyes(.042, .08, .13, .017, F);
        }
        break; }
      case 'bigrock': { // 大岩：アバターの2倍ある岩にカラフルなホールド
        const RP = `vec3(-.35,${f4(TY.GY)},-1.6)`;
        const rk = mat('#8f8a84', 0, `col*=.7+.35*vn(lp*6.0)+.12*vn(lp*30.0); { float st=vn(lp*2.0+vec3(3.0)); col*=.9+.15*st; }`);
        part(`max((length((p-${RP}-vec3(0.,2.3,0.))/vec3(1.55,2.55,1.15))-1.0)*1.1+.06*vn(p*2.5)+.03*vn(p*7.0), ${f4(TY.GY)}-p.y)`, rk);
        const cols = ['#e83a5a', '#f4c534', '#3ab06a', '#3a7be8', '#a84ae8', '#f07a22'];
        [[.0, 4.1, 1.0], [-.6, 3.4, 1.3], [.6, 3.0, 1.2], [-.3, 2.4, 1.1], [.85, 2.0, 1.0], [-.95, 1.6, 1.4]].forEach(([x, y, sz], i) => {
          const cy = 2.3, zz = Math.sqrt(Math.max(0, 1 - (x / 1.55) ** 2 - ((y - cy) / 2.55) ** 2)) * 1.15;
          const P = [-.35 + x, TYPES[CUR].GY + y, -1.6 + zz];
          part(`sdEll(p-${v3(P)}, vec3(${f4(.15 * sz)},${f4(.11 * sz)},${f4(.1 * sz)}))`, mat(cols[i], 0, `col*=.92+.1*vn(lp*40.0);`));
        }); break; }
      case 'ryudai': { // リューダイ：のっぽの棒人間（腰に手）
        const X = 1.45, Zz = .05, GY = TYPES[CUR].GY, H = 4.2;
        const P = (x, y, z = 0) => v3([X + x, GY + y * H, Zz + z]);
        const k = mat('#1b1a1d', 0), sk = mat('#f3d6bb', 0), wt = mat('#fbfbfb', 0), hr = mat('#1e1712', 0, `col*=.8+.3*vn(lp*50.0);`);
        part(`min(sdCap(p, ${P(-.07, .02)}, ${P(-.07, .45)}, .045), sdCap(p, ${P(.07, .02)}, ${P(.07, .45)}, .045))`, k);
        part(`min(sdEll(p-${P(-.08, .01, .06)}, vec3(.1,.04,.14)), sdEll(p-${P(.08, .01, .06)}, vec3(.1,.04,.14)))`, k);
        part(`sdEll(p-${P(0, .63)}, vec3(.16,${f4(.2 * H)},.12))`, wt);
        part(`min(min(sdCap(p, ${P(-.12, .78)}, ${P(-.3, .64)}, .04), sdCap(p, ${P(-.3, .64)}, ${P(-.13, .52)}, .04)), min(sdCap(p, ${P(.12, .78)}, ${P(.3, .64)}, .04), sdCap(p, ${P(.3, .64)}, ${P(.13, .52)}, .04)))`, k);
        part(`sdCap(p, ${P(0, .82)}, ${P(0, .86)}, .05)`, sk);
        part(`length(p-${P(0, .91)})-.24`, sk);
        part(`max(length(p-${P(0, .925, -.02)})-.26, -(p.y-(${f4(GY + .93 * H)})))`, hr);
        part(`min(length(p-${P(-.08, .915, .22)})-.03, length(p-${P(.08, .915, .22)})-.03)`, k);
        part(`max(max(abs(length((p-${P(0, .9, .2)}).xy)-.09)-.012, abs(p.z-(${f4(Zz + .21)}))-.04), p.y-(${f4(GY + .89 * H)}))`, k); break; }
      case 'mj_haku': case 'mj_hatsu': case 'mj_chun': case 'mj_ton': case 'mj_nan': case 'mj_sha': case 'mj_pei': case 'mj_aka5': { // 麻雀牌：象牙色の表と緑の背
        const R = `((${Q}-vec3(0.,.178,0.))/1.3)`, RT = `vec3(mat2(.94,-.34,.34,.94)*(${R}).xz, (${R}).y).xzy`;
        const GL = { mj_hatsu: ['發', '.05,.42,.2'], mj_chun: ['中', '.78,.06,.08'], mj_ton: ['東', '.05,.06,.14'], mj_nan: ['南', '.05,.06,.14'], mj_sha: ['西', '.05,.06,.14'], mj_pei: ['北', '.05,.06,.14'] }[a.pet];
        const rq = `vec3 q0=(pp(lq)-vec3(0.,.178,0.))/1.3; vec3 q=vec3(mat2(.94,-.34,.34,.94)*q0.xz, q0.y).xzy;`;
        let face = '';
        if (GL) { TEX.pet = GL[0]; TEX.petFont = '900 50px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",serif'; face = `if(q.z>.055){ float vv=(q.y+.15)/.3; vec2 uv=vec2(.5+q.x*1.75, .5+(1.0-clamp(vv,0.,1.))*.5); float a=texture2D(uTex, uv).a*step(0.,vv)*step(vv,1.)*step(abs(q.x),.09); col=mix(col, pow(vec3(${GL[1]}),vec3(2.2)), a); kd=mix(kd,.7,a); }` }
        if (a.pet === 'mj_aka5') face = `if(q.z>.055){ vec2 cs[5]; cs[0]=vec2(-.048,.068); cs[1]=vec2(.048,.068); cs[2]=vec2(0.,0.); cs[3]=vec2(-.048,-.068); cs[4]=vec2(.048,-.068); vec3 rd=pow(vec3(.82,.08,.1),vec3(2.2)); for(int i=0;i<5;i++){ vec2 e=q.xy-cs[i]; float d=length(e); float an=atan(e.y,e.x); vec2 pe=vec2(cos(floor(an/.7854+.5)*.7854),sin(floor(an/.7854+.5)*.7854))*.0215; float k=step(d,.035)*(1.0-step(d,.0305)) + step(length(e-pe),.0052) + step(d,.0115)*(1.0-step(d,.0075)) + step(d,.0038); col=mix(col, rd, clamp(k,0.,1.)); kd=mix(kd,.5,clamp(k,0.,1.)); } }`;
        const iv = mat('#e9e6e0', 2, `col*=.97+.04*vn(lp*120.0); { ${rq} ${face} }`), gr = mat('#18a066', 2, `col*=.85+.25*vn(lp*400.0);`);
        ppart(`sdBox(${RT}-vec3(0.,0.,.022), vec3(.098,.132,.042), .018)*1.3`, iv);
        ppart(`sdBox(${RT}-vec3(0.,0.,-.046), vec3(.098,.132,.026), .018)*1.3`, gr);
        break; }
      case 'chalk': { // チョークのおばけ：粉っぽい白いもやもや
        const b = mat('#f5f3ee', 0, `col*=.82+.25*vn(lp*60.0); em=.18;`), G = `(${Q}-vec3(0.,.32+.05*sin(uT*1.7),0.))`;
        ppart(SU('.07', E('0.,.12,0.', '.19,.19,.17', G), S('-.12,-.05,.02', '.09', G), S('.12,-.06,0.', '.08', G), E('.02,-.12,-.03', '.08,.07,.08', G), S('-.14,.18,-.02', '.07', G), S('.13,.2,-.03', '.06', G)), b);
        ppart(U(S(`.24,${'-.2'}+.08*fract(uT*.5),.05`, '.03', G), S(`-.22,${'-.24'}+.08*fract(uT*.5+.5),-.04`, '.025', G), S(`.05,${'-.3'}+.1*fract(uT*.4+.25),.1`, '.02', G)), b);
        petEyes(.065, .16, .15, .03, G); break; }
      case 'goldhold': { // 金のホールド（高精度）：ざらざらの握り面と磨いた縁、六角ボルトと座金、きらめき
        const H = `(vec3(mat2(cos(uT*.8),-sin(uT*.8),sin(uT*.8),cos(uT*.8))*(${Q}-vec3(0.,.38+.06*sin(uT*2.0),0.)).xz, (${Q}-vec3(0.,.38+.06*sin(uT*2.0),0.)).y).xzy)`;
        const gd = mat('#f2c230', 4, `{ float g=vn(lp*140.0)*.6+vn(lp*60.0)*.4; float grip=smoothstep(.35,.7,vn(lp*7.0)); col*=mix(1.0, .72+.3*g, grip); vec3 sc=lp*26.0, sci=floor(sc); float sh=hash(sci+2.0); vec3 sf=fract(sc)-.5; float sd=length(sf); float sp=smoothstep(.16,.0,sd)*pow(.5+.5*sin(uT*3.0+sh*60.0),8.0)*step(.88,sh); float cr=smoothstep(.03,.0,min(abs(sf.x),abs(sf.y)))*smoothstep(.45,.0,sd)*pow(.5+.5*sin(uT*3.0+sh*60.0),8.0)*step(.88,sh); col+=vec3(1.5,1.3,.9)*(sp+cr*.8); em=(sp+cr)*.8; }`);
        const steel = mat('#9aa0aa', 4), dark = mat('#141416', 0);
        const shape = SU('.06', E('0.,0.,0.', '.22,.17,.13', H), E('.15,.08,.02', '.11,.1,.09', H), E('-.13,-.07,.03', '.12,.09,.09', H), E('-.06,.11,.0', '.1,.07,.08', H), E('.05,-.1,.02', '.08,.06,.07', H));
        ppart(`max(${shape}-.004*vn(${H}*40.0), -(${H}).z-.05)`, gd);
        ppart(`max(length(vec2((${H}).x-.01,(${H}).y+.01))-.05, abs((${H}).z-.115)-.008)`, steel);
        ppart(`max(max(max(abs((${H}).x-.01)*.866+abs((${H}).y+.01)*.5, abs((${H}).y+.01))-.028, abs((${H}).z-.13)-.014), -(length(vec2((${H}).x-.01,(${H}).y+.01))-.01))`, steel);
        ppart(`max(length(vec2((${H}).x-.01,(${H}).y+.01))-.016, abs((${H}).z-.135)-.012)`, dark);
        break; }
      case 'hold': { // ホールドの妖精：ボルト穴のあるカラフルなホールドに羽
        const c = mat('#ff5aa8', 0, `col*=.82+.3*vn(lp*70.0);`), w = mat('#e9f6ff', 1, 'em=.35;'), bt = mat('#9aa0a8', 2);
        const H = `(${Q}-vec3(0.,.36+.07*sin(uT*2.3),0.))`;
        ppart(`max(${SU('.05', E('0.,0.,0.', '.2,.16,.13', H), E('.13,.07,.02', '.1,.09,.08', H), E('-.12,-.06,.03', '.11,.08,.08', H))}, -(${H}).z-.05)`, c);
        ppart(`max(length(vec2((${H}).x-.01,(${H}).y+.06))-.04, abs((${H}).z-.12)-.03)`, bt);
        const wg = sg => `sdBox(vec3(mat2(.8,${sg}.6,${sg === '-' ? '' : '-'}.6,.8)*((${H}).xy-vec2(${sg}.2,.12)), (${H}).z+.03), vec3(.13,.06+.02*sin(uT*14.0),.006), .04)`;
        ppart(U(wg('-'), wg('')), w);
        petEyes(.065, .07, .13, .03, H); break; }
    }
    PSH = 0; PAU = false;
    // ---- ペットのオーラ（Lv.3で解放）：ふちが金色に光り、金色の炎がゆらゆら立ちのぼる ----
    if (a.paura && a.pet && a.pet !== 'none' && !AURA && !BIGPET.includes(a.pet)) {
      const fly = ['ghost', 'bird', 'bat', 'angel'].includes(a.pet), RK = .5;
      const RP = `vec3(${f4(TY.PX + (fly ? -.15 * 1.4 : 0))},${f4(TY.GY + (fly ? .9 * 1.4 : -.02))},${f4(TY.PZ)})`;
      AURA = true; AUC = ['vec3(.55,.22,.02)', 'vec3(1.0,.86,.35)']; AUK = 2.6; AUP = [4.6, .28, 11.0, 3.2]; AUW = '(.03+2.6*fl*fl*fl)*auraF(al)';
      fns.push(`float auraD(vec3 p){ vec3 g=(p-${RP})/${f4(RK)}; float r=.6*(1.0-.6*clamp(g.y/2.3,0.,1.))+.06; return max(length(vec2(g.x,g.z*1.15))-r, max(g.y-2.3, -g.y+.02))*${f4(RK)}; }
float auraF(vec3 p){ vec3 g=(p-${RP})/${f4(RK)}; return smoothstep(2.3,.6,g.y)*smoothstep(-.02,.12,g.y)*(.6+.5*smoothstep(.2,1.,g.y)); }`);
    }
    const capeFn = RND ? `float capeD(vec3 p){ float u=clamp((.36-p.y)/1.56,0.,1.); float rc=.95+.06*u+.32*u*u+.03*sin(atan(p.x,-p.z)*7.0+uT*1.5)*u;
  float d=abs(plen8(vec2(p.x,p.z/.94))-rc)-.028; float ang=abs(atan(p.x,-p.z)); d=max(d,(ang-(1.25+.25*u))*rc); d=max(d,p.y-.36); d=max(d,-1.12-p.y); return d*.8; }\n` : `float capeD(vec3 p){ float u=clamp((.62-p.y)/2.1,0.,1.); float qy=clamp(p.y,-.9,.62)-${BC}; float rb=(qy>0.?${TOPX}:${BOTX})*sqrt(max(0.,1.-qy*qy/${(BRY * BRY).toFixed(4)}));
  float rc=rb+.08+.3*u*u+.03*sin(atan(p.x,-p.z)*7.0+uT*1.5)*u;
  float d=abs(plen8(vec2(p.x,p.z/.88))-rc)-.028; float ang=abs(atan(p.x,-p.z)); d=max(d,(ang-(1.15+.2*u))*rc); d=max(d,p.y-.62); d=max(d,-.92-p.y); return d*.8; }\n`;


    // ---- 無貌：長身の人型。頭・服・背中は今のアイテムを縮めて体に合わせる ----
    if (TALL) {
      const robe = a.cloth === 'd_robe' || VST, arm = a.cloth === 'd_armor' || PAL, cov = a.hat === 'd_hood' || (a.cloth === 'd_armor' && (!a.hat || a.hat === 'none')), G = TY.GY, M = 'vec3(abs(p.x),p.yz)', special = gal || rbw || plat || aur || abyss || metalB || a.color === 'd_iron' || /^l_(pearl|amber|glass|dawn)$/.test(a.color);
      pre.push(`float smax(float a,float b,float k){ return -smin(-a,-b,k); }
float headH(vec3 q){ float b=length(q-vec3(0.,.66,0.))-1.0; if(b>.5) return b; vec3 m=vec3(abs(q.x),q.yz);
  float d=sdEll(q-vec3(0.,.88,-.1),vec3(.50,.55,.62));
  d=smin(d, sdEll(q-vec3(0.,.34,.14),vec3(.355,.46,.40)), .16); d=smin(d, sdRC(m,vec3(.30,.16,-.02),vec3(.09,-.06,.36),.10,.10), .13);
  d=smin(d, length(q-vec3(0.,-.03,.43))-.095, .10); d=smin(d, sdRC(m,vec3(.29,.47,.38),vec3(.45,.56,.08),.065,.05), .13);
  d=smin(d, sdRC(m,vec3(.04,.83,.545),vec3(.36,.80,.36),.058,.05), .09);
  d=smax(d, -sdEll(m-vec3(.195,.655,.60),vec3(.135,.095,.12)), .05); d=smax(d, -sdEll(m-vec3(.47,.26,.34),vec3(.07,.2,.2)), .14); d=smax(d, -sdEll(m-vec3(.56,.92,.30),vec3(.10,.16,.2)), .09);
  d=smin(d, sdEll(q-vec3(0.,.30,.20),vec3(.30,.44,.385)), .14); d=smin(d, sdRC(q,vec3(0.,.70,.49),vec3(0.,.22,.47),.05,.10), .16);
  return d*.75; }`);
pre.push(`float tallB(vec3 p){ vec3 m=${M}; float b=min(sdRC(p,vec3(0.,1.45,0.),vec3(0.,-.80,.05),.33,.31), sdCap(m,vec3(.36,1.24,-.02),vec3(.50,-.22,.2),.17)); if(b>.12) return b;
  float d=sdRC(p,vec3(0.,1.60,.0),vec3(0.,1.34,-.03),.088,.105);
  d=smin(d, sdRC(m,vec3(.05,1.46,-.05),vec3(.27,1.33,-.04),.06,.075), .07);
  float ch=smin(sdEll(p-vec3(0.,1.14,-.03),vec3(.285,.27,.18)), sdEll(p-vec3(0.,.98,-.02),vec3(.235,.27,.155)), .08);
  ch=smin(ch, sdEll(vec3(mat2(.97,.24,-.24,.97)*(m.xy-vec2(.125,1.20)),m.z-.085),vec3(.15,.095,.062)), .06); ch=smin(ch, sdEll(m-vec3(.22,1.05,-.06),vec3(.09,.2,.1)), .06);
  ch=smin(ch, sdRC(p,vec3(0.,.86,-.01),vec3(0.,.50,0.),.165,.165), .10); ch=smin(ch, sdEll(p-vec3(0.,.40,0.),vec3(.225,.155,.155)), .07);
  { float y=p.y; float ab=smoothstep(.52,.62,y)*smoothstep(1.06,.98,y)*step(0.,p.z)*smoothstep(.16,.10,abs(p.x)); ch+=ab*(.013*exp(-abs(p.x)*70.0)+.010*pow(.5+.5*cos((y-.60)*48.0),6.0)); ch+=.010*sin((y+.5*abs(p.x))*52.0)*smoothstep(.80,.88,y)*smoothstep(1.06,.98,y)*smoothstep(.13,.19,abs(p.x))*smoothstep(-.1,.0,p.z); }
  d=smin(d,ch,.05); d=smin(d,sdCap(m,vec3(.03,1.345,.09),vec3(.29,1.36,.02),.022),.03); d=smin(d,sdEll(m-vec3(.345,1.275,-.02),vec3(.105,.135,.115)),.05);
  vec3 a=vec3(abs(p.x),p.yz); float s=sign(p.x); vec3 El=vec3(.455,.70,-.05), Wr=vec3(.49+.02*s,.12+.04*s,.13+.05*s);
  float ar=min(sdRC(a,vec3(.37,1.24,-.02),El,.082,.06), sdRC(a,El,Wr,.064,.040)); ar=smin(ar, sdEll(a-vec3(.40,1.03,.02),vec3(.07,.14,.075)), .04); ar=smin(ar, sdEll(a-mix(El,Wr,.25),vec3(.068,.15,.068)), .04);
  ar=smin(ar,sdEll(a-Wr-vec3(.0,-.085,.02),vec3(.062,.095,.038)),.035);
  for(int i=0;i<4;i++){ float k=float(i)-1.5; vec3 A=Wr+vec3(k*.032,-.155,.03), B=A+vec3(k*.018,-.13+.012*abs(k),.03), C=B+vec3(k*.002,-.15+.02*abs(k),-.02); ar=smin(ar,min(sdRC(a,A,B,.0215,.0185),sdRC(a,B,C,.0185,.006)),.014); }
  { vec3 A=Wr+vec3(-.045,-.06,.04), B=A+vec3(-.05,-.10,.045); ar=smin(ar,min(sdRC(a,A,B,.023,.019),sdRC(a,B,B+vec3(.0,-.10,.0),.019,.007)),.014); }
  d=smin(d,ar,.03);
  vec3 K=vec3(.17,-.27,.05), F=vec3(.17,${f4(G + .08)},-.04); float lg=min(sdRC(m,vec3(.125,.34,0.),K,.142,.078), sdRC(m,K,F,.074,.046)); lg=smin(lg,sdEll(m-vec3(.175,-.52,-.03),vec3(.078,.17,.085)),.04); lg=smin(lg,sdEll(m-vec3(.15,.05,.05),vec3(.115,.25,.10)),.05); lg=smin(lg,length(m-K-vec3(0.,.0,.03))-.066,.03);
  lg=smin(lg,sdRC(m,F+vec3(0.,-.01,-.03),F+vec3(.03,-.04,.22),.062,.042),.04); for(int i=0;i<3;i++){ float k=float(i)-1.; vec3 A=F+vec3(.03+k*.03,-.035,.25); lg=smin(lg,sdRC(m,A,A+vec3(k*.012,-.012,.07),.026,.012),.01); }
  d=smin(d,lg,.05);
  return d*.7; }`);
      const HX = [1.53, .285, .285, .05], CX2 = robe ? [.78, .47, 1.78, 0] : [1.07, .475, .84, 0];
      // 背中のアイテムごとの置き場所 [高さ, 横の縮み, 縦の縮み, 前後]
      const BX = { t_round: [.76, .6, .6, .26], t_point: [.76, .6, .6, .26], t_devil: [.76, .7, .7, .3], t_cat: [.76, .7, .7, .3], t_fox: [.76, .7, .7, .3], t_stripe: [.76, .7, .7, .3], w_angel: [.95, .72, .72, .26], w_bat: [.95, .72, .72, .26], d_wings: [.93, .74, .74, .26], b_cape: [.60, .47, 1.3, .01], scythe: [.72, .86, .86, .34], d_sword: [.93, .74, .74, .36], d_coffin: [.86, .74, .74, .34], b_chalkbag: [.62, .5, .5, .2], backpack: [1.12, .6, .6, .27], shoulder: [.62, .62, .62, .06] }[a.back] || [.93, .74, .74, .26];
      const X = { h: HX, H: cov ? HX : [1.475, .285, .285, .03], c: CX2, b: BX };
      const shirtF = (n, [t, sx, sy, z]) => pre.push(`float shirt${n}(vec3 p){ return tallB(p*vec3(${f4(sx)},${f4(sy)},${f4(sx)})+vec3(0.,${f4(t)},${f4(z)}))/${f4(Math.min(sx, sy))}; }`);
      shirtF('c', CX2); shirtF('b', BX);
      if (a.back === 'b_chalkbag') { const i = parts.findIndex(q => q.sec === 'b' && q.d.startsWith('length(vec2(length((p-')); if (i >= 0) parts.splice(i, 1) }
      parts.find(q => q.id === BODY).d = 'headH(p)';
      parts.forEach((q, i) => { const k = /helmD|hornD/.test(q.d) ? 'h' : q.sec; q.k = k; if (!X[k]) return; const [t, sx, sy, z] = X[k];
        fns.push(`float hw${i}(vec3 p){ return ${q.d}; }`); q.d = `hw${i}((p-vec3(0.,${f4(t)},${f4(z)}))/vec3(${f4(sx)},${f4(sy)},${f4(sx)}))*${f4(Math.min(sx, sy))}`; });
      mats.forEach((m, i) => { const q = parts.find(z => z.id === i), k = q ? q.k : m.sec; if (X[k]) m.xf = X[k] });
      SEC = 'z';
      const flesh = v => `{ vec3 q=${v}; float m=vn(q*8.0), f=vn(q*vec3(50.0,20.0,50.0)); col=uBase*(.62+.34*m+.10*f); col=mix(col, uBase*vec3(.62,.36,.44), smoothstep(.5,.8,vn(q*4.3+2.0))*.6); float w=smoothstep(.035,.0,abs(vn(q*vec3(9.0,4.0,9.0))-.5)); col*=1.0-.10*w; }`;
      const sk = mat(null, mats[BODY].k, special ? mats[BODY].code : 'col=uBase;' + flesh('lp'));
      mats[BODY].code = special ? `{ vec3 lp=lq0; ${mats[BODY].code} }` : 'col=uBase;' + flesh('lq0');
      part('tallB(p)', sk);
      const cl = { suit: '#2a2f45', prisoner: '#f2efe8', shirt_tie: '#3b3f4d', shirt_bow: '#2b2a33', apron: '#4a4452', simple: '#3a3d4a', c_hold: '#3a3d4a' }[a.cloth];
      if (robe) {
        const sl = VST ? mat('#e9e4d8', 0, `{ float w=vn(lp*vec3(70.0,110.0,70.0)); col=vec3(.80,.77,.70)*(.80+.3*w); if(lp.y<.36||abs(lp.y-(.93+.05*sin(atan(lp.x,lp.z)*7.0)))<.018){ col=vec3(.70,.40,.05); kind=2.0; } }`) : mat('#15111d', 0, `{ float w=vn(lp*vec3(70.0,110.0,70.0)); col=pow(vec3(.11,.095,.15),vec3(2.2))*(.5+1.0*w)+pow(vec3(.32,.27,.46),vec3(2.2))*pow(1.0-abs(n.z),2.6)*.8; }`);
        part(`max(min(sdRC(${M},vec3(.34,1.26,-.02),vec3(.455,.70,-.05),.135,.115), sdRC(${M},vec3(.455,.70,-.05),vec3(.49,.24,.1),.115,.18))+.012*sin(p.y*20.0+p.x*30.0), .27+.05*sin(p.x*40.0)-p.y)*.8`, sl);
        // 肩から胸をおおう外套（首もとまで）
        fns.push(`float mantle(vec3 p){ if(p.y<.6) return .15+(.6-p.y); if(p.y>1.8) return p.y-1.65; float a=atan(p.x,p.z), u=clamp((1.54-p.y)/.70,0.,1.); float r=.12+.45*smoothstep(-.04,.36,u)+.05*u+(.022*sin(a*9.0+.8*sin(p.y*6.0))+.010*sin(a*21.0))*smoothstep(.2,.9,u); float d=(length(vec2(p.x,(p.z+.01)*1.32))-r)*.62; return max(max(d,p.y-1.55), .84+.05*sin(a*7.0)+.09*vn(vec3(a*8.0,1.,1.))-p.y)*.9; }`);
        part('mantle(p)', sl);
      } else {
        // ズボン（服なしは破れたズボン）
        pre.push(`float pant(vec3 p){ vec3 m=${M}; float pb=sdRC(p,vec3(0.,.36,0.),vec3(0.,-.45,.02),.31,.31); if(pb>.12) return pb; float a=atan(m.x-.16,m.z); float hip=sdRC(p,vec3(0.,.44,0.),vec3(0.,.33,0.),.21,.225); float lg=sdRC(m,vec3(.125,.30,0.),vec3(.172,-.34,.03),.168,.115); float d=smin(hip,lg,.07)+.007*sin(p.y*42.0+a*2.0)*smoothstep(.2,-.3,p.y)+.006*sin(a*6.0+p.y*7.0); d=max(d,p.y-.485-.012*sin(p.x*9.0)); return max(d, -.30+.15*vn(vec3(a*4.0,sign(p.x)*3.0,2.0))-.09*sin(a*5.0+sign(p.x))-p.y)*.7; }`)
        if (!cl && !arm) part('pant(p)', mat('#1e1a24', 0, `{ float w=vn(lp*vec3(80.0,130.0,80.0)); col=pow(vec3(.17,.15,.19),vec3(2.2))*(.45+.9*w)*(.7+.6*vn(lp*6.0)); col+=pow(vec3(.32,.28,.36),vec3(2.2))*pow(1.0-abs(n.z),2.5)*.5; if(lp.y>.435) col=pow(vec3(.24,.15,.10),vec3(2.2))*(.6+.6*w); }`));
        else {
          const steel = PAL ? `{ float g1=vn(lp*vec3(16.0,60.0,16.0)); col=vec3(.86,.90,1.)*(.80+.25*g1); kind=2.0; em=.1; float r=abs(fract(lp.y*4.0)-.5); if(r>.44){ col=vec3(.72,.40,.05); } else if(r>.42) col*=.3; }` : `{ float g1=vn(lp*vec3(16.0,60.0,16.0)); col=pow(vec3(.40,.41,.47),vec3(2.2))*(.5+.8*g1); float r=abs(fract(lp.y*6.0)-.5); if(r>.455) col*=.2; }`;
          fns.push(`float slack(vec3 p){ float pb=sdRC(p,vec3(0.,.36,0.),vec3(0.,-.75,.0),.31,.31); if(pb>.12) return pb; vec3 m=${M}; float a=atan(m.x-.16,m.z); float lg=min(sdRC(m,vec3(.125,.30,.012),vec3(.172,-.30,.03),.192,.124), sdRC(m,vec3(.172,-.30,.03),vec3(.172,-.90,-.04),.118,.092)); float d=smin(sdRC(p,vec3(0.,.48,0.),vec3(0.,.34,0.),.232,.246),lg,.07)+.004*sin(p.y*34.0+a*2.0); return max(max(d,p.y-.535),-.90-p.y)*.75; }`);
          part('slack(p)', arm ? mat('#5a5c68', 4, steel) : mat(cl, 0, a.cloth === 'prisoner' ? `if(fract(lp.y*7.7)<.5) col=pow(vec3(.12,.11,.13),vec3(2.2));` : `col*=.88+.2*vn(lp*vec3(40.0,90.0,40.0)); if(lp.y>.49) col*=.45;`));
          if (arm) { part(`min(sdRC(${M},vec3(.385,1.14,-.02),vec3(.45,.76,-.05),.105,.085), sdRC(${M},vec3(.46,.63,-.03),vec3(.49,.2,.11),.09,.074))`, mat('#5a5c68', 4, steel));
            part(`min(pe(${M}-vec3(.172,-.28,.13),vec3(.085,.115,.06)),pe(${M}-vec3(.46,.70,-.12),vec3(.07,.09,.06)))`, mat(PAL ? '#e0a836' : '#8f6d34', 2)); part(`max(sdEll(${M}-vec3(.198,${f4(G + .06)},.085),vec3(.12,.11,.265)), ${f4(G)}-p.y)`, mat('#4a4c57', 4, steel)) }
          else if (a.cloth === 'suit' || a.cloth.startsWith('shirt')) part(`max(sdEll(${M}-vec3(.198,${f4(G + .06)},.085),vec3(.115,.105,.26)), ${f4(G)}-p.y)`, mat('#17151c', 1));
        }
      }
    }
    if (STAR) {
      parts.find(q => q.id === BODY).d = 'body0(p)';
      const special0 = gal || rbw || plat || aur || abyss || metalB || a.color === 'd_iron' || /^l_(pearl|amber|glass|dawn)$/.test(a.color);
      if (!['fx_blush', 'fx_whisker'].includes(a.fx)) { const ck = mat('#ff8a7a', 0, 'em=.35;'); [-1, 1].forEach(g => { const e = surf(g * 29, -.02, 0); part(`sdEll(p-${v3(e.p)}, vec3(.075,.045,.025))`, ck) }) }
      if (a.acc !== 'mustache' && !['fx_tongue', 'fx_mustache', 'd_stitch', 'fx_whisker'].includes(a.fx)) { const m1 = surf(0, -.03, 0); part(`max(length((p-${v3(m1.p)}).xy-vec2(0.,.035))-.058, max((p.y-${f4(m1.p[1] + .035)}), abs(p.z-${f4(m1.p[2])})-.05))`, mat('#8a2a2a', 0, 'if(lp.y<-.075) col=vec3(.9,.35,.35);')) }
      mats[BODY].code += `{ vec3 q=lp-vec3(0.,.06,0.); col=mix(col, col*.7+vec3(.36,.30,.17), .45*exp(-dot(q.xy,q.xy)*2.4)); ${special0 ? '' : 'col*=mix(vec3(1.), vec3(1.0,.88,.66), smoothstep(.62,1.12,length(q.xy)));'} col+=col*pow(1.0-clamp(n.z,0.,1.),2.5)*.35; em=max(em,.30); }`;
      if (!AURA) { AURA = true; AUC = ['vec3(.55,.30,.03)', 'vec3(1.,.85,.4)']; AUK = .7; AUP = [2.4, .05, 9.0, .9]; AUW = '(.4+.3*fl)'; fns.push(`float auraD(vec3 p){ return body0(p)*1.3; }`) }
    }
    if (decals.length) mats[BODY].code += decals.join('\n');
    const mapCode = pre.join('\n') + '\n' + fns.join('\n') + '\n' + (capeCode ? capeFn : '') + `vec2 map(vec3 p){ float d=1e3, id=-1.0, e;\n${parts.filter(q => !q.pet).map(q => `  e=${q.d}; if(e<d){d=e;id=${q.id}.0;}`).join('\n')}\n${parts.some(q => q.pet) ? `  e=(length(pp(p)-vec3(0.,.4,-.02))-.6)*${f4(PSC)}; if(e>.12) d=min(d,e); else {\n${parts.filter(q => q.pet).map(q => `  e=${q.d}; if(e<d){d=e;id=${q.id}.0;}`).join('\n')} }` : ''}\n  return vec2(d*.85, id); }`;
    const matCode = `void material(float id, vec3 lp, vec3 n, out vec3 col, out float kind, out float kd, out float em){ kd=1.0; em=0.0; kind=0.0; col=vec3(1.0); vec3 lq=lp;\n${mats.map((m, i) => `  if(abs(id-${i}.0)<.5){ ${m.xf ? `vec3 lq0=lq; vec3 lq=(lq0-vec3(0.,${f4(m.xf[0])},${f4(m.xf[3])}))/vec3(${f4(m.xf[1])},${f4(m.xf[2])},${f4(m.xf[1])}); vec3 lp=lq; ` : ''}${m.c ? `col=${v3(m.c)};` : ''} kind=${m.k}.0; ${m.hat ? `{ vec3 lp=(lq-vec3(0.,${f4(HOFF)},0.))/${f4(HSC)}; ${m.code} }` : m.code} }`).join('\n')}\n}`;
    return HELP() + mapCode + '\n' + matCode + MAIN();
  }

  const MAIN = () => `
vec2 sceneW(vec3 p){ vec2 r=map(toLocal(p)); r.x*=min(uSq,1.0/sqrt(uSq)); return r; }
vec3 nrm(vec3 p){ const vec2 k=vec2(1,-1); float h=clamp(1.0/(uRes.y*uZoom),.0009,.0028);
  return normalize(k.xyy*sceneW(p+k.xyy*h).x+k.yyx*sceneW(p+k.yyx*h).x+k.yxy*sceneW(p+k.yxy*h).x+k.xxx*sceneW(p+k.xxx*h).x); }
float shadow(vec3 ro, vec3 rd){ float res=1.0, t=.03; for(int i=0;i<26;i++){ float h=sceneW(ro+rd*t).x; res=min(res, 9.0*h/t); t+=clamp(h,.03,.25); if(res<.02||t>5.0) break; } return clamp(res,0.,1.); }
float ao(vec3 p, vec3 n){ float o=0., s=1.; for(int i=1;i<=5;i++){ float h=.04*float(i); o+=(h-sceneW(p+n*h).x)*s; s*=.75; } return clamp(1.0-1.6*o,0.,1.); }
void main(){
  vec2 uv=(gl_FragCoord.xy+uJit-.5*uRes)/uRes.y;
  vec3 ro=vec3(0.,${f4(TY.RO)},7.2)+uFoc, ta=vec3(0.,${f4(TY.TA)},0.)+uFoc;
  vec3 ww=normalize(ta-ro), uu=normalize(cross(ww,vec3(0,1,0))), vv=cross(uu,ww);
  vec3 rd=normalize(uv.x*uu+uv.y*vv+${f4(TY.F)}*uZoom*ww);
  float t=4.2; vec2 h=vec2(1.0,-1.0); bool hit=false;
  float gw=0.0, adv=1e3;
  for(int i=0;i<130;i++){ h=sceneW(ro+rd*t); ${AURA ? `{ vec3 al=toLocal(ro+rd*t); vec3 an=al*${f4(AUP[0])}; float fl=vn(an*vec3(1.6,.9,1.6)+vec3(0.,-uT*${f4(AUP[3])},uT*.2))+.5*vn(an*4.0+vec3(uT*.3,-uT*${f4(AUP[3] * 1.9)},0.)); float ad=max(auraD(al)-(.55*fl-.25)*${f4(AUP[1])},0.); adv=max(${f4(.04 * AUP[1])},auraD(al)*.6); gw+=exp(-ad*${f4(AUP[2])})*clamp(min(h.x,adv),.02,.3)*${AUW}; }` : ''} if(h.x<.0012*t){hit=true;break;} t+=${AURA ? 'min(h.x,adv)' : 'h.x'}; if(t>10.5) break; }
  vec3 AC=mix(${AUC ? AUC[0] : 'vec3(.22,.02,.4)'}, ${AUC ? AUC[1] : 'vec3(.55,.1,.75)'}, clamp(gw*${f4(.25 * AUK)},0.,1.)); float ga=clamp(gw*${f4(.55 * AUK)},0.,.9);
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
  if(kind>3.5){ vec3 r=reflect(-v,n); float az=atan(r.x,r.z);
    vec3 env=vec3(.015,.013,.012)+vec3(.06,.055,.05)*smoothstep(-.5,.4,r.y);
    env+=vec3(.95,.85,.7)*exp(-pow((r.y-.03)*8.0,2.0))*.8;
    env+=vec3(2.8,2.6,2.3)*smoothstep(.5,.58,r.y)*smoothstep(.95,.72,r.y)*smoothstep(1.4,.7,abs(az+.5));
    env+=vec3(2.0,1.9,1.7)*smoothstep(.17,.09,abs(az-1.3))*smoothstep(-.3,.05,r.y)*smoothstep(.8,.45,r.y);
    env+=vec3(.6,.7,.95)*smoothstep(.22,.12,abs(az-2.8))*smoothstep(-.1,.2,r.y)*smoothstep(.75,.4,r.y)*.7;
    env+=vec3(.3,.25,.2)*smoothstep(-.1,-.7,r.y);
    vec3 tint=mix(col, vec3(1.), fr*.55);
    c=tint*env*(.55+.45*oc)*1.25 + col*dif*sh*.12 + pow(clamp(dot(n,H),0.,1.),220.0)*sh*3.0; }
  else if(kind>2.5){ c=col*1.7+vec3(.4,.35,.1)*fr; }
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
  const progKey = a => [a.body || 'rock', a.hat, a.acc, a.face, a.fx || 'none', a.pet || 'none', 'S' + (a.pshiny ? 1 : 0) + (a.paura ? 1 : 0), a.cloth || 'none', a.back || 'none', a.cloth === 'simple' ? a.cc || '' : '', a.color === 'galaxy' ? 'g' : (a.color === 'gold' || a.color === 'silver' || a.color === 'bronze') ? 'm' : a.color === 'd_iron' ? 'ir' : a.color === 'd_abyss' ? 'ab' : a.color === 'rainbow' ? 'r' : a.color === 'platinum' ? 'p' : a.color === 'aurora' ? 'au' : /^l_(pearl|amber|glass|dawn)$/.test(a.color) ? a.color : ''].join('|');
  function colorsOf(a) {
    const hex = a.body === 'l_starkid' && (!a.color || a.color === 'white') ? '#ffdf6e' : COLS[a.color] || COLS.white, base = hx(hex);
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
      const U = { a: gl.getAttribLocation(p, 'a') };['uRes', 'uYaw', 'uBlink', 'uBob', 'uSq', 'uT', 'uWave', 'uBase', 'uLid', 'uInk', 'uFoc', 'uZoom', 'uTex', 'uJit'].forEach(n => U[n] = gl.getUniformLocation(p, n));
      // 文字入りの柄（はちまきの「必勝」など）は、文字を描いた画像を貼る
      let tex = null;
      if (TEX.hat || TEX.pet) {
        const c2 = document.createElement('canvas'); c2.width = 256; c2.height = 128; const g = c2.getContext('2d');
        g.clearRect(0, 0, 256, 64); g.fillStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.clearRect(0, 0, 256, 128);
        if (TEX.hat) { g.font = '900 50px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",serif'; g.fillText(TEX.hat, 128, 34) }
        if (TEX.pet) { g.font = TEX.petFont || '700 46px "Hiragino Maru Gothic ProN","Hiragino Sans","Yu Gothic","Noto Sans JP",sans-serif'; g.fillText(TEX.pet, 128, 98) }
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
      gl.uniform2f(U.uRes, w, h); gl.uniform2f(U.uJit, s.jx || 0, s.jy || 0); gl.uniform1f(U.uYaw, s.yaw); gl.uniform1f(U.uBlink, s.blink); gl.uniform1f(U.uBob, s.bob); gl.uniform1f(U.uSq, s.sq); gl.uniform1f(U.uT, s.t); gl.uniform1f(U.uWave, s.wave);
      gl.uniform3fv(U.uFoc, s.foc || [0, 0, 0]); gl.uniform1f(U.uZoom, s.zoom || 1); gl.uniform3fv(U.uBase, c.base); gl.uniform3fv(U.uLid, c.lid); gl.uniform3fv(U.uInk, c.ink);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  // 大きく見せるアバター（回せる・動く）
  function mount(el, getAv, size = 170, opts = {}) {
    if (!supported()) return null;
    const DP = window.devicePixelRatio || 1; let dpr = Math.min(2, DP), qn = 0, qs = 0, qLock = false; const W = Math.round(size), H = Math.round(size * 1.15);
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
      // 余裕があれば画面の実解像度まで上げ、カクついたら下げて固定する
      if (visible && !document.hidden && !drag && ++qn > 12) { qs += dt; if (qn >= 42) { const av0 = qs / 30, set = d => { dpr = d; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr) }; if (av0 > .046 && dpr > 1.3) { set(Math.max(1.25, dpr * .78)); qLock = true } else if (av0 < .038 && !qLock && dpr < Math.min(3, Math.max(1.5, DP))) set(Math.min(3, Math.max(1.5, DP), dpr + .5)); qn = 0; qs = 0 } }
      if (!visible || document.hidden) return;
      if (!drag) { yaw += vel; vel *= .93; if (Math.abs(vel) < .0008) { vel = 0; idle += dt; if (idle > 1.5 && opts.auto !== false) yaw += dt * .45 } }
      const T = (now - t0) / 1000, mode = opts.mode || 'idle';
      let bob = Math.sin(T * 2.4) * .03, sq = 1 + Math.sin(T * 2.4 + 1.2) * .018;
      const jt = T - jumpAt; if (mode === 'win' || jt < .9) { const ph = mode === 'win' ? (T % 1.1) / 1.1 : jt / .9; const up = Math.sin(Math.min(1, ph / .8) * Math.PI); bob = up * .5; sq = ph < .12 ? 1 - ph * 1.4 : ph > .8 ? .84 + (ph - .8) * .8 : 1 + up * .06 }
      const bc = T % 3.7, blink = bc < .12 ? Math.max(.08, Math.abs(bc - .06) / .06) : 1;
      const wc = T % 6.5, wave = mode === 'win' ? Math.sin(T * 9) : wc < 1.6 ? Math.sin(wc * 10) * Math.sin(wc / 1.6 * Math.PI) : 0;
      let foc = null, zoom = 1; if (opts.focus === 'pet' && !BIGPET.includes(getAv().pet)) { const av0 = getAv(), ty = TYPES[av0.body === 'round' ? 'round' : av0.body === 'l_starkid' ? 'star' : 'rock'], c0 = Math.cos(yaw), s0 = Math.sin(yaw); foc = [ty.PX * c0 + ty.PZ * s0, ty.GY + .42 - ty.TA, -ty.PX * s0 + ty.PZ * c0]; zoom = 2.6 }
      try { draw(getAv(), cv.width, cv.height, { yaw, blink, bob, sq, t: T, wave, foc, zoom }) }
      catch (e) { if (!failed) { failed = true; console.warn('3D avatar', e); stop(); opts.onFail && opts.onFail() } }
    };
    requestAnimationFrame(frame);
    function stop() { alive = false; io && io.disconnect(); cv.removeEventListener('pointerdown', onDown); const ext = gl.getExtension('WEBGL_lose_context'); ext && ext.loseContext() }
    return stop;
  }

  // 小さい表示用：同じ3Dモデルを1枚の画像にして使い回す
  const SK = 'av3:p41:', cache = new Map(), bad = new Set(), queue = [];
  const JIT = [[.125, .375], [-.375, .125], [.375, -.125], [-.125, -.375]];
  let sgl = null, sdraw = null, scv = null, busy = false;
  const keyOf = a => [a.body || 'rock', a.color, a.hat, a.acc, a.face, a.pet || 'none', 'S' + (a.pshiny ? 1 : 0) + (a.paura ? 1 : 0), a.cloth || 'none', a.back || 'none', a.cc || '', a.fx || 'none'].join('-');
  const snapKey = (a, view, big) => keyOf(a) + (view ? '@' + view : '') + (big ? '~L' : '');
  function snap(a, view = '', big = false) {
    const k = snapKey(a, view, big); if (cache.has(k)) return cache.get(k); if (bad.has(k) || !supported()) return null;
    try { const v = sessionStorage.getItem(SK + k); if (v) { cache.set(k, v); return v } } catch (_) {}
    if (!queue.some(q => q.k === k)) queue.push({ k, a, view, big }); pump(); return null;
  }
  function pump() {
    if (busy || !queue.length) return; busy = true;
    const { k, a, view, big } = queue.shift(), W = big ? 512 : 256, H = Math.round(W * 1.15), N = big ? 4 : 2;
    const next = () => { busy = false; pump() }, fail = e => { bad.add(k); console.warn('3D snapshot', e); next() };
    const out = document.createElement('canvas'); out.width = W; out.height = H; const g = out.getContext('2d'); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 / N;
    let i = 0;
    const pass = () => {
      try {
        if (!sgl) { scv = document.createElement('canvas'); sgl = scv.getContext('webgl', { preserveDrawingBuffer: true, premultipliedAlpha: true, alpha: true, antialias: false }); if (!sgl) throw new Error('no gl'); sdraw = makeRenderer(sgl) }
        if (scv.width !== W) { scv.width = W; scv.height = H }
        const [jx, jy] = N === 4 ? JIT[i] : i ? [-.25, -.25] : [.25, .25];
        sdraw(a, W, H, { yaw: view === 'back' ? 2.75 : .35, blink: 1, bob: 0, sq: 1, t: 0, wave: .8, jx, jy, ...(view === 'face' ? { foc: [0, .99, 0], zoom: 3.3 } : {}) });
        g.drawImage(scv, 0, 0);
        if (++i < N) { setTimeout(pass, 0); return }
        let url = out.toDataURL('image/webp', .93); if (!url.startsWith('data:image/webp')) url = out.toDataURL('image/png');
        if (big) { const L = [...cache.keys()].filter(x => x.endsWith('~L')); if (L.length > 14) cache.delete(L[0]) }
        cache.set(k, url);
        if (!big) try { sessionStorage.setItem(SK + k, url) } catch (_) { try { Object.keys(sessionStorage).filter(x => x.startsWith('av3:')).slice(0, 20).forEach(x => sessionStorage.removeItem(x)) } catch (__) {} }
        window.dispatchEvent(new CustomEvent('av3ready', { detail: { key: k, url } }));
      } catch (e) { fail(e); return }
      next();
    };
    setTimeout(pass, 0);
  }
  window.Avatar3D = { mount, supported, snap, keyOf, snapKey, _build: build };
})();
