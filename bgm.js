// ホーム画面のBGM：ストリングスとピアノ、Dマイナーのホラー風・8小節ループ（音はブラウザで合成）
(() => {
  const KEY = 'mk_bgm2';
  const BPM = 58, BEAT = 60 / BPM, BAR = BEAT * 4, LOOP = BAR * 8;
  const mid = n => 440 * Math.pow(2, (n - 69) / 12);
  // 8小節：下降するベース（D→C#→C→B→B♭→E→A→D）と不穏なコード
  const BARS = [
    { bass: 38, pad: [50, 53, 57, 62], arp: [62, 65, 69, 74, 69, 65, 62, 61] },        // Dm
    { bass: 37, pad: [49, 53, 57, 62], arp: [61, 65, 69, 73, 69, 65, 61, 57] },        // Dm(maj7)/C#
    { bass: 36, pad: [48, 53, 57, 62], arp: [60, 65, 69, 72, 69, 65, 60, 62] },        // Dm7/C
    { bass: 35, pad: [47, 50, 55, 62], arp: [59, 62, 67, 71, 67, 62, 59, 58] },        // G/B
    { bass: 34, pad: [46, 50, 53, 58], arp: [58, 62, 65, 70, 69, 65, 62, 58] },        // B♭
    { bass: 40, pad: [52, 55, 58, 62], arp: [64, 67, 70, 74, 70, 67, 64, 63] },        // Eø7
    { bass: 33, pad: [49, 52, 55, 58], arp: [61, 64, 67, 70, 69, 67, 64, 61] },        // A7(♭9)
    { bass: 38, pad: [50, 53, 56, 62], arp: [62, 65, 68, 74, 73, 68, 65, 62] }         // Dm（♭5の不協和で頭に戻る）
  ];
  let ctx = null, master = null, rev = null, timer = null, nextLoop = 0, on = false, mode = 'home', home = null, gacha = null;
  // ガチャ画面のBGM「光」：Cリディアンのきらきらしたループ（グロッケン・やわらかいパッド・ハープ・高いきらめき）
  const GB = 60 / 92, GBAR = GB * 4, GLOOP = GBAR * 8;
  const GBARS = [
    { bass: 36, pad: [55, 59, 64, 66], arp: [72, 76, 79, 83, 86, 83, 79, 76] },   // Cmaj7(#11)
    { bass: 38, pad: [57, 62, 66, 69], arp: [74, 78, 81, 86, 85, 81, 78, 74] },   // D/C の明るさ
    { bass: 33, pad: [55, 60, 64, 71], arp: [69, 72, 76, 79, 83, 79, 76, 72] },   // Am9
    { bass: 29, pad: [57, 60, 64, 71], arp: [65, 69, 72, 76, 79, 83, 79, 76] },   // Fmaj7(#11)
    { bass: 40, pad: [55, 59, 64, 67], arp: [76, 79, 83, 88, 86, 83, 79, 76] },   // Cmaj7/E
    { bass: 41, pad: [57, 60, 64, 67], arp: [77, 81, 84, 88, 91, 88, 84, 81] },   // Fmaj9
    { bass: 38, pad: [57, 60, 65, 69], arp: [74, 77, 81, 84, 88, 84, 81, 77] },   // Dm9
    { bass: 43, pad: [55, 59, 62, 67], arp: [79, 83, 86, 91, 88, 86, 83, 79] }    // G（光が満ちてCへ戻る）
  ];

  function impulse(sec) {
    const n = ctx.sampleRate * sec, b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6) }
    return b;
  }
  function bus(sec, wetv) {
    const m = ctx.createGain(), lim = ctx.createDynamicsCompressor(); m.gain.value = 0; lim.threshold.value = -8; lim.knee.value = 6; lim.ratio.value = 8; lim.attack.value = .003; lim.release.value = .25; m.connect(lim); lim.connect(ctx.destination); // 鐘が大きくても音割れしないように
    const r = ctx.createConvolver(); r.buffer = impulse(sec);
    const wet = ctx.createGain(); wet.gain.value = wetv; r.connect(wet); wet.connect(m);
    return { m, r };
  }
  function setup() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    home = bus(4.5, .55); gacha = bus(3.2, .5);
    master = home.m; rev = home.r;
  }
  const use = b => { master = b.m; rev = b.r };
  // ---- 「光」用の楽器 ----
  function glock(note, t, vol) {
    const g = ctx.createGain(); g.connect(master); g.connect(rev);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + 1.6);
    [[1, 1], [2.76, .28], [5.4, .1]].forEach(([m, a]) => { const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sine'; o.frequency.value = mid(note) * m; og.gain.value = a; o.connect(og); og.connect(g); o.start(t); o.stop(t + 1.7) });
  }
  function softpad(note, t, dur, vol) {
    const g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2600; f.Q.value = .4;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * .4); g.gain.setValueAtTime(vol, t + dur * .8); g.gain.linearRampToValueAtTime(0, t + dur + 1);
    g.connect(f); f.connect(master); f.connect(rev);
    [-9, 0, 8].forEach(dt => { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = mid(note); o.detune.value = dt; o.connect(g); o.start(t); o.stop(t + dur + 1.1) });
  }
  function harp(note, t, vol) {
    const g = ctx.createGain(); g.connect(master); g.connect(rev);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + 2.2);
    [[1, 1], [2, .5], [3, .2], [4, .1]].forEach(([m, a]) => { const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sine'; o.frequency.value = mid(note) * m; og.gain.value = a; o.connect(og); og.connect(g); o.start(t); o.stop(t + 2.3) });
  }
  function sparkle(t) {
    const n = 96 + Math.floor(Math.random() * 12), g = ctx.createGain(); g.connect(master); g.connect(rev);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.025, t + .003); g.gain.exponentialRampToValueAtTime(.0001, t + .5);
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = mid(n); o.connect(g); o.start(t); o.stop(t + .55);
  }
  function lightLoop(t0) {
    GBARS.forEach((b, i) => {
      const t = t0 + i * GBAR;
      b.pad.forEach(n => softpad(n, t, GBAR, .022));
      softpad(b.bass, t, GBAR, .035); softpad(b.bass + 12, t, GBAR, .012);
      b.arp.forEach((n, k) => harp(n - 12, t + k * GB / 2, k % 4 === 0 ? .06 : .04));
      // グロッケンのメロディ（光がさしこむように上がっていく）
      [0, 3, 5, 6].forEach((k, j) => glock(b.arp[(k + i) % 8] + (j === 3 ? 12 : 0), t + k * GB / 2 + GB * 2, .05));
      for (let k = 0; k < 6; k++) sparkle(t + Math.random() * GBAR);
    });
    // 4小節ごとに、高い鐘で区切る
    [0, 4].forEach(i => glock(96, t0 + i * GBAR, .04));
  }
  // ストリングス：少しずらした鋸波を重ね、ゆっくり立ち上がる
  function strings(note, t, dur, vol) {
    const g = ctx.createGain(), f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 900; f.Q.value = .6;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * .35); g.gain.setValueAtTime(vol, t + dur * .75); g.gain.linearRampToValueAtTime(0, t + dur + .8);
    g.connect(f); f.connect(master); f.connect(rev);
    [-7, 0, 6].forEach(dt => {
      const o = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = mid(note); o.detune.value = dt;
      lfo.frequency.value = 4.6 + Math.random() * .6; lg.gain.value = 5; lfo.connect(lg); lg.connect(o.detune);
      o.connect(g); o.start(t); lfo.start(t); o.stop(t + dur + 1); lfo.stop(t + dur + 1);
    });
  }
  // ピアノ：倍音つきの減衰音
  function piano(note, t, vol) {
    const g = ctx.createGain(); g.connect(master); g.connect(rev);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(vol * .35, t + .35); g.gain.exponentialRampToValueAtTime(.0001, t + 3.2);
    [[1, 1], [2, .4], [3, .15], [4.02, .08]].forEach(([m, a]) => {
      const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sine'; o.frequency.value = mid(note) * m; og.gain.value = a;
      o.connect(og); og.connect(g); o.start(t); o.stop(t + 3.3);
    });
  }
  // 鐘：お寺の鐘のような、低く太い「ゴーン…」。近い高さの音を2つ重ねて、うなり（ウォンウォン）を出す
  function bell(note, t, vol) {
    const g = ctx.createGain(); g.gain.value = vol; g.connect(master); g.connect(rev);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.Q.value = .5; lp.connect(g);
    [[.5, .9, 14], [.503, .5, 13], [1, 1, 11], [1.006, .55, 10], [1.19, .35, 7], [1.5, .25, 6], [2, .6, 5], [2.51, .16, 3.5], [3.01, .1, 2.6], [4.16, .06, 1.8]].forEach(([m, a, d]) => {
      const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sine'; o.frequency.value = mid(note) * m; o.detune.value = (Math.random() - .5) * 4;
      og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(a, t + .02); og.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.connect(og); og.connect(lp); o.start(t); o.stop(t + d + .1);
    });
    // 撞木（しゅもく）で打った瞬間の、こもった「ドン」
    const n = ctx.createBufferSource(), nb = ctx.createBuffer(1, ctx.sampleRate * .15, ctx.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / nd.length, 4);
    const bp = ctx.createBiquadFilter(); bp.type = 'lowpass'; bp.frequency.value = 260; bp.Q.value = 1;
    const ng = ctx.createGain(); ng.gain.value = .9; n.buffer = nb; n.connect(bp); bp.connect(ng); ng.connect(g); n.start(t);
  }
  function schedule(t0) {
    // 4小節ごとに鐘を鳴らす（ゴーン…ゴーン）
    [0, 4].forEach(i => { bell(38, t0 + i * BAR, .24); bell(38, t0 + i * BAR + BEAT * 2, .16) });
    BARS.forEach((b, i) => {
      const t = t0 + i * BAR;
      b.pad.forEach(n => strings(n, t, BAR, .028));
      strings(b.bass, t, BAR, .04);
      b.arp.forEach((n, k) => { if (i % 2 === 1 && k % 4 === 3) return; piano(n + 12, t + k * BEAT / 2, k === 0 ? .11 : .07) });
      if (i === 3 || i === 7) piano(b.arp[0] + 25, t + BEAT * 3.5, .05); // ときどき高いところに半音ずれた音
    });
  }
  function tick() { while (nextLoop < ctx.currentTime + 2) { if (mode === 'gacha') { use(gacha); lightLoop(nextLoop); nextLoop += GLOOP } else { use(home); schedule(nextLoop); nextLoop += LOOP } } }
  const level = () => mode === 'gacha' ? 1.6 : 2.0;
  // 曲を切りかえる：今の曲をすっと消して、次の曲をすぐ鳴らす
  function setMode(m) {
    if (m === mode) return; mode = m;
    if (!ctx || !timer) return;
    const now = ctx.currentTime, a = mode === 'gacha' ? gacha : home, b = mode === 'gacha' ? home : gacha;
    b.m.gain.cancelScheduledValues(now); b.m.gain.setTargetAtTime(0, now, .25);
    a.m.gain.cancelScheduledValues(now); a.m.gain.setTargetAtTime(level(), now + .2, .5);
    nextLoop = now + .25; tick();
  }
  function start() {
    if (!ctx) setup();
    if (ctx.state !== 'running') ctx.resume();
    if (timer) return;
    nextLoop = ctx.currentTime + .1; tick(); timer = setInterval(tick, 500);
    const a = mode === 'gacha' ? gacha : home; a.m.gain.cancelScheduledValues(ctx.currentTime); a.m.gain.setTargetAtTime(level(), ctx.currentTime, .8);
  }
  function stop() {
    if (!ctx || !timer) return;
    clearInterval(timer); timer = null;
    [home, gacha].forEach(b => { b.m.gain.cancelScheduledValues(ctx.currentTime); b.m.gain.setTargetAtTime(0, ctx.currentTime, .3) });
    setTimeout(() => { if (!timer) ctx.suspend() }, 1500);
  }
  // ボタン
  const btn = document.createElement('button');
  btn.type = 'button'; btn.id = 'bgmBtn';
  btn.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:50;width:44px;height:44px;border-radius:50%;border:1px solid #c9a45c;background:rgba(20,16,22,.85);color:#c9a45c;font-size:18px;cursor:pointer';
  const want = () => { try { return localStorage.getItem(KEY) !== 'off' } catch (e) { return true } };
  const show = () => { btn.textContent = on ? '♪' : '♪̸'; btn.setAttribute('aria-label', on ? 'BGMを止める' : 'BGMを流す'); btn.style.opacity = on ? '1' : '.55' };
  btn.addEventListener('click', e => {
    e.stopPropagation(); on = !on;
    try { localStorage.setItem(KEY, on ? 'on' : 'off') } catch (er) { }
    on ? start() : stop(); show();
  });
  on = want(); // はじめからオン（最初にさわった瞬間に流れる）
  document.body.appendChild(btn); show();
  // ブラウザは最初のタップまで音を出せないので、最初に画面をさわったときに流しはじめる
  // iPhoneはマナーモード中だとこのままでは鳴らないので、再生用の音声として扱わせる
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback' } catch (e) { }
  let unlocked = false;
  const silent = () => { // 無音の<audio>を一度鳴らすと、マナーモードでも音が出るようになる
    try { const au = new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA='); au.playsInline = true; au.play().catch(() => { }) } catch (e) { }
  };
  const EVS = ['pointerdown', 'touchend', 'click', 'keydown'];
  const first = () => {
    if (!unlocked) { unlocked = true; silent() }
    if (want() && !on) { on = true; show() }
    if (on) start();
    if (ctx && ctx.state === 'running') EVS.forEach(ev => document.removeEventListener(ev, first, true));
  };
  EVS.forEach(ev => document.addEventListener(ev, first, true));
  // 音が出せる状態なら（前にこのサイトで音を出したことがある等）、さわる前から流しはじめる
  if (want()) { try { setup(); ctx.resume().then(() => { if (ctx.state === 'running' && !timer) { on = true; show(); start() } }).catch(() => { }) } catch (e) { } }
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (on) ctx.resume() });
  window.MKBGM = { start, stop, setMode, _schedule: schedule };
})();
