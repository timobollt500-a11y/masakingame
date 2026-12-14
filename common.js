// masakingame 共通設定
// ▼▼▼ Firebaseの「設定（firebaseConfig）」 ▼▼▼
const CFG = {
  apiKey: "AIzaSyCWGmnIdORiLVL7Ld2udaL1WQj3bwHLSGA",
  authDomain: "masakingame-e04e7.firebaseapp.com",
  databaseURL: "https://masakingame-e04e7-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "masakingame-e04e7",
  storageBucket: "masakingame-e04e7.firebasestorage.app",
  messagingSenderId: "769758019201",
  appId: "1:769758019201:web:0409a29cd7e8dfb7e91780"
};
// ▲▲▲ ここまで ▲▲▲

// 全ゲーム共通の部品：メールログイン・合言葉・プロフィール（アバター／ゴブレット）・サーバー時刻
window.Orige = (() => {
  const store = {
    get(k, d) { try { return localStorage.getItem(k) ?? d } catch (e) { return d } },
    set(k, v) { try { localStorage.setItem(k, v) } catch (e) {} }
  };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let offset = 0, db = null, uid = null, email = '', profile = null;
  const subs = new Set();

  // ---------- 着せかえアイテム（g = 解放に必要なゴブレット数） ----------
  // 体の種類（アバターの形）。増やすときはここに足す
  const BODIES = [{ id: 'rock', n: 'いわっこ', g: 0 }, { id: 'round', n: 'ぷにっこ', g: 0 }];
  // 色：最初はしろだけ。基本の10色をゴブレットで買える
  const COLORS = [
    { id: 'white', n: 'しろ', c: '#e9e4da', g: 0 },
    { id: 'red', n: 'あか', c: '#d8493f', g: 3 }, { id: 'orange', n: 'オレンジ', c: '#e98a3c', g: 3 },
    { id: 'yellow', n: 'きいろ', c: '#ecc94b', g: 3 }, { id: 'green', n: 'みどり', c: '#5aae5e', g: 3 },
    { id: 'blue', n: 'あお', c: '#4f83d6', g: 3 }, { id: 'purple', n: 'むらさき', c: '#8a63c6', g: 3 },
    { id: 'pink', n: 'ピンク', c: '#eb93b3', g: 3 }, { id: 'brown', n: 'ちゃいろ', c: '#8b5d40', g: 3 },
    { id: 'grey', n: 'グレー', c: '#9d98a8', g: 3 }, { id: 'black', n: 'くろ', c: '#3e3a45', g: 3 }
  ];
  // 帽子・アクセ・目は今は非公開（データは残してあり、順次出していく）
  const SOON = list => list.filter(x => x.g === 0 || x.pub);
  const HATS_ALL = [
    { id: 'none', n: 'なし', g: 0 }, { id: 'beanie', n: 'ニット帽', g: 1 }, { id: 'party', n: 'パーティー帽', g: 2 },
    { id: 'band', n: 'はちまき', g: 3 }, { id: 'beret', n: 'ベレー帽', g: 4 }, { id: 'flower', n: 'お花', g: 5 },
    { id: 'chef', n: 'コック帽', g: 4, pub: true }, { id: 'witch', n: '魔女の帽子', g: 9 }, { id: 'crown', n: '王冠', g: 12 },
    { id: 'halo', n: '天使の輪', g: 2, pub: true },
  // 彼女さんデザイン
    { id: 'cap_f', n: 'キャップ（前つば）', g: 1, pub: true }, { id: 'cap_b', n: 'キャップ（後ろつば）', g: 1, pub: true },
    { id: 'knit_p', n: 'ニット帽（ぽんぽん）', g: 1, pub: true }, { id: 'knit', n: 'ニット帽', g: 1, pub: true },
    { id: 'visor', n: 'サンバイザー', g: 2, pub: true }, { id: 'hachimaki', n: 'はちまき（必勝）', g: 3, pub: true },
    { id: 'nejiri', n: 'ねじりはちまき', g: 3, pub: true }, { id: 'detective', n: '探偵帽', g: 3, pub: true },
    { id: 'police', n: '警察帽', g: 4, pub: true },
    { id: 'ear_cat', n: 'ネコ耳', g: 1, pub: true }, { id: 'ear_dog', n: 'イヌ耳', g: 1, pub: true }, { id: 'ear_rabbit', n: 'ウサギ耳', g: 1, pub: true },
    { id: 'ear_fox', n: 'キツネ耳', g: 2, pub: true }, { id: 'ear_tanuki', n: 'タヌキ耳', g: 2, pub: true },
    { id: 'cowboy', n: 'カウボーイ帽', g: 3, pub: true }, { id: 'horns', n: 'あくまのツノ', g: 2, pub: true }
  ];
  const ACCS_ALL = [
    { id: 'none', n: 'なし', g: 0 }, { id: 'scarf', n: 'マフラー', g: 1 }, { id: 'bow', n: '蝶ネクタイ', g: 2 },
    { id: 'glasses', n: 'まるめがね', g: 3 }, { id: 'mustache', n: 'おひげ', g: 5 }, { id: 'shades', n: 'サングラス', g: 7 },
    { id: 'cape', n: 'マント', g: 10 }, { id: 'monocle', n: '片めがね', g: 15 }
  ];
  const FACES_ALL = [
    { id: 'red', n: 'あかめ', g: 0 }, { id: 'derp', n: 'ちぐはぐ', g: 1, pub: true }, { id: 'dot', n: 'てんてん', g: 1, pub: true },
    { id: 'f_tall', n: 'たてめ', g: 1, pub: true }, { id: 'f_line', n: 'とじめ', g: 1, pub: true }, { id: 'f_ring', n: 'まるてん', g: 1, pub: true },
    { id: 'f_big', n: 'まんまる', g: 1, pub: true }, { id: 'f_flat', n: 'しかく', g: 1, pub: true }, { id: 'deadpan', n: 'ジト目', g: 2, pub: true },
    { id: 'f_angry', n: 'おこり', g: 2, pub: true }, { id: 'f_sad', n: 'しょんぼり', g: 2, pub: true }, { id: 'cross', n: 'ぎゅっ', g: 2, pub: true },
    { id: 'sleepy', n: 'すやすや', g: 2, pub: true }, { id: 'f_33', n: 'さんさん', g: 2, pub: true }, { id: 'smug', n: 'ドヤ目', g: 3, pub: true },
    { id: 'wide', n: 'びっくり', g: 3, pub: true }, { id: 'f_glasses', n: 'まるメガネ', g: 3, pub: true }, { id: 'f_hero', n: 'ヒーロー', g: 3, pub: true },
    { id: 'cute', n: 'きゅるん', g: 3, pub: true }, { id: 'f_dollar', n: 'ドル', g: 3, pub: true }, { id: 'f_heart', n: 'ハート', g: 3, pub: true },
    { id: 'f_star', n: 'ほし', g: 3, pub: true }
  ];
  const HATS = SOON(HATS_ALL), ACCS = SOON(ACCS_ALL), FACES = SOON(FACES_ALL);
  const FXS = [
    { id: 'none', n: 'なし', g: 0 }, { id: 'fx_blush', n: 'ほっぺ', g: 1 }, { id: 'fx_whisker', n: 'ねこひげ', g: 1 },
    { id: 'fx_tongue', n: 'ぺろっ', g: 2 }, { id: 'fx_mustache', n: 'おひげ', g: 2 }, { id: 'fx_bubble', n: 'はなちょうちん', g: 3 }, { id: 'fx_zzz', n: 'すやすやZ', g: 3 }
  ];
  const CLOTHES = [
    { id: 'none', n: 'なし', g: 0 }, { id: 'simple', n: 'シンプル', g: 0 }, { id: 'shirt_tie', n: 'シャツ（ネクタイ）', g: 1 },
    { id: 'shirt_bow', n: 'シャツ（蝶ネクタイ）', g: 1 }, { id: 'apron', n: 'エプロン', g: 2 }, { id: 'suit', n: 'スーツ', g: 2 },
    { id: 'prisoner', n: '犯罪者', g: 10 }
  ];
  const BACKS = [
    { id: 'none', n: 'なし', g: 0 }, { id: 't_round', n: 'まるしっぽ', g: 1 }, { id: 't_point', n: 'とがりしっぽ', g: 1 },
    { id: 'w_angel', n: '天使の羽', g: 1 }, { id: 'w_bat', n: 'コウモリの羽', g: 1 }, { id: 'shoulder', n: 'ショルダーバッグ', g: 1 },
    { id: 't_devil', n: 'あくまのしっぽ', g: 2 }, { id: 't_cat', n: 'ねこのしっぽ', g: 2 }, { id: 'backpack', n: 'リュック', g: 2 },
    { id: 't_fox', n: 'キツネのしっぽ', g: 3 }, { id: 't_stripe', n: 'しましましっぽ', g: 3 },
    { id: 'b_cape', n: 'マント', g: 3 }, { id: 'scythe', n: 'カマ', g: 5 }
  ];
  const PETS = [
    { id: 'none', n: 'なし', g: 0 }, { id: 'pebble', n: 'こいし', g: 1 }, { id: 'chick', n: 'ひよこ', g: 3 },
    { id: 'kitten', n: 'こねこ', g: 5 }, { id: 'slime', n: 'スライム', g: 7 }, { id: 'ghost', n: 'ゆうれい', g: 10 },
    { id: 'chalk', n: 'チョークのおばけ', g: 8 }, { id: 'hold', n: 'ホールドの妖精', g: 12 }, { id: 'dragon', n: 'ミニドラゴン', g: 15 },
    { id: 'maruta', n: 'たぬきのまるた', g: 5 },
    { id: 'ponta', n: 'カワウソのぽんた', g: 5 },
    { id: 'ronta', n: 'フェレットのろんた', g: 5 },
    { id: 'mochiko', n: 'シマエナガのもち子', g: 5 }, { id: 'fox', n: 'きつね', g: 4 }, { id: 'rabbit', n: 'うさぎ', g: 3 },
    { id: 'frog', n: 'ヤドクガエル', g: 5 }, { id: 'snake', n: 'ヘビ', g: 6 }, { id: 'snowman', n: 'ゆきだるま', g: 4 },
    { id: 'pumpkin', n: 'カボチャ', g: 6 }, { id: 'reindeer', n: 'トナカイ', g: 6 },
    { id: 'bat', n: 'コウモリ', g: 5 }, { id: 'angel', n: 'テンシ', g: 7 }, { id: 'bird', n: '小鳥', g: 4 },
    { id: 'bigrock', n: '大岩', g: 10 }, { id: 'ryudai', n: 'リューダイ', g: 10 },
    { id: 'mouse', n: '魔術師のネズミ', g: -1, ach: 'lose5' },
    { id: 'reaper', n: '死神', g: -1, ach: 'lose5x' }
  ];
  // 実績：条件を満たすと、ゴブレットでは買えない二つ名やアイテムが手に入る
  const ACHS = [
    { id: 'lose5', n: '連敗の末路', d: 'どのゲームでも3連敗する', rewards: [['title', 'lonely'], ['pet', 'mouse']] },
    { id: 'lose5x', n: '大敗北時代', d: 'どのゲームでも5連敗する', rewards: [['title', 'deathaura'], ['pet', 'reaper']] }
  ];
  const TITLES = [
    { id: 'novice', n: '見習い挑戦者', g: 0 }, { id: 'first', n: '初陣を越えし者', g: 1 }, { id: 'ash', n: '灰かぶりの旅人', g: 2 },
    { id: 'snow', n: '雪原の狩人', g: 3 }, { id: 'cat', n: '猫に好かれし者', g: 5 }, { id: 'bomb', n: '爆弾処理の匠', g: 7 },
    { id: 'dawn', n: '夜明けを待つ者', g: 9 }, { id: 'iron', n: '不屈の鉄壁', g: 12 }, { id: 'abyss', n: '深淵を歩む者', g: 15 },
    { id: 'crown', n: '王冠を戴く者', g: 20 }, { id: 'legend', n: '伝説の勝負師', g: 30 }, { id: 'ruler', n: 'masakingameの覇者', g: 50 },
    { id: 'lonely', n: '孤高の敗北者', g: -1, ach: 'lose5' },
    { id: 'deathaura', n: '死のオーラ', g: -1, ach: 'lose5x' }
  ];
  const titleOf = id => find(TITLES, id).n;
  const DEF_AV = { body: 'rock', color: 'white', hat: 'none', acc: 'none', face: 'red', pet: 'none', cloth: 'none', back: 'none', fx: 'none', cc: 'white' };
  const find = (list, id) => list.find(x => x.id === id) || list[0];
  // ゴブレットで買った物だけ使える（0個の物は最初から持っている）
  const owns = (owned, cat, x) => x.g === 0 || !!(owned && owned[cat + ':' + x.id]);
  const clampAv = (a, owned) => { const o = okAv(a); for (const [l, k] of [[BODIES, 'body'], [COLORS, 'color'], [HATS, 'hat'], [ACCS, 'acc'], [FACES, 'face'], [PETS, 'pet'], [CLOTHES, 'cloth'], [BACKS, 'back'], [FXS, 'fx']]) if (!owns(owned, k, find(l, o[k]))) o[k] = l[0].id; return o };
  const ownTitle = (owned, id) => { const t = find(TITLES, id); return owns(owned, 'title', t) ? t.id : 'novice' };
  const okAv = a => ({ color: find(COLORS, a?.color).id, hat: find(HATS, a?.hat).id, acc: find(ACCS, a?.acc).id, face: find(FACES, a?.face).id, pet: find(PETS, a?.pet).id, body: find(BODIES, a?.body).id, cloth: find(CLOTHES, a?.cloth).id, back: find(BACKS, a?.back).id, fx: find(FXS, a?.fx).id, cc: find(COLORS, a?.cc).id });

  // ---------- アバター「ぷにっこ」（オリジナル・3Dソフビ風、360度回転） ----------
  // 体を楕円体として扱い、目や飾りを表面上の角度(φ)と高さ(y)で置く。yaw だけ回すと立体的に回り込む。
  let gid = 0;
  const hx = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (h, t, a) => { const c = hx(h), d = hx(t); return '#' + c.map((v, i) => Math.round(v + (d[i] - v) * a).toString(16).padStart(2, '0')).join('') };
  const lt = (h, a) => mix(h, '#ffffff', a), dk = (h, a) => mix(h, '#1a1028', a);
  const ball = (id, c, cx = .34, cy = .28) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r=".85"><stop offset="0" stop-color="${lt(c, .55)}"/><stop offset=".38" stop-color="${c}"/><stop offset=".82" stop-color="${dk(c, .32)}"/><stop offset="1" stop-color="${dk(c, .5)}"/></radialGradient>`;
  const CX = 32, CY = 34, RX = 22, RY = 24.8, R = Math.PI / 180;
  // 表面の点 → 画面座標・奥行き・横方向のつぶれ
  const surf = (phi, y, yaw, out = 0) => {
    const t = (phi + yaw) * R, ry = Math.max(0, 1 - ((y - CY) / RY) ** 2), r = RX * Math.sqrt(ry) + out;
    return { x: CX + r * Math.sin(t), y, d: Math.cos(t), k: Math.max(.08, Math.cos(t)) };
  };
  const at = (p, inner) => p.d > .05 ? `<g transform="translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) scale(${p.k.toFixed(3)} 1)">${inner}</g>` : '';
  function eyeSvg(f, side, u, ink, lid) {
    const E = `url(#${u}e)`;
    const gl = (rx, ry) => `<ellipse rx="${rx}" ry="${ry}" fill="${E}"/><ellipse cx="${-rx * .32}" cy="${-ry * .4}" rx="${rx * .42}" ry="${ry * .38}" fill="#fff"/><circle cx="${rx * .35}" cy="${ry * .45}" r="${rx * .2}" fill="#fff" opacity=".8"/>`;
    const white = (rx, ry, px, py, pr) => `<ellipse rx="${rx}" ry="${ry}" fill="#fbfaf6" stroke="${ink}" stroke-width=".9"/><circle cx="${px}" cy="${py}" r="${pr}" fill="${E}"/><circle cx="${px - pr * .35}" cy="${py - pr * .4}" r="${pr * .32}" fill="#fff"/>`;
    switch (f) {
      case 'derp': return side < 0 ? white(5.4, 6.2, -1.9, -1.9, 2.4) : `<g transform="translate(0 1.4)">${white(3.6, 4, 1.5, 1.2, 1.6)}</g>`;
      case 'deadpan': return white(5, 4.6, 0, 1.6, 2.3) + `<path d="M-5.3 .2 Q0 -5.6 5.3 .2 Z" fill="${lid}"/><path d="M-5.5 .3 h11" stroke="${ink}" stroke-width="1.6" stroke-linecap="round"/>`;
      case 'dot': return `<circle r="1.9" fill="${ink}"/>`;
      case 'red': return `<ellipse rx="2.1" ry="2.5" fill="#e0303a"/>`;
      case 'smug': return white(4.8, 4.2, 2.5, 1.1, 2.1) + `<path d="M-5 -.1 Q0 -3.5 5 -.1 Z" fill="${lid}"/><path d="M-5 0 h10" stroke="${ink}" stroke-width="1.4" stroke-linecap="round"/>` + (side > 0 ? `<path d="M-4.5 -7 q4.5 -3.4 9.5 -1" stroke="${ink}" stroke-width="1.7" fill="none" stroke-linecap="round"/>` : '');
      case 'wide': return white(5.6, 6, 0, 0, 1.3);
      case 'cross': return `<path d="M${-3 * side} -3.5 l${6 * side} 3.5 l${-6 * side} 3.5" stroke="${ink}" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
      case 'sleepy': return `<path d="M-4.5 0 q4.5 3.6 9 0" stroke="${ink}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
      default: return gl(4.2, 5.4);
    }
  }
  // 小さいアバター：3Dモデルの画像（まだ用意できていなければ2Dで出して、できしだい差し替え）
  function avatar(a, size = 40, title = '', yaw = 0, view = '') {
    const A = window.Avatar3D, o = okAv(a);
    if (!A || !A.supported()) return avatar2d(o, size, title, yaw);
    const url = A.snap(o, view), dl = `animation-delay:-${(gid++ % 11 * .23).toFixed(2)}s`;
    if (url) return `<img class="oav av3" src="${url}" width="${size}" height="${(size * 1.15).toFixed(1)}" alt="${esc(title || 'アバター')}" style="${dl}" draggable="false">`;
    return `<span class="av3w" data-av3="${A.snapKey(o, view)}" data-sz="${size}" data-t="${esc(title)}" style="display:inline-flex">${avatar2d(o, size, title, yaw)}</span>`;
  }
  // まるいプロフィールアイコン（顔のあたりを切り抜き）
  function icon(a, size = 44, title = '') { return `<span class="picon" style="width:${size}px;height:${size}px">${avatar({ ...okAv(a), pet: 'none' }, Math.round(size * 2), title)}</span>` }
  window.addEventListener('av3ready', e => {
    const { key, url } = e.detail;
    document.querySelectorAll(`.av3w[data-av3="${key}"]`).forEach(el => {
      const size = +el.dataset.sz || 40, img = document.createElement('img');
      img.className = 'oav av3'; img.src = url; img.width = size; img.height = Math.round(size * 1.15); img.alt = el.dataset.t || 'アバター'; img.draggable = false;
      img.style.animationDelay = `-${(gid++ % 11 * .23).toFixed(2)}s`; el.replaceWith(img);
    });
  });
  function avatar2d(a, size = 40, title = '', yaw = 0) {
    a = okAv(a); gid++; const u = 'p' + gid;
    yaw = ((yaw % 360) + 360) % 360;
    const col = find(COLORS, a.color).c, gal = col === 'gal', base = gal ? '#5a3ab0' : col, metal = a.color === 'gold';
    const lum = hx(base).reduce((t, v, i) => t + v * [.3, .59, .11][i], 0), ink = lum < 95 ? '#f1e8ff' : dk(base, .7), lid = lt(base, .08);
    const bodyG = gal ? `<radialGradient id="${u}b" cx=".34" cy=".28" r=".9"><stop offset="0" stop-color="#c9a8ff"/><stop offset=".35" stop-color="#6a3ac0"/><stop offset=".75" stop-color="#22266e"/><stop offset="1" stop-color="#0d0f33"/></radialGradient>`
      : metal ? `<radialGradient id="${u}b" cx=".34" cy=".26" r=".9"><stop offset="0" stop-color="#fffbe0"/><stop offset=".22" stop-color="#ffe27a"/><stop offset=".55" stop-color="#d9a21c"/><stop offset=".8" stop-color="#8a5a08"/><stop offset="1" stop-color="#5a3a04"/></radialGradient>` : ball(u + 'b', base);
    const g = (k, c, x, y) => ball(`${u}${k}`, c, x, y), f = k => `url(#${u}${k})`;
    let defs = bodyG + ball(u + 'f', base, .4, .25) +
      `<radialGradient id="${u}sh" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#000" stop-opacity=".38"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<radialGradient id="${u}hl" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".5" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<linearGradient id="${u}ao" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#1a1028" stop-opacity="0"/><stop offset="1" stop-color="#1a1028" stop-opacity=".28"/></linearGradient>
<radialGradient id="${u}e" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#4a4468"/><stop offset=".55" stop-color="#16121f"/><stop offset="1" stop-color="#05040a"/></radialGradient>`;
    const BODY = 'M10 36 C10 19 19.5 9 32 9 C44.5 9 54 19 54 36 C54 50.5 44.5 58.5 32 58.5 C19.5 58.5 10 50.5 10 36 Z';
    const back = Math.cos(yaw * R) < 0;
    let under = '', over = '', capeBack = '', capeFront = '';
    // 足（左右±38°の付け根）。奥の足は体の後ろ、手前の足は前
    const feet = [-38, 38].map(ph => { const t = (ph + yaw) * R, x = CX + 15 * Math.sin(t), d = Math.cos(t); return { x, d, s: `<ellipse cx="${x.toFixed(2)}" cy="${(57 + d * 1).toFixed(2)}" rx="${(5 + 2 * Math.abs(d)).toFixed(2)}" ry="4.4" fill="url(#${u}f)"/>` } });
    feet.forEach(ft => { if (ft.d < 0) under += ft.s; else over += ft.s });
    // マント（背中側）
    if (a.acc === 'cape') {
      defs += ball(u + 'cp', '#b8323e', .5, .1);
      const w = 23 + 5 * Math.abs(Math.sin(yaw * R));
      const cp = `<path d="M${CX - 18} 30 Q${CX - w} 50 ${CX - w - 1} 62 L${CX + w + 1} 62 Q${CX + w} 50 ${CX + 18} 30 Z" fill="url(#${u}cp)"/>`;
      if (back) capeFront = `<g opacity=".97">${cp}</g>`; else capeBack = cp;
    }
    // しっぽ（背中のまんなか）
    const tail = surf(180, 48, yaw, 1.5); const tailSvg = tail.d > .05 ? `<circle cx="${tail.x.toFixed(2)}" cy="48" r="${(3.6 * (0.6 + 0.4 * tail.k)).toFixed(2)}" fill="url(#${u}f)"/>` : '';
    // 目
    const eL = surf(-16, 31, yaw), eR = surf(16, 31, yaw);
    let face = at(eL, eyeSvg(a.face, -1, u, ink, lid)) + at(eR, eyeSvg(a.face, 1, u, ink, lid));
    // 顔まわりのアクセ
    let acc = '';
    if (a.acc === 'glasses' || a.acc === 'shades' || a.acc === 'monocle') {
      const lens = a.acc === 'shades' ? `<rect x="-6.5" y="-4.5" width="13" height="9" rx="4" fill="url(#${u}ag)"/><path d="M-4.5 -2.5 l4 -1.5" stroke="#fff" stroke-width="1.3" opacity=".7"/>` :
        `<circle r="6.2" fill="rgb(220,240,255)" fill-opacity=".22" stroke="${a.acc === 'monocle' ? '#d9a21c' : '#4a3a2a'}" stroke-width="${a.acc === 'monocle' ? 2.2 : 1.9}"/><path d="M-3.5 -3 l3 -2" stroke="#fff" stroke-width="1.2" opacity=".7"/>`;
      if (a.acc === 'shades') defs += `<linearGradient id="${u}ag" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5a5a78"/><stop offset=".5" stop-color="#14121e"/><stop offset="1" stop-color="#2a2840"/></linearGradient>`;
      if (a.acc !== 'monocle') acc += at(eL, lens);
      acc += at(eR, lens + (a.acc === 'monocle' ? '<path d="M6 3 q5 9 0 16" stroke="#d9a21c" stroke-width="1.2" fill="none"/>' : ''));
      if (a.acc !== 'monocle' && eL.d > .05 && eR.d > .05) acc += `<path d="M${(eL.x + 6 * eL.k).toFixed(2)} 31 L${(eR.x - 6 * eR.k).toFixed(2)} 31" stroke="${a.acc === 'shades' ? '#14121e' : '#4a3a2a'}" stroke-width="1.9"/>`;
    }
    if (a.acc === 'mustache') { defs += `<linearGradient id="${u}am" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a4030"/><stop offset="1" stop-color="#2a1a12"/></linearGradient>`; acc += at(surf(0, 38.5, yaw), `<path d="M0 0 q-3 -2.4 -7.5 0 q-3.4 1 -5.5 -1 q1.6 5 6.5 4.6 q4.4 -.4 6.5 -3 q2.1 2.6 6.5 3 q4.9 .4 6.5 -4.6 q-2.1 2 -5.5 1 q-4.5 -2.4 -7.5 0z" fill="url(#${u}am)"/>`) }
    if (a.acc === 'scarf') {
      defs += g('s', '#e8434b', .4, .2);
      acc += `<path d="M10.6 43 Q32 ${back ? 47 : 52} 53.4 43 L53 50 Q32 ${back ? 54 : 59} 11 50 Z" fill="${f('s')}"/>`;
      acc += at(surf(35, 52, yaw, 1), `<path d="M-2 -1 l2 11 6 -1 -2 -11z" fill="${f('s')}"/>`);
    }
    if (a.acc === 'bow') { defs += g('w', '#3a6fd8'); acc += at(surf(0, 49, yaw, 1), `<path d="M0 0 L-10 -5 Q-12 0 -10 5 Z M0 0 L10 -5 Q12 0 10 5 Z" fill="${f('w')}"/><circle r="2.6" fill="${f('w')}"/>`) }
    // 帽子（頭のてっぺんを軸に回る）
    let hat = '';
    const HC = { beanie: '#e8434b', party: '#5fc8c0', beret: '#3b4a9a', chef: '#fbf8f2', witch: '#6a44b0', crown: '#f2c230' };
    const sx = Math.sin(yaw * R);
    switch (a.hat) {
      case 'beanie': defs += g('h', HC.beanie) + g('c', '#fbf8f2') + g('p', '#fbf8f2');
        hat = `<path d="M17 19 Q16 1 32 1 Q48 1 47 19 Z" fill="${f('h')}"/>` + [-50, -20, 10, 40, 70, 100, 130, 160].map(ph => { const p = surf(ph, 10, yaw, -6); return p.d > .05 ? `<path d="M${p.x.toFixed(1)} 3 q${(-1.5 * p.k).toFixed(1)} 7 0 14" stroke="${dk(HC.beanie, .25)}" stroke-width="1.2" fill="none" opacity=".55"/>` : '' }).join('') +
          `<rect x="15" y="15" width="34" height="7" rx="3.5" fill="${f('c')}"/><circle cx="32" cy="-1" r="4.6" fill="${f('p')}"/>`; break;
      case 'party': defs += g('h', HC.party, .3, .3) + g('p', '#ffcf3f');
        hat = `<path d="M23 15 L32 -6 L41 15 Q32 18 23 15 Z" fill="${f('h')}"/><path d="M26 8 Q32 10 38 8 M28.5 2 Q32 3.5 35.5 2" stroke="#ffcf3f" stroke-width="2" fill="none"/><circle cx="32" cy="-6" r="3.4" fill="${f('p')}"/>`; break;
      case 'band': defs += g('bb', '#fbf8f2', .5, .2) + g('r', '#e8343b');
        hat = `<path d="M11.6 22 Q32 ${back ? 17 : 13} 52.4 22 L52.8 28 Q32 ${back ? 23 : 19} 11.2 28 Z" fill="${f('bb')}"/>` + at(surf(0, 20.5, yaw, .5), `<circle r="3" fill="${f('r')}"/>`) +
          (() => { const p = surf(150, 24, yaw, 1); return `<path d="M${p.x.toFixed(1)} 23 q${(7 * Math.sign(Math.sin((150 + yaw) * R)) || 7).toFixed(1)} -4 10 -1 M${p.x.toFixed(1)} 26 q${(6 * Math.sign(Math.sin((150 + yaw) * R)) || 6).toFixed(1)} 4 8 8" stroke="#fbf8f2" stroke-width="2.6" fill="none" stroke-linecap="round"/>` })(); break;
      case 'beret': defs += g('h', HC.beret, .35, .25);
        hat = `<ellipse cx="${(32 + 3 * Math.cos(yaw * R)).toFixed(1)}" cy="10" rx="17" ry="6.5" fill="${f('h')}" transform="rotate(${(-8 * Math.cos(yaw * R)).toFixed(1)} 32 10)"/><path d="M32 4 l1 -4" stroke="${dk(HC.beret, .3)}" stroke-width="2.6" stroke-linecap="round"/>`; break;
      case 'flower': defs += g('fp', '#ff9ab8') + g('fc', '#ffcf3f');
        { const p = surf(40, 14, yaw, 2); hat = at(p, [0, 72, 144, 216, 288].map(q => `<circle cx="${(5.2 * Math.cos(q * R)).toFixed(1)}" cy="${(5.2 * Math.sin(q * R)).toFixed(1)}" r="4" fill="${f('fp')}"/>`).join('') + `<circle r="3.2" fill="${f('fc')}"/>`); if (p.d <= .05) hat = '' } break;
      case 'chef': defs += g('h', HC.chef, .4, .3);
        hat = `<path d="M20 18 h24 v-6 q7 -5 0 -12 q-3 -7 -12 -4 q-9 -3 -12 4 q-7 7 0 12 z" fill="${f('h')}"/><rect x="20" y="13" width="24" height="7" rx="2" fill="#e9e2d6"/>`; break;
      case 'witch': defs += g('h', HC.witch, .35, .3);
        hat = `<ellipse cx="32" cy="16" rx="23" ry="5" fill="${f('h')}"/><path d="M21 15 Q${(29 + 3 * sx).toFixed(1)} -2 ${(32 + 8 * Math.sin((120 + yaw) * R)).toFixed(1)} -7 Q${(36 + 2 * sx).toFixed(1)} 4 43 15 Z" fill="${f('h')}"/><path d="M22.5 11 Q32 13.5 42 11 L42.6 14 Q32 16.5 22 14 Z" fill="#ffcf3f"/>`; break;
      case 'crown': defs += g('h', HC.crown, .4, .2) + g('r', '#e8343b') + g('bl', '#3a8ad8') + g('gr', '#2a9d57');
        hat = `<path d="M19 17 L17 2 L25 9 L32 -2 L39 9 L47 2 L45 17 Q32 20 19 17 Z" fill="${f('h')}"/>` + [[0, 'r', 2.6], [-60, 'bl', 1.9], [60, 'gr', 1.9], [180, 'r', 2.4], [120, 'bl', 1.9], [-120, 'gr', 1.9]].map(([ph, k, r]) => { const p = surf(ph, 13, yaw, -1); return p.d > .05 ? `<ellipse cx="${p.x.toFixed(2)}" cy="13" rx="${(r * p.k).toFixed(2)}" ry="${r}" fill="${f(k)}"/>` : '' }).join(''); break;
      case 'halo': defs += `<linearGradient id="${u}hh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6c8"/><stop offset="1" stop-color="#d9a21c"/></linearGradient>`;
        hat = `<ellipse cx="32" cy="3" rx="13" ry="4" fill="none" stroke="#ffe27a" stroke-width="6" opacity=".35"/><ellipse cx="32" cy="3" rx="13" ry="4" fill="none" stroke="url(#${u}hh)" stroke-width="2.8"/>`; break;
    }
    const stars = gal ? [[-30, 44, .9], [25, 48, 1.1], [60, 26, .7], [-70, 30, .6], [10, 16, .8], [150, 40, 1], [200, 30, .8], [240, 46, .9]].map(([ph, y, r]) => { const p = surf(ph, y, yaw, -2); return p.d > .05 ? `<circle cx="${p.x.toFixed(2)}" cy="${y}" r="${r}" fill="#fff"/>` : '' }).join('') : '';
    return `<svg class="oav" style="animation-delay:-${(gid % 11 * .23).toFixed(2)}s" viewBox="0 -8 64 72" width="${size}" height="${(size * 72 / 64).toFixed(1)}" role="img" aria-label="${esc(title || 'アバター')}"><defs>${defs}</defs>
<ellipse cx="32" cy="61" rx="21" ry="4" fill="url(#${u}sh)"/>${capeBack}${under}
<path d="${BODY}" fill="url(#${u}b)"/><path d="${BODY}" fill="url(#${u}ao)"/>${stars}
<ellipse cx="22" cy="19" rx="9" ry="5.6" fill="url(#${u}hl)" transform="rotate(-32 22 19)"/><circle cx="15.5" cy="28" r="1.6" fill="#fff" opacity=".7"/>
<path d="M49 45 Q46 54 37 56.5" stroke="#fff" stroke-width="1.6" fill="none" opacity="${gal || metal ? .35 : .22}" stroke-linecap="round"/>
${tailSvg}${over}<g class="oeye" style="animation-delay:-${(gid % 13 * .31).toFixed(2)}s">${face}</g>${capeFront}${acc}${hat}</svg>`;
  }
  // 小さいアバターの動き（ぷるぷる・まばたき・ゲーム中のリアクション）
  (() => {
    const css = `.oav{transform-origin:50% 92%;animation:oavIdle 2.8s ease-in-out infinite;overflow:visible}
.oav .oeye{transform-box:view-box;transform-origin:32px 31px;animation:oavBlink 4.3s infinite}
@keyframes oavIdle{0%,100%{transform:scale(1,1)}50%{transform:scale(1.035,.965)}}
@keyframes oavBlink{0%,93%,100%{transform:scaleY(1)}95.5%{transform:scaleY(.08)}}
.turn .avs .oav,.r-hop .oav{animation:oavHop .9s ease-in-out infinite}
.r-hop .oav{animation-iteration-count:2}
@keyframes oavHop{0%,100%{transform:translateY(0) scale(1.05,.93)}18%{transform:scale(1,1)}45%{transform:translateY(-16%) scale(.96,1.05)}75%{transform:translateY(0) scale(1.07,.9)}}
.r-shake .oav{animation:oavShake .11s linear infinite}
@keyframes oavShake{0%,100%{transform:translateX(0) rotate(0)}25%{transform:translateX(-6%) rotate(-5deg)}75%{transform:translateX(6%) rotate(5deg)}}
.r-phew .oav{animation:oavPhew 1s ease-out 1}
@keyframes oavPhew{0%{transform:translateY(0) rotate(0)}45%{transform:translateY(-26%) rotate(200deg)}80%{transform:translateY(0) rotate(360deg) scale(1.08,.9)}100%{transform:rotate(360deg)}}
.r-boom .oav{animation:oavBoom 1.3s ease-out forwards}
@keyframes oavBoom{0%{transform:scale(1)}14%{transform:scale(1.4);filter:brightness(2.2) saturate(.4)}40%{transform:scale(1.2,.5)}100%{transform:scale(1.12,.62);filter:grayscale(1) brightness(.7)}}
.out .avs .oav{animation:none;transform:scale(1.12,.62);filter:grayscale(1) brightness(.72)}
.out .avs .oav .oeye{animation:none;transform:scaleY(.15)}
.r-stamp .oav{animation:oavStamp .55s ease-out 2}
@keyframes oavStamp{0%{transform:translateY(0)}30%{transform:translateY(-18%) scale(.94,1.08)}55%{transform:translateY(0) scale(1.16,.82)}100%{transform:scale(1)}}
.r-win .oav{animation:oavWin .7s ease-in-out infinite}
@keyframes oavWin{0%,100%{transform:translateY(0) scale(1.08,.9)}50%{transform:translateY(-24%) rotate(-8deg) scale(.95,1.06)}}
.oav.av3{object-fit:contain;-webkit-user-drag:none;user-select:none}
.picon{display:inline-block;position:relative;flex:none;border-radius:50%;overflow:hidden;border:2px solid #c9a45c;background:radial-gradient(circle at 50% 40%,#4a4252,#17141c 75%);box-shadow:0 2px 8px rgb(0 0 0/.5)}
.picon>*{position:absolute;left:49%;top:-50%;transform:translateX(-50%)}.picon .oav{animation:none}
.og.ach .box2{text-align:center;gap:12px;animation:achIn .5s cubic-bezier(.2,1.4,.4,1)}@keyframes achIn{from{transform:scale(.6);opacity:0}}
.og .achk{margin:0;font-family:Cinzel,serif;letter-spacing:.3em;font-size:12px;color:#c9a45c}
.og .achn{margin:0;font-size:20px;color:#f0dfb4;display:grid;gap:2px}.og .achn small{font-size:13px;color:#a99c86}
.og .achpet{position:relative;width:180px;height:180px;margin:0 auto;overflow:hidden;border-radius:50%;background:radial-gradient(circle,#3a3240,#17141c 72%);border:1px solid #4a3d26}.og .achpet>.achpin{position:absolute;left:0;top:-14px}.og .achpet .oav{animation:none}
.og .achav{display:flex;justify-content:center;min-height:170px;align-items:center}.og .achttl{margin:8px 0;font-family:'Shippori Mincho B1',serif;font-size:30px;color:#f2d98a;text-shadow:0 0 18px rgb(242 200 90/.45)}
.og .achg{margin:0;font-weight:700;color:#e8d9b8}.og .achp{margin:0;font-size:12px;color:#8a7f6c}
.og .achi{border:1px solid #4a3d26;padding:12px;display:grid;gap:4px}.og .achi b{font-size:20px;color:#f0dfb4}.og .achi small{color:#a99c86}.og .achi ul{margin:6px 0 0;padding:0;list-style:none;color:#e8d9b8}
.og .items .oav{animation:none}
.og .it.secret .q{display:grid;place-items:center;width:56px;height:64px;font-size:34px;color:#7d725f;font-family:'Shippori Mincho B1',serif}
.og .cct{margin:6px 0 0;font-size:13px;color:#a99c86}.og .ccrow{display:flex;flex-wrap:wrap;gap:8px}.og .ccb{width:36px;height:36px;border-radius:50%;border:2px solid #4a3d26;cursor:pointer;padding:0}.og .ccb[aria-pressed=true]{border-color:#f2d68a;box-shadow:0 0 0 2px #f2d68a}.og .items .oav .oeye{animation:none}
@media (prefers-reduced-motion:reduce){.oav,.oav .oeye{animation:none!important}}`;
    const s = document.createElement('style'); s.textContent = css; (document.head || document.documentElement).appendChild(s);
  })();
  // 本物の3D（WebGL）で回せるアバター。使えない端末では今までの2D版
  function spin3d(el, getAv, size = 170, title = '', opts = {}) {
    let stop2 = null;
    const fb = () => { stop2 = spin(el, getAv, Math.round(size * .85), title) };
    const s = window.Avatar3D && Avatar3D.mount(el, () => okAv(getAv()), size, { title, ...opts, onFail: fb });
    if (!s) fb();
    return () => { s && s(); stop2 && stop2() };
  }
  // スワイプで360度回せるアバター。el に描画し、止めるための関数を返す
  function spin(el, getAv, size = 150, title = '') {
    let yaw = 0, vel = 0, drag = null, last = 0, idle = true, raf = 0, alive = true;
    const draw = () => { el.innerHTML = avatar2d(getAv(), size, title, yaw) };
    const tick = t => {
      if (!alive) return; const dt = last ? Math.min(50, t - last) : 16; last = t;
      if (!drag) { if (Math.abs(vel) > .02) { yaw += vel * dt; vel *= Math.pow(.94, dt / 16) } else if (idle) yaw += .03 * dt }
      draw(); raf = requestAnimationFrame(tick);
    };
    el.style.touchAction = 'pan-y'; el.style.cursor = 'grab';
    el.addEventListener('pointerdown', e => { drag = { x: e.clientX, t: performance.now() }; vel = 0; idle = false; el.setPointerCapture(e.pointerId) });
    el.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, now = performance.now(); yaw += dx * .9; vel = dx * .9 / Math.max(8, now - drag.t); drag = { x: e.clientX, t: now } });
    const up = () => { drag = null };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { idle = false; draw(); el.addEventListener('pointermove', () => draw()); return () => { alive = false } }
    raf = requestAnimationFrame(tick);
    return () => { alive = false; cancelAnimationFrame(raf) };
  }
  const GOBLET = '<svg class="ogob" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 3h14v4a7 7 0 0 1-14 0z" fill="#f2c230" stroke="#1d1a2e" stroke-width="1.6"/><path d="M5 5H2.5a3 3 0 0 0 3 4M19 5h2.5a3 3 0 0 1-3 4" fill="none" stroke="#1d1a2e" stroke-width="1.4"/><path d="M12 14v4M8 21h8l-1-3H9z" fill="#f2c230" stroke="#1d1a2e" stroke-width="1.6" stroke-linejoin="round"/><path d="M8 5v2a4 4 0 0 0 2 3" stroke="#fff" stroke-width="1.2" fill="none" opacity=".7"/></svg>';
  const unlockedAt = n => [...COLORS.map(x => ({ ...x, k: '色' })), ...HATS.map(x => ({ ...x, k: '帽子' })), ...ACCS.map(x => ({ ...x, k: 'アクセ' })), ...FACES.map(x => ({ ...x, k: '目' })), ...TITLES.map(x => ({ ...x, k: '二つ名' }))].filter(x => x.g === n);

  // ---------- 共通の小さなUI部品 ----------
  const CSS = `<style>
.og{position:fixed;inset:0;z-index:98;background:radial-gradient(ellipse at 50% 110%,rgb(255 110 40/.22),transparent 55%),radial-gradient(ellipse at 50% 0%,#1d2029,#0c0b0f 70%);color:#d8cfbf;display:grid;place-items:center;padding:24px;font-family:"Zen Kaku Gothic New","M PLUS Rounded 1c",system-ui,sans-serif;overflow:auto}
.og form,.og .box2{position:relative;width:min(100%,390px);display:grid;gap:12px;padding:24px 20px;background:linear-gradient(180deg,#211e25,#17151b);border:1px solid #4a3d26;box-shadow:inset 0 0 0 4px #0f0e12,inset 0 0 0 5px rgb(201 164 92/.25),0 24px 50px rgb(0 0 0/.7)}
.og h2{font-family:"Cinzel","Shippori Mincho B1",serif;font-weight:800;font-size:28px;line-height:1.2;margin:0;letter-spacing:.06em;background:linear-gradient(#f2dfae,#c9a45c 50%,#7a5a26);-webkit-background-clip:text;background-clip:text;color:transparent}
.og input{font:inherit;font-size:16px;min-height:50px;border-radius:0;border:1px solid #4a3d26;background:#0c0b0f;color:#e9dfc8;padding:0 14px;width:100%;box-sizing:border-box}
.og input:focus{border-color:#c9a45c;outline:none}
.og .ob{min-height:50px;border-radius:0;border:1px solid #c9a45c;background:linear-gradient(#7d2222,#6e1b1b);color:#f2e6cf;font:inherit;font-weight:700;letter-spacing:.15em;box-shadow:inset 0 0 0 2px #3a0d0d;cursor:pointer}
.og .ob.sub{background:none;border-color:#4a3d26;box-shadow:none;color:#a89f8f}
.og .ol{background:none;border:0;color:#a89f8f;font:inherit;text-decoration:underline;cursor:pointer;min-height:44px}
.og p{margin:0;color:#a89f8f;font-size:14px;line-height:1.7}
.og .err{color:#e07a6a;font-weight:700;min-height:1.2em}
.og .tabs{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.og .tabs button{flex:1;min-height:44px;font-size:14px !important;padding:0 2px;white-space:nowrap;border-radius:0;border:1px solid #4a3d26;background:none;color:#a89f8f;font:inherit;font-weight:700;cursor:pointer}.og .tabs button[aria-pressed=true]{background:#2a2418;color:#e9c97a;border-color:#c9a45c}
.og .prev{display:grid;place-items:center;background:radial-gradient(ellipse at 50% 85%,rgb(255 120 40/.25),transparent 60%),radial-gradient(circle,#2a2630,#141218);padding:10px;border:1px solid #4a3d26}
.og .items{display:grid;grid-template-columns:repeat(auto-fill,minmax(80px,1fr));gap:10px;max-height:40vh;overflow:auto;padding:2px}
.og .it{display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 2px;border-radius:0;border:1px solid #3a3226;background:#0f0e12;color:#d8cfbf;font:inherit;font-size:13px;cursor:pointer;position:relative}
.og .it[aria-pressed=true]{border-color:#c9a45c;box-shadow:0 0 0 1px #c9a45c,0 0 14px rgb(201 164 92/.3)}
.og .it.lock{opacity:.4;cursor:not-allowed}.og .it .lk{font-size:13px;color:#c9a45c;display:flex;align-items:center;gap:2px}
.og .gb{display:inline-flex;align-items:center;gap:4px;font-weight:700;color:#c9a45c}
.og .ttl{margin:0;text-align:center;font-family:"Shippori Mincho B1",serif;color:#c9a45c;letter-spacing:.15em;font-size:15px}
.og .it.tt{min-height:58px;justify-content:center;font-family:"Shippori Mincho B1",serif;font-size:14px;padding:8px 6px;text-align:center}
.og .items.wide{grid-template-columns:1fr}
.og .fr{display:flex;align-items:center;gap:10px;padding:8px 10px;border:1px solid #3a3226;background:#0f0e12}
.og .fr b{display:block;color:#efe4cf}.og .fr small{color:#c9a45c;font-size:13px}.og .fr .st{font-size:13px;color:#8d8576}.og .fr .st.on{color:#7fd18a}
.og .fr button{margin-left:auto;min-height:44px;padding:0 14px;border:1px solid #c9a45c;background:linear-gradient(#7d2222,#6e1b1b);color:#f2e6cf;font:inherit;font-weight:700;cursor:pointer}
.og .fr button:disabled{opacity:.5;cursor:default}
.inv{position:fixed;left:12px;right:12px;top:calc(12px + env(safe-area-inset-top));z-index:120;max-width:460px;margin:0 auto;display:flex;align-items:center;gap:12px;padding:12px 14px;background:linear-gradient(180deg,#211e25,#17151b);border:1px solid #c9a45c;box-shadow:0 18px 40px rgb(0 0 0/.7);color:#e9dfc8;font-family:"Zen Kaku Gothic New",system-ui,sans-serif;animation:invIn .35s ease-out}
@keyframes invIn{from{transform:translateY(-120%)}}
.inv p{margin:0;flex:1;font-size:14px;line-height:1.5}.inv b{color:#c9a45c}
.inv button{min-height:44px;padding:0 14px;border:1px solid #c9a45c;background:linear-gradient(#7d2222,#6e1b1b);color:#f2e6cf;font:inherit;font-weight:700;cursor:pointer}.inv button.sub{background:none;border-color:#4a3d26;color:#a89f8f}
</style>`;
  function overlay(html) { const d = document.createElement('div'); d.className = 'og'; d.innerHTML = CSS + html; document.body.appendChild(d); return d; }

  // ---------- メールログイン ----------
  const AUTH_ERR = {
    'auth/invalid-email': 'メールアドレスの形が正しくありません', 'auth/missing-password': 'パスワードを入れてね',
    'auth/weak-password': 'パスワードは6文字以上にしてね', 'auth/email-already-in-use': 'このメールアドレスはもう登録されています。ログインしてね',
    'auth/invalid-credential': 'メールアドレスかパスワードが違います', 'auth/wrong-password': 'メールアドレスかパスワードが違います',
    'auth/user-not-found': 'このメールアドレスは登録されていません', 'auth/too-many-requests': '回数が多すぎます。少し待ってからもう一度',
    'auth/operation-not-allowed': 'Firebaseで「メール/パスワード」ログインがまだ有効になっていません', 'auth/network-request-failed': 'ネットにつながりません'
  };
  function showLogin() {
    return new Promise(res => {
      let mode = 'in';
      const d = overlay(`<form><h2>masakingame</h2><p>メールアドレスでログインすると、アバターとゴブレットがどのスマホからでも引き継がれます。</p>
<div class="tabs"><button type="button" data-m="in" aria-pressed="true">ログイン</button><button type="button" data-m="up" aria-pressed="false">はじめて登録</button></div>
<input id="oName" maxlength="12" placeholder="なまえ（ゲームで表示）" autocomplete="nickname" hidden>
<input id="oMail" type="email" placeholder="メールアドレス" autocomplete="email" required>
<input id="oPass" type="password" placeholder="パスワード（6文字以上）" autocomplete="current-password" minlength="6" required>
<p class="err" id="oErr"></p><button class="ob" id="oGo">ログイン</button><button type="button" class="ol" id="oReset">パスワードを忘れた</button></form>`);
      const $ = s => d.querySelector(s), err = m => $('#oErr').textContent = m;
      d.querySelectorAll('[data-m]').forEach(b => b.addEventListener('click', () => {
        mode = b.dataset.m; d.querySelectorAll('[data-m]').forEach(x => x.setAttribute('aria-pressed', x === b));
        $('#oName').hidden = mode !== 'up'; $('#oGo').textContent = mode === 'up' ? '登録してはじめる' : 'ログイン';
        $('#oPass').autocomplete = mode === 'up' ? 'new-password' : 'current-password'; err('');
      }));
      $('#oReset').addEventListener('click', async () => {
        const m = $('#oMail').value.trim(); if (!m) { err('先にメールアドレスを入れてね'); return }
        try { await firebase.auth().sendPasswordResetEmail(m); err(''); $('#oErr').textContent = 'パスワード再設定のメールを送りました（迷惑メールフォルダも見てね）' }
        catch (e) { err(AUTH_ERR[e.code] || e.message) }
      });
      d.querySelector('form').addEventListener('submit', async e => {
        e.preventDefault(); err('');
        const m = $('#oMail').value.trim(), p = $('#oPass').value, n = $('#oName').value.trim().slice(0, 12);
        if (mode === 'up' && !n) { err('なまえを入れてね'); return }
        $('#oGo').disabled = true;
        try {
          const auth = firebase.auth();
          const cred = mode === 'up' ? await auth.createUserWithEmailAndPassword(m, p) : await auth.signInWithEmailAndPassword(m, p);
          if (mode === 'up') store.set('orige_pending_name', n);
          d.remove(); res(cred.user);
        } catch (e2) { err(AUTH_ERR[e2.code] || e2.message); $('#oGo').disabled = false }
      });
    });
  }

  // ---------- 合言葉 ----------
  function askKey() {
    return new Promise(res => {
      const saved = store.get('orige_key', '');
      if (saved) return res(saved);
      const d = overlay(`<form><h2>合言葉を入れてね</h2><p>仲間うちで決めた合言葉です。同じ合言葉の人どうしで、同じ部屋とカードの写真を使えます。</p><input id="oKey" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="合言葉（8文字以上）" minlength="8" required><button class="ob">入る</button><p>合言葉が違うと、だれもいない別の部屋に入ります。</p></form>`);
      d.querySelector('h2').style.fontFamily = '"Shippori Mincho B1",serif';
      d.querySelector('form').addEventListener('submit', e => {
        e.preventDefault(); const v = d.querySelector('#oKey').value.trim(); if (v.length < 8) return;
        store.set('orige_key', v); d.remove(); res(v);
      });
    });
  }
  async function hashKey(k) {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('orige:' + k));
    return 'k' + [...new Uint8Array(b)].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join('');
  }

  // ---------- 起動 ----------
  const ready = (async () => {
    if (!CFG.apiKey || CFG.apiKey.includes('ここ')) throw { code: 'no-config' };
    firebase.initializeApp(CFG);
    db = firebase.database();
    // 2回目以降は自動ログイン（ログイン状態を端末に保存）
    try { await firebase.auth().setPersistence(firebase.auth.Auth.Persistence.LOCAL) } catch (e) {}
    db.ref('.info/serverTimeOffset').on('value', s => { offset = s.val() || 0 });
    const user = await new Promise(res => {
      let asked = false;
      const un = firebase.auth().onAuthStateChanged(u => {
        if (u && !u.isAnonymous) { un(); res(u) }
        else if (!asked) { asked = true; showLogin().then(res) }
      });
    });
    uid = user.uid; email = user.email || '';
    const pref = db.ref('users/' + uid);
    const first = (await pref.once('value')).val();
    if (!first) {
      const n = store.get('orige_pending_name', '') || (email.split('@')[0] || 'ねこ').slice(0, 12);
      await pref.set({ name: n, avatar: DEF_AV, goblets: 0, wins: 0, games: 0 });
    }
    await new Promise(res => pref.on('value', s => {
      const v = s.val() || {};
      const gb = Math.max(0, v.goblets | 0), ow = (v.owned && typeof v.owned === 'object') ? v.owned : {}; profile = { code: v.code || '', title: ownTitle(ow, v.title), name: String(v.name || 'ねこ').slice(0, 12), avatar: clampAv(v.avatar, ow), owned: ow, ach: (v.ach && typeof v.ach === 'object') ? v.ach : {}, lossStreak: v.lossStreak | 0, goblets: gb, wins: v.wins | 0, games: v.games | 0, lastGame: v.lastGame || '' };
      subs.forEach(f => { try { f(profile) } catch (e) {} }); res();
    }));
    await approvalGate(user);
    if (!profile.code) await makeCode();
    const on = db.ref('online/' + uid);
    db.ref('.info/connected').on('value', s => { if (s.val()) { on.onDisconnect().remove(); on.set(true) } });
    on.onDisconnect().remove(); on.set(true);
    listenInvites();
    const key = await hashKey('masakingame-members'); // 承認制なので合言葉は不要（全員共通の固定値）
    return { db, uid, key };
  })();

  // 試合結果を自分のプロフィールに記録（同じ試合は1回だけ）。勝ったらゴブレット+1
  async function award(gameId, won) {
    const before = profile ? profile.goblets : 0;
    let after = before, counted = false, got = [];
    await db.ref('users/' + uid).transaction(p => {
      if (!p) return p;
      if (p.lastGame === gameId) { after = p.goblets | 0; return }
      counted = true;
      p.games = (p.games | 0) + 1; p.lastGame = gameId;
      if (won) { p.wins = (p.wins | 0) + 1; p.goblets = (p.goblets | 0) + 1 }
      p.lossStreak = won ? 0 : (p.lossStreak | 0) + 1;
      // 実績のチェック
      got = []; p.ach = p.ach || {}; p.owned = p.owned || {};
      const ok = { lose5: p.lossStreak >= 3, lose5x: p.lossStreak >= 5 };
      for (const a of ACHS) if (ok[a.id] && !p.ach[a.id]) { p.ach[a.id] = Date.now(); a.rewards.forEach(([c, id]) => { p.owned[c + ':' + id] = true }); got.push(a) }
      after = p.goblets | 0; return p;
    });
    if (counted && got.length) setTimeout(() => showAch(got), 2600);
    return { counted, goblets: after, unlocked: [], achievements: got.map(a => a.id) };
  }

  const rewardName = ([c, id]) => { const l = c === 'cloth' ? CLOTHES : c === 'back' ? BACKS : c === 'title' ? TITLES : c === 'pet' ? PETS : c === 'body' ? BODIES : c === 'color' ? COLORS : c === 'hat' ? HATS_ALL : c === 'acc' ? ACCS_ALL : c === 'fx' ? FXS : FACES_ALL; return { c: { fx: '顔プラス', title: '二つ名', pet: 'ペット', body: '体', color: '色', hat: '帽子', acc: 'アクセ', face: '目', cloth: '服', back: '背中' }[c], n: find(l, id).n } };
  // 実績で手に入れた物を、1個ずつポップアップで見せる
  const achQ = []; let achBusy = false;
  function showAch(list) {
    list.forEach(a => a.rewards.forEach(r => achQ.push({ a, r })));
    if (!achBusy) next();
    function next() {
      if (!achQ.length) { achBusy = false; return }
      achBusy = true;
      const { a, r } = achQ.shift(), x = rewardName(r), [c, id] = r, last = !achQ.length;
      const av = profile ? profile.avatar : DEF_AV;
      const show = c === 'title' ? `<p class="achttl">${esc(x.n)}</p>`
        : c === 'pet' ? `<div class="achpet"><div class="achpin">${avatar({ ...av, [c]: id }, 180, x.n)}</div></div>`
        : `<div class="achav">${avatar({ ...av, [c]: id }, 150, x.n)}</div>`;
      const o = document.createElement('div'); o.className = 'og ach';
      o.innerHTML = CSS + `<div class="box2" role="dialog" aria-label="実績解除"><p class="achk">ACHIEVEMENT UNLOCKED</p><h2 class="ot">実績解除！</h2><p class="achn">「${esc(a.n)}」<small>${esc(a.d)}</small></p>${show}<p class="achg">${x.c}「${esc(x.n)}」を手に入れた！</p>${achQ.length ? `<p class="achp">あと${achQ.length}個</p>` : ''}<button class="ob" id="achOk">${last ? 'やったね' : '次へ'}</button></div>`;
      document.body.appendChild(o);
      let stop3 = null; const pin = o.querySelector('.achpin');
      if (pin && window.Avatar3D && Avatar3D.supported()) stop3 = Avatar3D.mount(pin, () => okAv({ ...av, [c]: id }), 180, { auto: false, yaw: .35, tapJump: false, focus: 'pet' });
      o.querySelector('#achOk').onclick = () => { stop3 && stop3(); o.remove(); next() };
    }
  }
  const achList = () => ACHS.map(a => { const done = !!(profile && profile.ach && profile.ach[a.id]); return done ? { ...a, done, rewardText: a.rewards.map(r => { const x = rewardName(r); return `${x.c}「${x.n}」` }).join('・') } : { id: a.id, n: '？？？', d: '？？？', done, rewardText: '？？？' } });

  // ---------- 管理者の承認 ----------
  // 新しく登録した人は「承認待ち」になり、管理者（正木さん）が承認するまで遊べない。
  // 最初に「管理者になる」を押した人が管理者。データはルールで承認済みの人しか読めない。
  let admin = false;
  async function approvalGate(user) {
    admin = !!(await db.ref('admins/' + uid).once('value')).val();
    if ((await db.ref('approved/' + uid).once('value')).val()) return;
    const noAdmin = !(await db.ref('admins').once('value')).val();
    if (noAdmin) {
      await new Promise(res => {
        const d = overlay(`<div class="box2"><h2 style="font-family:'Shippori Mincho B1',serif">管理者の登録</h2><p>まだ管理者がいません。このサイトの持ち主なら「管理者になる」を押してください。以後、新しく登録した人はあなたが承認するまで遊べなくなります。</p><button class="ob" id="beAdmin">管理者になる</button><p>持ち主でなければ、このまま閉じて持ち主に連絡してください。</p></div>`);
        d.querySelector('#beAdmin').addEventListener('click', async () => {
          await db.ref('admins/' + uid).set(true); await db.ref('approved/' + uid).set(true); admin = true; d.remove(); res();
        });
      });
      return;
    }
    await db.ref('pending/' + uid).set({ name: profile.name, email, at: Date.now() });
    await new Promise(res => {
      const d = overlay(`<div class="box2"><h2 style="font-family:'Shippori Mincho B1',serif">承認待ち</h2><p><b></b> さん、登録ありがとうございます。管理者が承認するとそのまま入れます。この画面は開いたままで大丈夫です。</p><button class="ob sub" id="pwOut">ログアウト</button></div>`);
      d.querySelector('b').textContent = profile.name;
      d.querySelector('#pwOut').addEventListener('click', async () => { await db.ref('pending/' + uid).remove(); await firebase.auth().signOut(); location.reload() });
      const ref = db.ref('approved/' + uid);
      ref.on('value', s => { if (s.val()) { ref.off(); db.ref('pending/' + uid).remove(); d.remove(); res() } });
    });
  }
  function listenPending(cb) { const r = db.ref('pending'); r.on('value', s => { const v = s.val() || {}; cb(Object.keys(v).map(id => ({ id, name: String(v[id].name || '？').slice(0, 12), email: String(v[id].email || ''), at: v[id].at || 0 })).sort((a, b) => a.at - b.at)) }); return () => r.off() }
  async function approve(id) { await db.ref('approved/' + id).set(true); await db.ref('pending/' + id).remove() }
  const reject = id => db.ref('pending/' + id).remove();
  function listenMembers(cb) {
    const r = db.ref('approved'), names = {};
    r.on('value', async s => { const ids = Object.keys(s.val() || {}); for (const id of ids) if (!names[id]) names[id] = String((await db.ref('users/' + id + '/name').once('value')).val() || '？').slice(0, 12); cb(ids.map(id => ({ id, name: names[id], me: id === uid }))) });
    return () => r.off();
  }
  const revoke = id => id === uid ? Promise.resolve() : db.ref('approved/' + id).remove();

  // ---------- フレンド ----------
  const CODE_CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  async function makeCode() {
    for (let i = 0; i < 8; i++) {
      let c = ''; for (let k = 0; k < 6; k++) c += CODE_CH[Math.floor(Math.random() * CODE_CH.length)];
      let won = false;
      await db.ref('codes/' + c).transaction(cur => { if (cur) return; won = true; return uid });
      if (won) { await db.ref('users/' + uid).transaction(p => { if (!p) return p; p.code = c; return p }); return c }
    }
  }
  const fmtCode = c => c ? c.slice(0, 3) + '-' + c.slice(3) : '';
  // フレンド一覧（プロフィールとオンライン状態つき）を購読
  function listenFriends(cb) {
    const subs2 = {}, data = {};
    const emit = () => cb(Object.keys(subs2).map(id => ({ id, ...(data[id] || {}) })).sort((a, b) => (b.online - a.online) || String(a.name).localeCompare(b.name)));
    const ref = db.ref('friends/' + uid);
    ref.on('value', s => {
      const ids = Object.keys(s.val() || {});
      for (const id of Object.keys(subs2)) if (!ids.includes(id)) { subs2[id](); delete subs2[id]; delete data[id] }
      for (const id of ids) if (!subs2[id]) {
        data[id] = { name: '…', avatar: DEF_AV, title: 'novice', goblets: 0, online: false };
        const u = db.ref('users/' + id), o = db.ref('online/' + id);
        u.on('value', x => { const v = x.val() || {}; const g = v.goblets | 0, ow = v.owned || {}; data[id] = { ...data[id], name: String(v.name || '？').slice(0, 12), avatar: clampAv(v.avatar, ow), title: ownTitle(ow, v.title), goblets: g }; emit() });
        o.on('value', x => { data[id] = { ...data[id], online: !!x.val() }; emit() });
        subs2[id] = () => { u.off(); o.off() };
      }
      emit();
    });
    return () => { ref.off(); Object.values(subs2).forEach(f => f()) };
  }
  function listenRequests(cb) {
    const ref = db.ref('friendreq/' + uid);
    ref.on('value', s => { const v = s.val() || {}; cb(Object.keys(v).map(id => ({ id, name: String(v[id]?.name || '？').slice(0, 12) }))) });
    return () => ref.off();
  }
  async function sendRequest(raw) {
    const c = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (c.length !== 6) throw new Error('フレンドコードは6文字です（例：ABC-123）');
    const to = (await db.ref('codes/' + c).once('value')).val();
    if (!to) throw new Error('そのコードの人は見つかりませんでした');
    if (to === uid) throw new Error('それは自分のコードです');
    if ((await db.ref('friends/' + uid + '/' + to).once('value')).val()) throw new Error('もうフレンドです');
    await db.ref('friendreq/' + to + '/' + uid).set({ name: profile.name, at: Date.now() });
  }
  async function acceptRequest(from) {
    await db.ref('friends/' + uid + '/' + from).set(true);
    await db.ref('friends/' + from + '/' + uid).set(true);
    await db.ref('friendreq/' + uid + '/' + from).remove();
  }
  const declineRequest = from => db.ref('friendreq/' + uid + '/' + from).remove();
  async function removeFriend(fid) { await db.ref('friends/' + uid + '/' + fid).remove(); await db.ref('friends/' + fid + '/' + uid).remove() }

  // ルームへの招待（ロビーから送る／どの画面でも受け取れる）
  function openInvite(room) {
    const d = overlay(`<div class="box2"><h2 style="font-family:'Shippori Mincho B1',serif">フレンドを招待</h2><p>「${esc(room.gameName)}」のルーム <b>${esc(room.room)}</b> に呼びます。オンラインの人が上に並びます。</p><div class="items wide" id="ivList"><p>読み込み中…</p></div><button class="ob sub" id="ivClose">閉じる</button></div>`);
    const sent = new Set();
    const stop = listenFriends(list => {
      const el = d.querySelector('#ivList');
      el.innerHTML = list.length ? list.map(f => `<div class="fr">${avatar(f.avatar, 40, f.name)}<div><small>${esc(titleOf(f.title))}</small><b>${esc(f.name)}</b><span class="st${f.online ? ' on' : ''}">${f.online ? '● オンライン' : 'オフライン'}</span></div><button data-id="${esc(f.id)}" ${sent.has(f.id) ? 'disabled' : ''}>${sent.has(f.id) ? '送信済み' : '招待'}</button></div>`).join('') : '<p>まだフレンドがいません。ポータルの「フレンド」からコードを交換してね。</p>';
    });
    d.querySelector('#ivList').addEventListener('click', async e => {
      const b = e.target.closest('button[data-id]'); if (!b) return; const id = b.dataset.id;
      b.disabled = true; b.textContent = '送信中…';
      try { await db.ref('invites/' + id + '/' + Math.random().toString(36).slice(2, 10)).set({ from: uid, name: profile.name, room: room.room, key: room.key, game: room.game, gameName: room.gameName, at: Date.now() }); sent.add(id); b.textContent = '送信済み' }
      catch (err) { b.disabled = false; b.textContent = '招待' }
    });
    d.querySelector('#ivClose').addEventListener('click', () => { stop(); d.remove() });
  }
  function listenInvites() {
    const ref = db.ref('invites/' + uid);
    let shown = '';
    ref.on('value', s => {
      const v = s.val() || {}, ids = Object.keys(v).filter(k => Date.now() - (v[k].at || 0) < 30 * 60 * 1000);
      for (const k of Object.keys(v)) if (!ids.includes(k)) db.ref('invites/' + uid + '/' + k).remove();
      const id = ids.sort((a, b) => v[b].at - v[a].at)[0];
      if (!id || id === shown) return; shown = id;
      const iv = v[id], game = /^[a-z0-9_-]+\.html$/i.test(iv.game || '') ? iv.game : 'index.html';
      document.querySelector('.inv')?.remove();
      const el = document.createElement('div'); el.className = 'inv';
      el.innerHTML = `<p><b></b> から「<span></span>」の招待が届きました</p><button>参加</button><button class="sub">あとで</button>`;
      el.querySelector('b').textContent = String(iv.name || '？').slice(0, 12); el.querySelector('span').textContent = String(iv.gameName || 'ゲーム').slice(0, 20);
      if (!document.getElementById('ogInvCss')) { const st = document.createElement('div'); st.id = 'ogInvCss'; st.innerHTML = CSS; st.hidden = true; document.body.appendChild(st) }
      document.body.appendChild(el);
      const done = () => { db.ref('invites/' + uid + '/' + id).remove(); el.remove() };
      el.querySelectorAll('button')[0].addEventListener('click', () => {
        store.set('dk_room', String(iv.room || 'main').replace(/[^a-z0-9-]/g, '').slice(0, 20));
        if (/^k[0-9a-f]{24}$/.test(iv.key || '')) store.set('dk_joinkey', iv.key);
        done(); location.href = game + (location.pathname.endsWith(game) ? '?r=' + Date.now() : '');
      });
      el.querySelectorAll('button')[1].addEventListener('click', done);
    });
  }

  // ---------- 着せかえ部屋 ----------
  function openWardrobe() {
    if (!profile) return;
    let av = { ...profile.avatar }, tab = 'body', name = profile.name, title = profile.title;
    const d = overlay(`<div class="box2"><div style="display:flex;justify-content:space-between;align-items:center"><h2>着せかえ</h2><span class="gb" id="wG"></span></div>
<p class="ttl" id="wTitle"></p><div class="prev" id="wPrev" aria-label="スワイプで回せます"></div><p style="text-align:center;margin-top:-6px">← スワイプでくるっと回せます →</p><input id="wName" maxlength="12" placeholder="なまえ" value="${esc(name)}">
<div class="tabs"><button type="button" data-t="body" aria-pressed="true">体</button><button type="button" data-t="color" aria-pressed="false">色</button><button type="button" data-t="face" aria-pressed="false">顔</button><button type="button" data-t="fx" aria-pressed="false">顔＋</button><button type="button" data-t="hat" aria-pressed="false">帽子</button><button type="button" data-t="cloth" aria-pressed="false">服</button><button type="button" data-t="back" aria-pressed="false">背中</button><button type="button" data-t="pet" aria-pressed="false">ペット</button><button type="button" data-t="title" aria-pressed="false">二つ名</button></div>
<div class="items" id="wItems"></div><div id="wExtra"></div><p id="wMsg" style="min-height:1.4em;margin:0;color:#c9a45c"></p><p>ゲームで勝つとゴブレットがもらえます。ゴブレットを使って装飾品や二つ名を買えます（買った物はずっと使えます）。</p>
<button class="ob" id="wSave">保存する</button><button class="ob sub" id="wClose">閉じる</button>
<p style="text-align:center">${esc(email)}　<button type="button" class="ol" id="wOut">ログアウト</button></p></div>`);
    const $ = s => d.querySelector(s);
    const listOf = t => t === 'cloth' ? CLOTHES : t === 'back' ? BACKS : t === 'title' ? TITLES : t === 'body' ? BODIES : t === 'color' ? COLORS : t === 'hat' ? HATS : t === 'face' ? FACES : t === 'fx' ? FXS : t === 'pet' ? PETS : ACCS;
    const draw = () => {
      $('#wG').innerHTML = GOBLET + ' ×' + profile.goblets;
      $('#wTitle').textContent = titleOf(title);
      if (tab === 'title') {
        $('#wExtra').innerHTML = '';
        $('#wItems').innerHTML = TITLES.map(x => { const lock = !owns(profile.owned, 'title', x); if (lock && x.ach) return `<button type="button" class="it tt lock secret" data-id="${x.id}" aria-pressed="false"><span>？？？</span><span class="lk">実績</span></button>`; return `<button type="button" class="it tt${lock ? ' lock' : ''}" data-id="${x.id}" aria-pressed="${title === x.id}" ><span>${esc(x.n)}</span>${lock ? `<span class="lk">${x.ach ? '実績' : GOBLET + x.g}</span>` : ''}</button>` }).join('');
        return;
      }
      const list = listOf(tab);
      $('#wItems').innerHTML = list.map(x => {
        const lock = !owns(profile.owned, tab, x), sample = { ...av, [tab]: x.id };
        if (lock && x.ach) return `<button type="button" class="it lock secret" data-id="${x.id}" aria-pressed="false" aria-label="ひみつのアイテム"><b class="q">？</b><span>？？？</span><span class="lk">実績</span></button>`;
        return `<button type="button" class="it${lock ? ' lock' : ''}" data-id="${x.id}" aria-pressed="${av[tab] === x.id}" >${avatar(sample, 56, x.n, 0, tab === 'back' ? 'back' : '')}<span>${esc(x.n)}</span>${lock ? `<span class="lk">${GOBLET + x.g}</span>` : ''}</button>`;
      }).join('');
      $('#wExtra').innerHTML = tab === 'cloth' ? `<p class="cct">シンプルの色（無料）</p><div class="ccrow">${COLORS.map(c => `<button type="button" class="ccb" data-cc="${c.id}" aria-label="${esc(c.n)}" aria-pressed="${av.cloth === 'simple' && av.cc === c.id}" style="background:${c.c}"></button>`).join('')}</div>` : '';
    };
    draw();
    d.querySelectorAll('[data-t]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.t; d.querySelectorAll('[data-t]').forEach(x => x.setAttribute('aria-pressed', x === b)); draw() }));
    let arm = '';
    const pick = id => { if (tab === 'title') title = id; else av[tab] = id };
    $('#wItems').addEventListener('click', async e => {
      const b = e.target.closest('.it'); if (!b) return; const id = b.dataset.id, x = find(listOf(tab), id);
      if (!b.classList.contains('lock')) { arm = ''; $('#wMsg').textContent = ''; pick(id); draw(); return }
      if (tab !== 'title' && !x.ach) { av[tab] = id; draw() } // 試着
      if (x.ach) { arm = ''; $('#wMsg').textContent = 'ひみつのアイテム。ある実績を達成すると手に入ります'; return }
      if (profile.goblets < x.g) { arm = ''; $('#wMsg').textContent = `「${x.n}」は ${x.g}個。あと${x.g - profile.goblets}個たりません（試着中）`; return }
      const key = tab + ':' + id;
      if (arm !== key) { arm = key; $('#wMsg').textContent = `もう一度タップで「${x.n}」をゴブレット${x.g}個で買う`; return }
      arm = ''; let ok = false, ng = 0;
      await db.ref('users/' + uid).transaction(p => { ok = false; if (!p) return p; if ((p.goblets | 0) < x.g) return; p.goblets = (p.goblets | 0) - x.g; p.owned = p.owned || {}; p.owned[key] = true; ok = true; ng = p.goblets; return p });
      if (ok) { profile.owned = { ...profile.owned, [key]: true }; profile.goblets = ng; pick(id); $('#wMsg').textContent = `「${x.n}」を手に入れた！`; draw() } else $('#wMsg').textContent = '買えませんでした。もう一度ためしてね';
    });
    $('#wExtra').addEventListener('click', e => { const b = e.target.closest('[data-cc]'); if (!b) return; av.cc = b.dataset.cc; av.cloth = 'simple'; $('#wMsg').textContent = ''; draw() });
    $('#wName').addEventListener('input', e => { name = e.target.value.trim().slice(0, 12) });
    const stop = spin3d($('#wPrev'), () => av, 200, 'アバター');
    $('#wSave').addEventListener('click', async () => {
      if (!name) { $('#wName').focus(); return }
      const ok = clampAv(av, profile.owned), tt = ownTitle(profile.owned, title);
      await db.ref('users/' + uid).transaction(p => { if (!p) return p; p.name = name; p.avatar = ok; p.title = tt; return p });
      stop(); d.remove();
    });
    $('#wClose').addEventListener('click', () => { stop(); d.remove() });
    $('#wOut').addEventListener('click', async () => { await firebase.auth().signOut(); location.reload() });
  }

  return {
    VERSION: '39', spin3d, icon, achList, ready, CSS, avatar, spin, GOBLET, award, openWardrobe, openInvite, isAdmin: () => admin, listenPending, approve, reject, listenMembers, revoke, listenFriends, listenRequests, sendRequest, acceptRequest, declineRequest, removeFriend, fmtCode, titleOf,
    now: () => Date.now() + offset,
    profile: () => profile,
    onProfile(f) { subs.add(f); if (profile) f(profile); return () => subs.delete(f) },
    getName: () => profile?.name || '',
    setName: () => {},
    randomAvatar() { const r = l => l[Math.floor(Math.random() * l.length)].id; return { color: r(COLORS.slice(0, 8)), hat: r(HATS.slice(0, 5)), acc: r(ACCS.slice(0, 3)), face: r(FACES.slice(0, 5)) } },
    clearKey() { store.set('orige_key', ''); location.reload() },
    async logout() { await firebase.auth().signOut(); location.reload() },
    errorText(e) {
      if (e && e.code === 'no-config') return 'まだFirebaseの設定値が入っていません。common.js の CFG に設定をはり付けてね。';
      return 'オンラインにつながりませんでした（' + ((e && (e.code || e.message)) || e) + '）';
    }
  };
})();
