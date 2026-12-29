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
  const BODIES = [{ id: 'rock', n: 'いわほむ', g: 0 }, { id: 'round', n: 'まるほむ', g: 0 }, { id: 'd_faceless', n: '無貌', g: -2, gacha: 'SSR', s2: true }, { id: 'l_starkid', n: '星の子', g: -2, gacha: 'SSR', s3: true }];
  // 色：最初はしろだけ。基本の10色をゴブレットで買える
  const COLORS = [
    { id: 'white', n: 'しろ', c: '#e9e4da', g: 0 },
    { id: 'red', n: 'あか', c: '#d8493f', g: 3 }, { id: 'orange', n: 'オレンジ', c: '#e98a3c', g: 3 },
    { id: 'yellow', n: 'きいろ', c: '#ecc94b', g: 3 }, { id: 'green', n: 'みどり', c: '#5aae5e', g: 3 },
    { id: 'blue', n: 'あお', c: '#4f83d6', g: 3 }, { id: 'purple', n: 'むらさき', c: '#8a63c6', g: 3 },
    { id: 'pink', n: 'ピンク', c: '#eb93b3', g: 3 }, { id: 'brown', n: 'ちゃいろ', c: '#8b5d40', g: 3 },
    { id: 'grey', n: 'グレー', c: '#9d98a8', g: 3 }, { id: 'black', n: 'くろ', c: '#3e3a45', g: 3 },
    { id: 'bronze', n: 'どう', c: 'linear-gradient(135deg,#f0b07a,#8a4a20 55%,#d08a50)', g: -2, gacha: 'N' },
    { id: 'silver', n: 'ぎん', c: 'linear-gradient(135deg,#f4f6fa,#9aa0ab 55%,#e6e9ef)', g: -2, gacha: 'R' },
    { id: 'gold', n: 'きん', c: 'linear-gradient(135deg,#fff1b8,#d4a23a 55%,#f6d77a)', g: -2, gacha: 'SR' },
    { id: 'rainbow', n: 'にじ', c: 'linear-gradient(135deg,#ff6b6b,#ffd36b,#6bff95,#6bc8ff,#b66bff)', g: -2, gacha: 'SR' },
    { id: 'platinum', n: 'プラチナ', c: 'linear-gradient(135deg,#ffffff,#cfe0f5 30%,#f4e6ff 55%,#bcd2ea 80%,#ffffff)', g: -2, gacha: 'SSR' },
    { id: 'galaxy', n: 'ぎんが', c: 'radial-gradient(circle at 35% 30%,#bfe3ff,#1f4fb8 55%,#050c2e)', g: -2, gacha: 'SSR' },
    // クリスマス限定
    { id: 'santared', n: 'サンタレッド', c: '#c9232f', g: -2, gacha: 'N', xmas: true },
    { id: 'firgreen', n: 'もみの木', c: '#2f7a46', g: -2, gacha: 'N', xmas: true },
    { id: 'ginger', n: 'ジンジャー', c: '#b8743a', g: -2, gacha: 'N', xmas: true },
    { id: 'aurora', n: 'オーロラ', c: 'linear-gradient(160deg,#0a1030,#1fd18a 40%,#2ab8e0 60%,#a060ff 85%,#0a1030)', g: -2, gacha: 'SSR', xmas: true },
    // シーズン2「常闇の城」
    { id: 'd_ash', n: '墓場の灰', g: -2, gacha: 'N', s2: true, c: '#7d7884' },
    { id: 'd_poison', n: '毒沼', g: -2, gacha: 'N', s2: true, c: '#556b1f' },
    { id: 'd_dusk', n: '宵闇', g: -2, gacha: 'N', s2: true, c: '#2b2856' },
    { id: 'd_iron', n: '黒鉄', g: -2, gacha: 'R', s2: true, c: 'linear-gradient(135deg,#8d90a0,#22232b 55%,#5a5c6a)' },
    { id: 'd_abyss', n: '奈落', g: -2, gacha: 'SSR', s2: true, c: 'radial-gradient(circle at 50% 50%,#ff3a5a,#8a10d0 35%,#120c18 70%)' },
    // シーズン3「天光の聖域」
    { id: 'l_mist', n: '朝霧', g: -2, gacha: 'N', s3: true, c: '#c3d3e4' },
    { id: 'l_sun', n: '陽だまり', g: -2, gacha: 'N', s3: true, c: '#f0cd6a' },
    { id: 'l_bloom', n: '桜雲', g: -2, gacha: 'N', s3: true, c: '#f4c3bd' },
    { id: 'l_pearl', n: '真珠', g: -2, gacha: 'R', s3: true, c: 'linear-gradient(135deg,#fff,#f3d6e4 30%,#d6ecf4 60%,#f6ecd2)' },
    { id: 'l_amber', n: '琥珀', g: -2, gacha: 'R', s3: true, c: 'radial-gradient(circle at 35% 28%,#ffe2a0,#e88a1a 45%,#7a3006)' },
    { id: 'l_glass', n: 'ステンドグラス', g: -2, gacha: 'SR', s3: true, c: 'conic-gradient(from 20deg,#1c4fd0,#d02430,#f0a020,#1f9a5c,#7a2ab0,#3ab0e8,#1c4fd0)' },
    { id: 'l_dawn', n: '黎明', g: -2, gacha: 'SSR', s3: true, c: 'linear-gradient(0deg,#f0606a,#ffb347 45%,#fff2c0)' }
  ];
  // 帽子・アクセ・目は今は非公開（データは残してあり、順次出していく）
  const SOON = list => list.filter(x => x.g === 0 || x.pub);
  const HATS_ALL = [
    { id: 'l_laurel', n: '黄金の月桂冠', g: -2, gacha: 'N', s3: true, pub: true }, { id: 'l_sunpin', n: '日輪の髪飾り', g: -2, gacha: 'N', s3: true, pub: true }, { id: 'l_halo', n: '天使の輪', g: -2, gacha: 'R', s3: true, pub: true }, { id: 'l_starcrown', n: '巡る星の冠', g: -2, gacha: 'R', s3: true, pub: true }, { id: 'l_suncrown', n: '太陽の冠', g: -2, gacha: 'SR', s3: true, pub: true },
    { id: 'd_candle', n: '蝋燭の燭台', g: -2, gacha: 'N', s2: true, pub: true }, { id: 'd_batclip', n: '蝙蝠の髪飾り', g: -2, gacha: 'N', s2: true, pub: true }, { id: 'd_hood', n: '影の頭巾', g: -2, gacha: 'R', s2: true, pub: true }, { id: 'd_crown', n: '夜帝の冠', g: -2, gacha: 'SR', s2: true, pub: true },
    { id: 'santa', n: 'サンタ帽', g: -2, gacha: 'SR', pub: true, xmas: true }, { id: 'antler', n: 'トナカイの角', g: -2, gacha: 'R', pub: true, xmas: true }, { id: 'holly', n: 'ヒイラギ', g: -2, gacha: 'N', pub: true, xmas: true },
    { id: 'none', n: 'なし', g: 0 }, { id: 'beanie', n: 'ニット帽', g: 1 }, { id: 'party', n: 'パーティー帽', g: 2 },
    { id: 'band', n: 'はちまき', g: 3 }, { id: 'beret', n: 'ベレー帽', g: 4 }, { id: 'flower', n: 'お花', g: 5 },
    { id: 'chef', n: 'コック帽', g: 4, pub: true }, { id: 'witch', n: '魔女の帽子', g: 9 }, { id: 'crown', n: '王冠', g: -2, gacha: 'R', pub: true },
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
    { id: 'red', n: 'あかめ', g: 0 }, { id: 'l_star', n: '星の瞳', g: -2, gacha: 'N', s3: true, pub: true }, { id: 'l_rest', n: 'まどろみ', g: -2, gacha: 'N', s3: true, pub: true }, { id: 'l_halo', n: '金環の瞳', g: -2, gacha: 'R', s3: true, pub: true }, { id: 'd_evil', n: '魔眼', g: -2, gacha: 'N', s2: true, pub: true }, { id: 'd_hollow', n: '虚ろ', g: -2, gacha: 'N', s2: true, pub: true }, { id: 'derp', n: 'ちぐはぐ', g: 1, pub: true }, { id: 'dot', n: 'てんてん', g: 1, pub: true },
    { id: 'f_tall', n: 'たてめ', g: 1, pub: true }, { id: 'f_line', n: 'とじめ', g: 1, pub: true }, { id: 'f_ring', n: 'まるてん', g: 1, pub: true },
    { id: 'f_big', n: 'まんまる', g: 1, pub: true }, { id: 'f_flat', n: 'しかく', g: 1, pub: true }, { id: 'deadpan', n: 'ジト目', g: 2, pub: true },
    { id: 'f_angry', n: 'おこり', g: 2, pub: true }, { id: 'f_sad', n: 'しょんぼり', g: 2, pub: true }, { id: 'cross', n: 'ぎゅっ', g: 2, pub: true },
    { id: 'sleepy', n: 'すやすや', g: 2, pub: true }, { id: 'f_33', n: 'さんさん', g: 2, pub: true }, { id: 'smug', n: 'ドヤ目', g: 3, pub: true },
    { id: 'wide', n: 'びっくり', g: 3, pub: true }, { id: 'f_glasses', n: 'まるメガネ', g: 3, pub: true }, { id: 'f_hero', n: 'ヒーロー', g: 3, pub: true },
    { id: 'cute', n: 'きゅるん', g: 3, pub: true }, { id: 'f_dollar', n: 'ドル', g: 3, pub: true }, { id: 'f_heart', n: 'ハート', g: 3, pub: true },
    { id: 'f_star', n: 'ほし', g: 3, pub: true }
  ];
  const HATS = SOON(HATS_ALL), ACCS = SOON(ACCS_ALL), FACES = SOON(FACES_ALL);
  // 名前のプレート（名前の背景）
  const PLATES = [
    { id: 'none', n: 'なし', g: 0 },
    { id: 'gold', n: '金箔', g: -2, gacha: 'SR' },
    { id: 'sakura', n: '桜吹雪', g: -2, gacha: 'R' },
    { id: 'night', n: '星夜', g: -2, gacha: 'R' },
    { id: 'fire', n: '紅蓮', g: -2, gacha: 'R' },
    { id: 'ice', n: '氷晶', g: -2, gacha: 'R' },
    { id: 'jingle', n: 'ジングルベル', g: -2, gacha: 'R', xmas: true },
    { id: 'candy', n: 'キャンディケイン', g: -2, gacha: 'N', xmas: true },
    { id: 'snowy', n: '雪夜', g: -2, gacha: 'N', xmas: true },
    { id: 'wreath', n: 'リース', g: -2, gacha: 'N', xmas: true },
    { id: 'xtreep', n: 'クリスマスツリー', g: -2, gacha: 'N', xmas: true },
    { id: 'd_web', n: '蜘蛛の巣', g: -2, gacha: 'N', s2: true }, { id: 'd_crystal', n: '血晶', g: -2, gacha: 'R', s2: true }, { id: 'd_void', n: '深淵', g: -2, gacha: 'SR', s2: true },
    { id: 'l_ray', n: '木漏れ日', g: -2, gacha: 'N', s3: true }, { id: 'l_stained', n: '彩窓', g: -2, gacha: 'R', s3: true }, { id: 'l_dawn', n: '暁光', g: -2, gacha: 'SR', s3: true }
  ];
  // プレイマット（ゲームの盤面）：ガチャの景品。ゲームごとに、自分の画面だけ切りかえられる
  const MATS = [
    { id: 'none', n: '標準', g: 0 },
    { id: 'm_wood', n: '木目のテーブル', g: -2, gacha: 'N' }, { id: 'm_casino', n: 'カジノの赤', g: -2, gacha: 'N' }, { id: 'm_tatami', n: '畳', g: -2, gacha: 'N' },
    { id: 'm_denim', n: 'デニム', g: -2, gacha: 'N' }, { id: 'm_marble', n: '黒大理石', g: -2, gacha: 'N' },
    { id: 'm_night', n: '星座の夜空', g: -2, gacha: 'R' }, { id: 'm_sakura', n: '桜の水面', g: -2, gacha: 'R' },
    { id: 'm_climb', n: 'ボルダリングウォール', g: -2, gacha: 'SR' }, { id: 'm_gold', n: '黄金の盤', g: -2, gacha: 'SR' },
    { id: 'm_galaxy', n: '銀河', g: -2, gacha: 'SSR' },
    { id: 'd_ruin', n: '廃城の石畳', g: -2, gacha: 'R', s2: true }, { id: 'd_altar', n: '血月の祭壇', g: -2, gacha: 'SR', s2: true },
    { id: 'l_cloud', n: '雲海', g: -2, gacha: 'N', s3: true }, { id: 'l_temple', n: '白亜の神殿', g: -2, gacha: 'R', s3: true }, { id: 'l_rose', n: '聖堂のばら窓', g: -2, gacha: 'SR', s3: true },
    { id: 'w_ichimatsu', n: '市松', g: -2, gacha: 'N', s35: true }, { id: 'w_seigaiha', n: '青海波', g: -2, gacha: 'N', s35: true }, { id: 'w_asanoha', n: '麻の葉', g: -2, gacha: 'N', s35: true }, { id: 'w_shippo', n: '七宝', g: -2, gacha: 'N', s35: true }, { id: 'w_karesansui', n: '枯山水', g: -2, gacha: 'N', s35: true }, { id: 'w_fuji', n: '藤', g: -2, gacha: 'R', s35: true }, { id: 'w_kintsugi', n: '金継ぎ', g: -2, gacha: 'R', s35: true }, { id: 'w_momiji', n: '紅葉流し', g: -2, gacha: 'R', s35: true }, { id: 'w_sansui', n: '月夜山水', g: -2, gacha: 'R', s35: true }, { id: 'w_koi', n: '錦鯉', g: -2, gacha: 'SR', s35: true }, { id: 'w_tsuru', n: '月下の鶴', g: -2, gacha: 'SR', s35: true }, { id: 'w_sakura', n: '夜桜', g: -2, gacha: 'SR', s35: true }, { id: 'w_hanabi', n: '大花火', g: -2, gacha: 'SR', s35: true }, { id: 'w_unryu', n: '雲龍', g: -2, gacha: 'SSR', s35: true }, { id: 'w_houou', n: '鳳凰', g: -2, gacha: 'SSR', s35: true }, { id: 'w_kyubi', n: '九尾', g: -2, gacha: 'SSR', s35: true }
  ];
  // ---------- カードの裏面デザイン（ゲームごと・自分の画面だけ） ----------
  const CBACKS = [
    { id: 'none', n: '標準', g: 0 },
    { id: 'cb_navy', n: '紺のチェック', g: -2, gacha: 'N' }, { id: 'cb_red', n: 'クラシックレッド', g: -2, gacha: 'N' }, { id: 'cb_green', n: '緑のダイヤ', g: -2, gacha: 'N' }, { id: 'cb_dot', n: '水玉', g: -2, gacha: 'N' },
    { id: 'cb_wave', n: '青海波', g: -2, gacha: 'R' }, { id: 'cb_sakura', n: '夜桜', g: -2, gacha: 'R' }, { id: 'cb_stars', n: '月夜', g: -2, gacha: 'R' },
    { id: 'cb_climb', n: 'ホールド柄', g: -2, gacha: 'SR' }, { id: 'cb_gold', n: '金箔', g: -2, gacha: 'SR' },
    { id: 'cb_holo', n: 'ホログラム', g: -2, gacha: 'SSR' },
    { id: 'cb_dskull', n: '髑髏の紋章', g: -2, gacha: 'R', s2: true }, { id: 'cb_dcircle', n: '黒魔法陣', g: -2, gacha: 'SR', s2: true },
    { id: 'cb_llily', n: '白百合', g: -2, gacha: 'N', s3: true }, { id: 'cb_lsun', n: '日輪の紋章', g: -2, gacha: 'R', s3: true }, { id: 'cb_lwing', n: '天使の封蝋', g: -2, gacha: 'SR', s3: true },
    { id: 'cb_wichi', n: '金箔市松', g: -2, gacha: 'N', s35: true }, { id: 'cb_wkoi', n: '錦鯉', g: -2, gacha: 'R', s35: true }, { id: 'cb_wtsuru', n: '月下の鶴', g: -2, gacha: 'R', s35: true },
    { id: 'cb_wryu', n: '墨金の龍', g: -2, gacha: 'SR', s35: true, hid: true }, { id: 'cb_whou', n: '墨金の鳳凰', g: -2, gacha: 'SR', s35: true, hid: true }, { id: 'cb_wkyubi', n: '墨金の九尾', g: -2, gacha: 'SR', s35: true, hid: true }
  ];
  const CB_CSS = `#game.cb-cb_navy .back,.cbpv.cb-cb_navy{background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='50' r='44' fill='none' stroke='%23d9b866' stroke-width='3'/%3E%3Ccircle cx='50' cy='50' r='39' fill='none' stroke='%23d9b866' stroke-width='1.2' opacity='.7'/%3E%3Cpolygon points='50.0,16.0 55.4,37.1 74.0,26.0 62.9,44.6 84.0,50.0 62.9,55.4 74.0,74.0 55.4,62.9 50.0,84.0 44.6,62.9 26.0,74.0 37.1,55.4 16.0,50.0 37.1,44.6 26.0,26.0 44.6,37.1' fill='%23d9b866'/%3E%3Ccircle cx='50' cy='50' r='7' fill='none' stroke='%23d9b866' stroke-width='0'/%3E%3C/svg%3E") center/50% no-repeat,repeating-linear-gradient(0deg,rgb(255 255 255/.07) 0 2px,transparent 2px 8px),repeating-linear-gradient(90deg,rgb(255 255 255/.07) 0 2px,transparent 2px 8px),#1a2a52!important;border-color:#0c1630!important;box-shadow:inset 0 0 0 2px #1a2a52,inset 0 0 0 3.5px #c9a45c,0 3px 8px rgb(0 0 0/.35)!important}
#game.cb-cb_red .back,.cbpv.cb-cb_red{background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='50' r='44' fill='none' stroke='%23fff4ec' stroke-width='3'/%3E%3Ccircle cx='50' cy='50' r='39' fill='none' stroke='%23fff4ec' stroke-width='1.2' opacity='.7'/%3E%3Cpolygon points='50.0,16.0 55.4,37.1 74.0,26.0 62.9,44.6 84.0,50.0 62.9,55.4 74.0,74.0 55.4,62.9 50.0,84.0 44.6,62.9 26.0,74.0 37.1,55.4 16.0,50.0 37.1,44.6 26.0,26.0 44.6,37.1' fill='%23fff4ec'/%3E%3Ccircle cx='50' cy='50' r='7' fill='none' stroke='%23fff4ec' stroke-width='0'/%3E%3C/svg%3E") center/50% no-repeat,repeating-linear-gradient(45deg,rgb(0 0 0/.18) 0 2px,transparent 2px 6px),repeating-linear-gradient(-45deg,rgb(0 0 0/.18) 0 2px,transparent 2px 6px),#c2222e!important;border-color:#5a0a10!important;box-shadow:inset 0 0 0 3px #c2222e,inset 0 0 0 5px #fff4ec,0 3px 8px rgb(0 0 0/.35)!important}
#game.cb-cb_green .back,.cbpv.cb-cb_green{background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='50' r='44' fill='none' stroke='%23f2d68a' stroke-width='3'/%3E%3Ccircle cx='50' cy='50' r='39' fill='none' stroke='%23f2d68a' stroke-width='1.2' opacity='.7'/%3E%3Cpolygon points='50.0,16.0 55.4,37.1 74.0,26.0 62.9,44.6 84.0,50.0 62.9,55.4 74.0,74.0 55.4,62.9 50.0,84.0 44.6,62.9 26.0,74.0 37.1,55.4 16.0,50.0 37.1,44.6 26.0,26.0 44.6,37.1' fill='%23f2d68a'/%3E%3Ccircle cx='50' cy='50' r='7' fill='none' stroke='%23f2d68a' stroke-width='0'/%3E%3C/svg%3E") center/50% no-repeat,conic-gradient(from 45deg,#237a50 25%,#185a3b 0 50%,#237a50 0 75%,#185a3b 0) 0 0/12px 12px,#1f6b45!important;border-color:#0d2a1c!important;box-shadow:inset 0 0 0 2px #1f6b45,inset 0 0 0 3.5px #f2d68a,0 3px 8px rgb(0 0 0/.35)!important}
#game.cb-cb_dot .back,.cbpv.cb-cb_dot{background:radial-gradient(circle,#ffe3ea 0 2.2px,transparent 2.7px) 0 0/10px 10px,radial-gradient(circle,#ffe3ea 0 2.2px,transparent 2.7px) 5px 5px/10px 10px,#e0567a!important;border-color:#7a1a36!important;box-shadow:inset 0 0 0 3px #e0567a,inset 0 0 0 5px #fff,0 3px 8px rgb(0 0 0/.35)!important}
#game.cb-cb_wave .back,.cbpv.cb-cb_wave{background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='50' r='44' fill='none' stroke='%23f2d68a' stroke-width='3'/%3E%3Ccircle cx='50' cy='50' r='39' fill='none' stroke='%23f2d68a' stroke-width='1.2' opacity='.7'/%3E%3Cpolygon points='50.0,16.0 55.4,37.1 74.0,26.0 62.9,44.6 84.0,50.0 62.9,55.4 74.0,74.0 55.4,62.9 50.0,84.0 44.6,62.9 26.0,74.0 37.1,55.4 16.0,50.0 37.1,44.6 26.0,26.0 44.6,37.1' fill='%23f2d68a'/%3E%3Ccircle cx='50' cy='50' r='7' fill='none' stroke='%23f2d68a' stroke-width='0'/%3E%3C/svg%3E") center/46% no-repeat,radial-gradient(circle,#1d4f8a 0 42%,transparent 43%) center/58% 42% no-repeat,url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 20'%3E%3Crect width='40' height='20' fill='%231d4f8a'/%3E%3Cg transform='translate(0 20)'%3E%3Ccircle r='20' fill='%231d4f8a'/%3E%3Ccircle r='17' fill='%23e9efe8'/%3E%3Ccircle r='14' fill='%231d4f8a'/%3E%3Ccircle r='11' fill='%23e9efe8'/%3E%3Ccircle r='8' fill='%231d4f8a'/%3E%3Ccircle r='5' fill='%23e9efe8'/%3E%3C/g%3E%3Cg transform='translate(40 20)'%3E%3Ccircle r='20' fill='%231d4f8a'/%3E%3Ccircle r='17' fill='%23e9efe8'/%3E%3Ccircle r='14' fill='%231d4f8a'/%3E%3Ccircle r='11' fill='%23e9efe8'/%3E%3Ccircle r='8' fill='%231d4f8a'/%3E%3Ccircle r='5' fill='%23e9efe8'/%3E%3C/g%3E%3Cg transform='translate(20 10)'%3E%3Ccircle r='20' fill='%231d4f8a'/%3E%3Ccircle r='17' fill='%23e9efe8'/%3E%3Ccircle r='14' fill='%231d4f8a'/%3E%3Ccircle r='11' fill='%23e9efe8'/%3E%3Ccircle r='8' fill='%231d4f8a'/%3E%3Ccircle r='5' fill='%23e9efe8'/%3E%3C/g%3E%3Cg transform='translate(0 0)'%3E%3Ccircle r='20' fill='%231d4f8a'/%3E%3Ccircle r='17' fill='%23e9efe8'/%3E%3Ccircle r='14' fill='%231d4f8a'/%3E%3Ccircle r='11' fill='%23e9efe8'/%3E%3Ccircle r='8' fill='%231d4f8a'/%3E%3Ccircle r='5' fill='%23e9efe8'/%3E%3C/g%3E%3Cg transform='translate(40 0)'%3E%3Ccircle r='20' fill='%231d4f8a'/%3E%3Ccircle r='17' fill='%23e9efe8'/%3E%3Ccircle r='14' fill='%231d4f8a'/%3E%3Ccircle r='11' fill='%23e9efe8'/%3E%3Ccircle r='8' fill='%231d4f8a'/%3E%3Ccircle r='5' fill='%23e9efe8'/%3E%3C/g%3E%3Cg transform='translate(20 30)'%3E%3Ccircle r='20' fill='%231d4f8a'/%3E%3Ccircle r='17' fill='%23e9efe8'/%3E%3Ccircle r='14' fill='%231d4f8a'/%3E%3Ccircle r='11' fill='%23e9efe8'/%3E%3Ccircle r='8' fill='%231d4f8a'/%3E%3Ccircle r='5' fill='%23e9efe8'/%3E%3C/g%3E%3Cg transform='translate(0 40)'%3E%3Ccircle r='20' fill='%231d4f8a'/%3E%3Ccircle r='17' fill='%23e9efe8'/%3E%3Ccircle r='14' fill='%231d4f8a'/%3E%3Ccircle r='11' fill='%23e9efe8'/%3E%3Ccircle r='8' fill='%231d4f8a'/%3E%3Ccircle r='5' fill='%23e9efe8'/%3E%3C/g%3E%3Cg transform='translate(40 40)'%3E%3Ccircle r='20' fill='%231d4f8a'/%3E%3Ccircle r='17' fill='%23e9efe8'/%3E%3Ccircle r='14' fill='%231d4f8a'/%3E%3Ccircle r='11' fill='%23e9efe8'/%3E%3Ccircle r='8' fill='%231d4f8a'/%3E%3Ccircle r='5' fill='%23e9efe8'/%3E%3C/g%3E%3C/svg%3E") 0 0/20px 10px,#1d4f8a!important;border-color:#0a2440!important;box-shadow:inset 0 0 0 2px #1d4f8a,inset 0 0 0 3.5px #e9efe8,0 3px 8px rgb(0 0 0/.35)!important}
#game.cb-cb_sakura .back,.cbpv.cb-cb_sakura{background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Cpath transform='rotate(0 50 50)' d='M50 50 C36 36 36 16 46 10 L50 16 L54 10 C64 16 64 36 50 50Z' fill='%23ffb7cf'/%3E%3Cpath transform='rotate(72 50 50)' d='M50 50 C36 36 36 16 46 10 L50 16 L54 10 C64 16 64 36 50 50Z' fill='%23ffb7cf'/%3E%3Cpath transform='rotate(144 50 50)' d='M50 50 C36 36 36 16 46 10 L50 16 L54 10 C64 16 64 36 50 50Z' fill='%23ffb7cf'/%3E%3Cpath transform='rotate(216 50 50)' d='M50 50 C36 36 36 16 46 10 L50 16 L54 10 C64 16 64 36 50 50Z' fill='%23ffb7cf'/%3E%3Cpath transform='rotate(288 50 50)' d='M50 50 C36 36 36 16 46 10 L50 16 L54 10 C64 16 64 36 50 50Z' fill='%23ffb7cf'/%3E%3Ccircle cx='50' cy='50' r='7' fill='%23ffe08a'/%3E%3C/svg%3E") center/56% no-repeat,url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Cellipse cx='12' cy='18' rx='3.2' ry='1.8' transform='rotate(30 12 18)' fill='%23ffb7cf' opacity='0.7'/%3E%3Cellipse cx='70' cy='10' rx='3.2' ry='1.8' transform='rotate(-20 70 10)' fill='%23ffb7cf' opacity='0.5'/%3E%3Cellipse cx='40' cy='52' rx='3.2' ry='1.8' transform='rotate(60 40 52)' fill='%23ffb7cf' opacity='0.6'/%3E%3Cellipse cx='86' cy='64' rx='3.2' ry='1.8' transform='rotate(10 86 64)' fill='%23ffb7cf' opacity='0.55'/%3E%3Cellipse cx='18' cy='82' rx='3.2' ry='1.8' transform='rotate(-40 18 82)' fill='%23ffb7cf' opacity='0.5'/%3E%3Cellipse cx='60' cy='90' rx='3.2' ry='1.8' transform='rotate(80 60 90)' fill='%23ffb7cf' opacity='0.6'/%3E%3C/svg%3E") 0 0/46px 46px,radial-gradient(circle at 50% 50%,#5a2040,#2a0c1e 80%)!important;border-color:#1a0612!important;box-shadow:inset 0 0 0 2px #3a1428,inset 0 0 0 3.5px #f28ab4,0 3px 8px rgb(0 0 0/.35)!important}
#game.cb-cb_stars .back,.cbpv.cb-cb_stars{background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='50' r='44' fill='none' stroke='%23f6dc8a' stroke-width='2.5'/%3E%3Cpath d='M62 20 A32 32 0 1 0 62 80 A26 26 0 1 1 62 20Z' fill='%23f6dc8a'/%3E%3Ccircle cx='70' cy='36' r='3' fill='%23f6dc8a'/%3E%3Ccircle cx='76' cy='58' r='2' fill='%23f6dc8a'/%3E%3C/svg%3E") center/52% no-repeat,url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='8' cy='12' r='1.2' fill='%23fff' opacity='0.9'/%3E%3Ccircle cx='30' cy='40' r='0.8' fill='%23fff' opacity='0.6'/%3E%3Ccircle cx='55' cy='8' r='1' fill='%23fff' opacity='0.8'/%3E%3Ccircle cx='78' cy='30' r='1.4' fill='%23fff' opacity='0.9'/%3E%3Ccircle cx='90' cy='70' r='0.8' fill='%23fff' opacity='0.6'/%3E%3Ccircle cx='20' cy='75' r='1' fill='%23fff' opacity='0.7'/%3E%3Ccircle cx='60' cy='60' r='0.7' fill='%23fff' opacity='0.5'/%3E%3Ccircle cx='45' cy='90' r='1.2' fill='%23fff' opacity='0.8'/%3E%3Ccircle cx='70' cy='95' r='0.6' fill='%23fff' opacity='0.5'/%3E%3C/svg%3E") 0 0/40px 40px,radial-gradient(circle at 50% 40%,#1e2a6a,#0a0f2e 80%)!important;border-color:#05071a!important;box-shadow:inset 0 0 0 2px #141c4a,inset 0 0 0 3.5px #8a9cff,0 3px 8px rgb(0 0 0/.35)!important}
#game.cb-cb_climb .back,.cbpv.cb-cb_climb{background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='50' r='44' fill='none' stroke='%23fff' stroke-width='3'/%3E%3Cpath d='M28 60 C22 40 40 22 56 26 C74 30 80 48 72 62 C64 76 34 78 28 60Z' fill='%23fff'/%3E%3Ccircle cx='52' cy='50' r='6' fill='%2300000055'/%3E%3C/svg%3E") center/50% no-repeat,url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 60 60'%3E%3Crect width='60' height='60' fill='%238f949b'/%3E%3Cpath d='M6 14 c-5 -6 3 -12 8 -9 c6 3 6 10 0 12 c-4 2 -6 0 -8 -3z' fill='%23e8453c'/%3E%3Ccircle cx='10' cy='11' r='1' fill='%230006'/%3E%3Cpath d='M34 8 c-5 -6 3 -12 8 -9 c6 3 6 10 0 12 c-4 2 -6 0 -8 -3z' fill='%232f7fe0'/%3E%3Ccircle cx='38' cy='5' r='1' fill='%230006'/%3E%3Cpath d='M48 32 c-5 -6 3 -12 8 -9 c6 3 6 10 0 12 c-4 2 -6 0 -8 -3z' fill='%23f2c230'/%3E%3Ccircle cx='52' cy='29' r='1' fill='%230006'/%3E%3Cpath d='M16 40 c-5 -6 3 -12 8 -9 c6 3 6 10 0 12 c-4 2 -6 0 -8 -3z' fill='%233cb371'/%3E%3Ccircle cx='20' cy='37' r='1' fill='%230006'/%3E%3Cpath d='M38 52 c-5 -6 3 -12 8 -9 c6 3 6 10 0 12 c-4 2 -6 0 -8 -3z' fill='%23b05ad8'/%3E%3Ccircle cx='42' cy='49' r='1' fill='%230006'/%3E%3Cpath d='M4 58 c-5 -6 3 -12 8 -9 c6 3 6 10 0 12 c-4 2 -6 0 -8 -3z' fill='%23ff8a3d'/%3E%3Ccircle cx='8' cy='55' r='1' fill='%230006'/%3E%3Ccircle cx='5' cy='5' r='.9' fill='%23555'/%3E%3Ccircle cx='5' cy='15' r='.9' fill='%23555'/%3E%3Ccircle cx='5' cy='25' r='.9' fill='%23555'/%3E%3Ccircle cx='5' cy='35' r='.9' fill='%23555'/%3E%3Ccircle cx='5' cy='45' r='.9' fill='%23555'/%3E%3Ccircle cx='5' cy='55' r='.9' fill='%23555'/%3E%3Ccircle cx='15' cy='5' r='.9' fill='%23555'/%3E%3Ccircle cx='15' cy='15' r='.9' fill='%23555'/%3E%3Ccircle cx='15' cy='25' r='.9' fill='%23555'/%3E%3Ccircle cx='15' cy='35' r='.9' fill='%23555'/%3E%3Ccircle cx='15' cy='45' r='.9' fill='%23555'/%3E%3Ccircle cx='15' cy='55' r='.9' fill='%23555'/%3E%3Ccircle cx='25' cy='5' r='.9' fill='%23555'/%3E%3Ccircle cx='25' cy='15' r='.9' fill='%23555'/%3E%3Ccircle cx='25' cy='25' r='.9' fill='%23555'/%3E%3Ccircle cx='25' cy='35' r='.9' fill='%23555'/%3E%3Ccircle cx='25' cy='45' r='.9' fill='%23555'/%3E%3Ccircle cx='25' cy='55' r='.9' fill='%23555'/%3E%3Ccircle cx='35' cy='5' r='.9' fill='%23555'/%3E%3Ccircle cx='35' cy='15' r='.9' fill='%23555'/%3E%3Ccircle cx='35' cy='25' r='.9' fill='%23555'/%3E%3Ccircle cx='35' cy='35' r='.9' fill='%23555'/%3E%3Ccircle cx='35' cy='45' r='.9' fill='%23555'/%3E%3Ccircle cx='35' cy='55' r='.9' fill='%23555'/%3E%3Ccircle cx='45' cy='5' r='.9' fill='%23555'/%3E%3Ccircle cx='45' cy='15' r='.9' fill='%23555'/%3E%3Ccircle cx='45' cy='25' r='.9' fill='%23555'/%3E%3Ccircle cx='45' cy='35' r='.9' fill='%23555'/%3E%3Ccircle cx='45' cy='45' r='.9' fill='%23555'/%3E%3Ccircle cx='45' cy='55' r='.9' fill='%23555'/%3E%3Ccircle cx='55' cy='5' r='.9' fill='%23555'/%3E%3Ccircle cx='55' cy='15' r='.9' fill='%23555'/%3E%3Ccircle cx='55' cy='25' r='.9' fill='%23555'/%3E%3Ccircle cx='55' cy='35' r='.9' fill='%23555'/%3E%3Ccircle cx='55' cy='45' r='.9' fill='%23555'/%3E%3Ccircle cx='55' cy='55' r='.9' fill='%23555'/%3E%3C/svg%3E") 0 0/30px 30px,#8f949b!important;border-color:#2a2e34!important;box-shadow:inset 0 0 0 3px #8f949b,inset 0 0 0 5px #ffcf3f,0 3px 8px rgb(0 0 0/.35)!important}
#game.cb-cb_gold .back,.cbpv.cb-cb_gold{background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='50' r='44' fill='none' stroke='%235a3c0c' stroke-width='3'/%3E%3Ccircle cx='50' cy='50' r='39' fill='none' stroke='%235a3c0c' stroke-width='1.2' opacity='.7'/%3E%3Cpolygon points='50.0,16.0 55.4,37.1 74.0,26.0 62.9,44.6 84.0,50.0 62.9,55.4 74.0,74.0 55.4,62.9 50.0,84.0 44.6,62.9 26.0,74.0 37.1,55.4 16.0,50.0 37.1,44.6 26.0,26.0 44.6,37.1' fill='%235a3c0c'/%3E%3Ccircle cx='50' cy='50' r='7' fill='none' stroke='%235a3c0c' stroke-width='0'/%3E%3C/svg%3E") center/54% no-repeat,linear-gradient(120deg,transparent 30%,rgb(255 255 255/.55) 45%,transparent 60%) 0 0/300% 100%,linear-gradient(135deg,#8a6418,#f6dc8a 30%,#b8862a 50%,#fff1b8 70%,#9a7020)!important;border-color:#5a3c0c!important;box-shadow:inset 0 0 0 3px #f6dc8a,inset 0 0 0 4.5px #5a3c0c,0 3px 8px rgb(0 0 0/.35)!important;animation:cbShine 3s linear infinite!important}
#game.cb-cb_holo .back,.cbpv.cb-cb_holo{background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='50' r='44' fill='none' stroke='%23fff' stroke-width='3'/%3E%3Ccircle cx='50' cy='50' r='39' fill='none' stroke='%23fff' stroke-width='1.2' opacity='.7'/%3E%3Cpolygon points='50.0,16.0 55.4,37.1 74.0,26.0 62.9,44.6 84.0,50.0 62.9,55.4 74.0,74.0 55.4,62.9 50.0,84.0 44.6,62.9 26.0,74.0 37.1,55.4 16.0,50.0 37.1,44.6 26.0,26.0 44.6,37.1' fill='%23fff'/%3E%3Ccircle cx='50' cy='50' r='7' fill='none' stroke='%23fff' stroke-width='0'/%3E%3C/svg%3E") center/54% no-repeat,url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='8' cy='12' r='1.2' fill='%23fff' opacity='0.9'/%3E%3Ccircle cx='30' cy='40' r='0.8' fill='%23fff' opacity='0.6'/%3E%3Ccircle cx='55' cy='8' r='1' fill='%23fff' opacity='0.8'/%3E%3Ccircle cx='78' cy='30' r='1.4' fill='%23fff' opacity='0.9'/%3E%3Ccircle cx='90' cy='70' r='0.8' fill='%23fff' opacity='0.6'/%3E%3Ccircle cx='20' cy='75' r='1' fill='%23fff' opacity='0.7'/%3E%3Ccircle cx='60' cy='60' r='0.7' fill='%23fff' opacity='0.5'/%3E%3Ccircle cx='45' cy='90' r='1.2' fill='%23fff' opacity='0.8'/%3E%3Ccircle cx='70' cy='95' r='0.6' fill='%23fff' opacity='0.5'/%3E%3C/svg%3E") 0 0/34px 34px,linear-gradient(115deg,#ff5f6d,#ffc371,#7cff9e,#5fd4ff,#b57cff,#ff5f6d) 0 0/300% 300%!important;border-color:#2a1a4a!important;box-shadow:inset 0 0 0 3px rgb(255 255 255/.55),inset 0 0 18px rgb(255 255 255/.45),0 3px 8px rgb(0 0 0/.35)!important;animation:cbHolo 5s linear infinite!important}
#game.cb-cb_dskull .back,.cbpv.cb-cb_dskull{background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Cg fill='%23e9e0cf'%3E%3Cpath d='M50 14C28 14 20 30 21 46c1 10 6 14 10 17l2 15c0 4 3 6 6 6h22c3 0 6-2 6-6l2-15c4-3 9-7 10-17C80 30 72 14 50 14z'/%3E%3C/g%3E%3Cg fill='%23170d16'%3E%3Cellipse cx='37' cy='47' rx='9' ry='10'/%3E%3Cellipse cx='63' cy='47' rx='9' ry='10'/%3E%3Cpath d='M50 57l-5 11h10z'/%3E%3Cpath d='M41 73h2v11h-2zM49 73h2v11h-2zM57 73h2v11h-2z'/%3E%3C/g%3E%3Ccircle cx='38' cy='48' r='2.6' fill='%23ff3148'/%3E%3Ccircle cx='62' cy='48' r='2.6' fill='%23ff3148'/%3E%3C/svg%3E") center 48%/58% no-repeat,radial-gradient(circle,#1c0f1a 0 38%,transparent 62%),url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 28'%3E%3Cpath d='M10 1l8 13-8 13-8-13z' fill='none' stroke='%237a1a30' stroke-width='1'/%3E%3Cpath d='M10 9l3 5-3 5-3-5z' fill='%235a1226'/%3E%3C/svg%3E") center/11px 15px,#231420!important;border-color:#0c060b!important;box-shadow:inset 0 0 0 2px #231420,inset 0 0 0 3.5px #a3283f,0 3px 8px rgb(0 0 0/.35)!important}
#game.cb-cb_dcircle .back,.cbpv.cb-cb_dcircle{background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Cg fill='none' stroke='%23d3a0ff' stroke-width='1.6'%3E%3Ccircle cx='50' cy='50' r='47'/%3E%3Ccircle cx='50' cy='50' r='43' stroke-width='.8'/%3E%3Ccircle cx='50' cy='50' r='33'/%3E%3Cpath d='M50.0 17.0L64.3 79.7L24.2 29.4L82.2 57.3L17.8 57.3L75.8 29.4L35.7 79.7z' stroke-width='1.1'/%3E%3Ccircle cx='50' cy='50' r='13' fill='%231a0830'/%3E%3Cg stroke-width='1.3'%3E%3Cpath transform='rotate(0 50 50)' d='M48 8l2 5 2-5'/%3E%3Cpath transform='rotate(30 50 50)' d='M48 8v5h4'/%3E%3Cpath transform='rotate(60 50 50)' d='M48 13l4-5'/%3E%3Cpath transform='rotate(90 50 50)' d='M50 8v5M48 10h4'/%3E%3Cpath transform='rotate(120 50 50)' d='M48 8l2 5 2-5'/%3E%3Cpath transform='rotate(150 50 50)' d='M48 8v5h4'/%3E%3Cpath transform='rotate(180 50 50)' d='M48 13l4-5'/%3E%3Cpath transform='rotate(210 50 50)' d='M50 8v5M48 10h4'/%3E%3Cpath transform='rotate(240 50 50)' d='M48 8l2 5 2-5'/%3E%3Cpath transform='rotate(270 50 50)' d='M48 8v5h4'/%3E%3Cpath transform='rotate(300 50 50)' d='M48 13l4-5'/%3E%3Cpath transform='rotate(330 50 50)' d='M50 8v5M48 10h4'/%3E%3C/g%3E%3C/g%3E%3Cpath d='M39 50q11-10 22 0-11 10-22 0z' fill='%23d3a0ff'/%3E%3Cpath d='M50 44.500q3 5.500 0 11-3-5.500 0-11z' fill='%231a0830'/%3E%3C/svg%3E") center/82% no-repeat,radial-gradient(circle at 50% 50%,rgb(170 80 255/.6),rgb(60 14 110/.4) 42%,transparent 70%),linear-gradient(#150a24,#08040f)!important;border-color:#05020a!important;box-shadow:inset 0 0 0 2px #12081f,inset 0 0 0 3.5px #9a5cff,0 3px 8px rgb(0 0 0/.35)!important;animation:cbDark 3.2s ease-in-out infinite!important}
#game.cb-cb_llily .back,.cbpv.cb-cb_llily{background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Cg fill='none' stroke='%235f8f6a' stroke-width='3'%3E%3Cpath d='M50 60C50 78 48 88 44 98M50 74c8-2 16-8 20-16M49 80c-8 0-17-5-22-12'/%3E%3C/g%3E%3Cg fill='%23fff' stroke='%239db4cc' stroke-width='1.4'%3E%3Cpath d='M50 62C30 56 14 40 12 22 28 22 42 36 50 62z'/%3E%3Cpath d='M50 62C70 56 86 40 88 22 72 22 58 36 50 62z'/%3E%3Cpath d='M50 62C38 44 38 20 50 4 62 20 62 44 50 62z'/%3E%3Cpath d='M50 62C36 58 26 48 27 38 39 40 47 50 50 62zM50 62c14-4 24-14 23-24C61 40 53 50 50 62z'/%3E%3C/g%3E%3Cg stroke='%23e0a030' stroke-width='1.6' fill='%23f0b030'%3E%3Cpath d='M50 58L45 34M50 58l5-24M50 58V30'/%3E%3Ccircle cx='45' cy='33' r='2.4'/%3E%3Ccircle cx='55' cy='33' r='2.4'/%3E%3Ccircle cx='50' cy='29' r='2.4'/%3E%3C/g%3E%3C/svg%3E") center/66% no-repeat,radial-gradient(circle at 50% 42%,rgb(255 255 255/.85),transparent 62%),url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 0l12 12-12 12L0 12z' fill='none' stroke='%23fff' stroke-opacity='.5' stroke-width='1'/%3E%3Ccircle cx='12' cy='12' r='1.500' fill='%23fff' fill-opacity='.7'/%3E%3C/svg%3E") center/16px 16px,linear-gradient(170deg,#a9cdea,#7fa8d0)!important;border-color:#5f86ae!important;box-shadow:inset 0 0 0 2px #dcecf8,inset 0 0 0 3.5px #6f98c0,0 3px 8px rgb(0 0 0/.3)!important}
#game.cb-cb_lsun .back,.cbpv.cb-cb_lsun{background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Cg fill='%23ffd66a'%3E%3Cpath transform='rotate(0 50 50)' d='M45.6 27L50 4 L54.4 27z'/%3E%3Cpath transform='rotate(22.5 50 50)' d='M47 27L50 12 L53 27z'/%3E%3Cpath transform='rotate(45 50 50)' d='M45.6 27L50 4 L54.4 27z'/%3E%3Cpath transform='rotate(67.5 50 50)' d='M47 27L50 12 L53 27z'/%3E%3Cpath transform='rotate(90 50 50)' d='M45.6 27L50 4 L54.4 27z'/%3E%3Cpath transform='rotate(112.5 50 50)' d='M47 27L50 12 L53 27z'/%3E%3Cpath transform='rotate(135 50 50)' d='M45.6 27L50 4 L54.4 27z'/%3E%3Cpath transform='rotate(157.5 50 50)' d='M47 27L50 12 L53 27z'/%3E%3Cpath transform='rotate(180 50 50)' d='M45.6 27L50 4 L54.4 27z'/%3E%3Cpath transform='rotate(202.5 50 50)' d='M47 27L50 12 L53 27z'/%3E%3Cpath transform='rotate(225 50 50)' d='M45.6 27L50 4 L54.4 27z'/%3E%3Cpath transform='rotate(247.5 50 50)' d='M47 27L50 12 L53 27z'/%3E%3Cpath transform='rotate(270 50 50)' d='M45.6 27L50 4 L54.4 27z'/%3E%3Cpath transform='rotate(292.5 50 50)' d='M47 27L50 12 L53 27z'/%3E%3Cpath transform='rotate(315 50 50)' d='M45.6 27L50 4 L54.4 27z'/%3E%3Cpath transform='rotate(337.5 50 50)' d='M47 27L50 12 L53 27z'/%3E%3Ccircle cx='50' cy='50' r='21'/%3E%3C/g%3E%3Ccircle cx='50' cy='50' r='17.5' fill='%23b4560e'/%3E%3Ccircle cx='50' cy='50' r='15.5' fill='%23ffcf58'/%3E%3Cg fill='none' stroke='%23a04a08' stroke-width='1.8' stroke-linecap='round'%3E%3Cpath d='M41 47q3.500-3 7 0M52 47q3.500-3 7 0M50 48v6.500h-2M44 58.500q6 3.500 12 0'/%3E%3C/g%3E%3C/svg%3E") center/84% no-repeat,radial-gradient(circle at 50% 50%,rgb(255 220 130/.7),transparent 58%),repeating-conic-gradient(from 0deg at 50% 50%,#c9661a 0 7.5deg,#d97a24 7.5deg 15deg)!important;border-color:#7a3408!important;box-shadow:inset 0 0 0 2px #7a3408,inset 0 0 0 3.5px #ffd27a,0 3px 8px rgb(0 0 0/.35)!important}
#game.cb-cb_lwing .back,.cbpv.cb-cb_lwing{background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Cg fill='%23fffdf4' stroke='%23c79a3a' stroke-width='1'%3E%3Cpath transform='translate(59 54) scale(1 1) rotate(-62)' d='M0 0C12 -7 30 -6.500 40 0C30 4 12 4 0 0z'/%3E%3Cpath transform='translate(59 54) scale(1 1) rotate(-45)' d='M0 0C10.98 -7 27.45 -6.500 36.6 0C27.45 4 10.98 4 0 0z'/%3E%3Cpath transform='translate(59 54) scale(1 1) rotate(-28)' d='M0 0C9.96 -7 24.9 -6.500 33.2 0C24.9 4 9.96 4 0 0z'/%3E%3Cpath transform='translate(59 54) scale(1 1) rotate(-11)' d='M0 0C8.94 -7 22.35 -6.500 29.8 0C22.35 4 8.94 4 0 0z'/%3E%3Cpath transform='translate(59 54) scale(1 1) rotate(6)' d='M0 0C7.92 -7 19.8 -6.500 26.4 0C19.8 4 7.92 4 0 0z'/%3E%3Cpath transform='translate(59 54) scale(1 1) rotate(23)' d='M0 0C6.9 -7 17.25 -6.500 23 0C17.25 4 6.9 4 0 0z'/%3E%3Cpath transform='translate(59 54) scale(1 1) rotate(40)' d='M0 0C5.88 -7 14.7 -6.500 19.6 0C14.7 4 5.88 4 0 0z'/%3E%3Cpath transform='translate(41 54) scale(-1 1) rotate(-62)' d='M0 0C12 -7 30 -6.500 40 0C30 4 12 4 0 0z'/%3E%3Cpath transform='translate(41 54) scale(-1 1) rotate(-45)' d='M0 0C10.98 -7 27.45 -6.500 36.6 0C27.45 4 10.98 4 0 0z'/%3E%3Cpath transform='translate(41 54) scale(-1 1) rotate(-28)' d='M0 0C9.96 -7 24.9 -6.500 33.2 0C24.9 4 9.96 4 0 0z'/%3E%3Cpath transform='translate(41 54) scale(-1 1) rotate(-11)' d='M0 0C8.94 -7 22.35 -6.500 29.8 0C22.35 4 8.94 4 0 0z'/%3E%3Cpath transform='translate(41 54) scale(-1 1) rotate(6)' d='M0 0C7.92 -7 19.8 -6.500 26.4 0C19.8 4 7.92 4 0 0z'/%3E%3Cpath transform='translate(41 54) scale(-1 1) rotate(23)' d='M0 0C6.9 -7 17.25 -6.500 23 0C17.25 4 6.9 4 0 0z'/%3E%3Cpath transform='translate(41 54) scale(-1 1) rotate(40)' d='M0 0C5.88 -7 14.7 -6.500 19.6 0C14.7 4 5.88 4 0 0z'/%3E%3C/g%3E%3Cellipse cx='50' cy='25' rx='13' ry='4' fill='none' stroke='%23ffc84a' stroke-width='2.6'/%3E%3Cg%3E%3Cpath d='M50 36c5 0 6 3 10 4s6 5 5 9 1 6-1 10-6 5-9 8-7 2-11 0-7-4-9-8 0-6-1-10 1-8 5-9 6-4 11-4z' fill='%23b8202c'/%3E%3Ccircle cx='50' cy='52' r='10.500' fill='%23d8383f' stroke='%238a1018' stroke-width='1.2'/%3E%3Cpath d='M50 44l1.900 5.600 5.900.1-4.700 3.600 1.700 5.700-4.800-3.400-4.800 3.400 1.700-5.700-4.700-3.600 5.900-.1z' fill='%23ffe2a0'/%3E%3C/g%3E%3C/svg%3E") center/92% no-repeat,radial-gradient(circle at 50% 46%,rgb(255 255 255/.95),rgb(255 236 180/.5) 40%,transparent 68%),linear-gradient(165deg,#fbeccb,#e2b65a 55%,#f8e2ac)!important;border-color:#b98a2e!important;box-shadow:inset 0 0 0 2px #fff6dc,inset 0 0 0 3.5px #c4922e,0 3px 8px rgb(0 0 0/.35)!important;animation:cbLight 2.8s ease-in-out infinite}
#game.cb-cb_wkyubi .back,.cbpv.cb-cb_wkyubi{background:url(mats/cb_wkyubi.webp?v=78) center/100% 100% no-repeat,#120e10!important;border-color:#0d0a0c!important;box-shadow:0 3px 8px rgb(0 0 0/.4)!important}
#game.cb-cb_wryu .back,.cbpv.cb-cb_wryu{background:url(mats/cb_wryu.webp?v=78) center/100% 100% no-repeat,#120e10!important;border-color:#0d0a0c!important;box-shadow:0 3px 8px rgb(0 0 0/.4)!important}
#game.cb-cb_whou .back,.cbpv.cb-cb_whou{background:url(mats/cb_whou.webp?v=78) center/100% 100% no-repeat,#120e10!important;border-color:#0d0a0c!important;box-shadow:0 3px 8px rgb(0 0 0/.4)!important}
#game.cb-cb_wkoi .back,.cbpv.cb-cb_wkoi{background:url(mats/cb_wkoi.webp?v=78) center/100% 100% no-repeat,#120e10!important;border-color:#0d0a0c!important;box-shadow:0 3px 8px rgb(0 0 0/.4)!important}
#game.cb-cb_wtsuru .back,.cbpv.cb-cb_wtsuru{background:url(mats/cb_wtsuru.webp?v=78) center/100% 100% no-repeat,#120e10!important;border-color:#0d0a0c!important;box-shadow:0 3px 8px rgb(0 0 0/.4)!important}
#game.cb-cb_wichi .back,.cbpv.cb-cb_wichi{background:url(mats/cb_wichi.webp?v=78) center/100% 100% no-repeat,#120e10!important;border-color:#0d0a0c!important;box-shadow:0 3px 8px rgb(0 0 0/.4)!important}
@keyframes cbLight{50%{box-shadow:inset 0 0 0 2px #fffbe8,inset 0 0 0 3.5px #e8b040,inset 0 0 16px rgb(255 220 120/.95),0 0 12px rgb(255 210 110/.8)}}@media(prefers-reduced-motion:reduce){#game.cb-cb_lwing .back,.cbpv.cb-cb_lwing{animation:none!important}}
@keyframes cbDark{50%{box-shadow:inset 0 0 0 2px #12081f,inset 0 0 0 3.5px #e0b8ff,inset 0 0 16px rgb(180 90 255/.85),0 0 10px rgb(160 80 255/.7)}}
#game[class*="cb-"] .back svg,#game[class*="cb-"] .back .cn{display:none!important}#game[class*="cb-"] .back::after{content:none!important}
@keyframes cbShine{0%{background-position:center,150% 0,0 0}100%{background-position:center,-150% 0,0 0}}@keyframes cbHolo{0%{background-position:center,0 0,0% 50%}100%{background-position:center,0 0,300% 50%}}
.cbpv{display:block;width:42px;height:60px;border-radius:7px;border:3px solid #120e2b;background:repeating-linear-gradient(45deg,#2b2272 0 6px,#221a5c 6px 12px)}`;
  const MAT_CSS = `#felt.mat-m_wood,.matpv.mat-m_wood{background:radial-gradient(ellipse at 42% 30%,rgb(255 255 255/.14),transparent 55%),radial-gradient(ellipse at 50% 50%,transparent 52%,rgb(0 0 0/.5) 100%),url(mats/m_wood.webp) center/cover no-repeat,#222!important;border-color:#3a2412!important}
#felt.mat-m_casino,.matpv.mat-m_casino{background:radial-gradient(ellipse at 42% 30%,rgb(255 255 255/.14),transparent 55%),radial-gradient(ellipse at 50% 50%,transparent 52%,rgb(0 0 0/.5) 100%),url(mats/m_casino.webp) center/cover no-repeat,#222!important;border-color:#2a0608!important;box-shadow:0 0 0 3px #c9a45c,0 24px 50px rgb(0 0 0/.55),inset 0 10px 40px rgb(0 0 0/.4)!important}
#felt.mat-m_tatami,.matpv.mat-m_tatami{background:radial-gradient(ellipse at 42% 30%,rgb(255 255 255/.14),transparent 55%),radial-gradient(ellipse at 50% 50%,transparent 52%,rgb(0 0 0/.5) 100%),url(mats/m_tatami.webp) center/cover no-repeat,#222!important;border-color:#2a2a14!important;box-shadow:0 0 0 4px #1f2a3a,0 24px 50px rgb(0 0 0/.55)!important}
#felt.mat-m_denim,.matpv.mat-m_denim{background:radial-gradient(ellipse at 42% 30%,rgb(255 255 255/.14),transparent 55%),radial-gradient(ellipse at 50% 50%,transparent 52%,rgb(0 0 0/.5) 100%),url(mats/m_denim.webp) center/cover no-repeat,#222!important;border:7px dashed #c9a45c!important}
#felt.mat-m_marble,.matpv.mat-m_marble{background:radial-gradient(ellipse at 42% 30%,rgb(255 255 255/.14),transparent 55%),radial-gradient(ellipse at 50% 50%,transparent 52%,rgb(0 0 0/.5) 100%),url(mats/m_marble.webp) center/cover no-repeat,#222!important;border-color:#c9a45c!important}
#felt.mat-m_night,.matpv.mat-m_night{background:radial-gradient(ellipse at 42% 30%,rgb(255 255 255/.14),transparent 55%),radial-gradient(ellipse at 50% 50%,transparent 52%,rgb(0 0 0/.5) 100%),url(mats/m_night.webp) center/cover no-repeat,#222!important;border-color:#6a7cff!important;box-shadow:0 0 0 3px rgb(106 124 255/.4),0 24px 50px rgb(0 0 0/.55),inset 0 0 40px rgb(106 124 255/.25)!important}
#felt.mat-m_sakura,.matpv.mat-m_sakura{background:radial-gradient(ellipse at 42% 30%,rgb(255 255 255/.14),transparent 55%),radial-gradient(ellipse at 50% 50%,transparent 52%,rgb(0 0 0/.5) 100%),url(mats/m_sakura.webp) center/cover no-repeat,#222!important;border-color:#f28ab4!important}
#felt.mat-m_climb,.matpv.mat-m_climb{background:radial-gradient(ellipse at 42% 30%,rgb(255 255 255/.14),transparent 55%),radial-gradient(ellipse at 50% 50%,transparent 52%,rgb(0 0 0/.5) 100%),url(mats/m_climb.webp) center/cover no-repeat,#222!important;border-color:#2a2e34!important}
#felt.mat-m_gold,.matpv.mat-m_gold{background:radial-gradient(ellipse at 42% 30%,rgb(255 255 255/.14),transparent 55%),radial-gradient(ellipse at 50% 50%,transparent 52%,rgb(0 0 0/.5) 100%),url(mats/m_gold.webp) center/cover no-repeat,#222!important;border-color:#f2c75a!important;box-shadow:0 0 0 3px #fff1b8,0 0 30px rgb(242 199 90/.55),0 24px 50px rgb(0 0 0/.55),inset 0 0 40px rgb(242 199 90/.3)!important}
#felt.mat-m_galaxy,.matpv.mat-m_galaxy{background:radial-gradient(ellipse at 42% 30%,rgb(255 255 255/.14),transparent 55%),radial-gradient(ellipse at 50% 50%,transparent 52%,rgb(0 0 0/.5) 100%),url(mats/m_galaxy.webp) center/170% 170% no-repeat,#222!important;border-color:#a080ff!important;box-shadow:0 0 0 3px rgb(160 128 255/.6),0 0 40px rgb(120 80 255/.5),0 24px 50px rgb(0 0 0/.55)!important;animation:matGal 60s ease-in-out infinite}
#felt.mat-l_cloud,.matpv.mat-l_cloud{background:radial-gradient(ellipse at 42% 26%,rgb(255 246 214/.16),transparent 60%),radial-gradient(ellipse at 50% 50%,transparent 55%,rgb(0 0 0/.38) 100%),url(mats/l_cloud.webp) center/cover no-repeat,#111!important;border-color:#c9a46a!important}
#felt.mat-l_temple,.matpv.mat-l_temple{background:radial-gradient(ellipse at 42% 26%,rgb(255 246 214/.14),transparent 60%),radial-gradient(ellipse at 50% 50%,transparent 55%,rgb(0 0 0/.38) 100%),url(mats/l_temple.webp) center/cover no-repeat,#111!important;border-color:#d9a53a!important}
#felt.mat-l_rose,.matpv.mat-l_rose{background:radial-gradient(ellipse at 42% 26%,rgb(255 246 214/.2),transparent 60%),radial-gradient(ellipse at 50% 50%,transparent 55%,rgb(0 0 0/.38) 100%),url(mats/l_rose.webp) center/cover no-repeat,#111!important;border-color:#c9922e!important;box-shadow:0 0 0 3px rgb(255 205 100/.55),0 0 34px rgb(255 190 90/.45),0 24px 50px rgb(0 0 0/.5)!important}
#felt.mat-d_ruin,.matpv.mat-d_ruin{background:radial-gradient(ellipse at 42% 30%,rgb(255 255 255/.1),transparent 55%),radial-gradient(ellipse at 50% 50%,transparent 52%,rgb(0 0 0/.5) 100%),url(mats/d_ruin.webp) center/cover no-repeat,#111!important;border-color:#24212c!important}
#felt.mat-d_altar,.matpv.mat-d_altar{background:radial-gradient(ellipse at 42% 30%,rgb(255 255 255/.1),transparent 55%),radial-gradient(ellipse at 50% 50%,transparent 52%,rgb(0 0 0/.5) 100%),url(mats/d_altar.webp) center/cover no-repeat,#111!important;border-color:#7a1a34!important;box-shadow:0 0 0 3px rgb(220 50 80/.5),0 0 30px rgb(200 20 60/.45),0 24px 50px rgb(0 0 0/.55)!important}
#felt.mat-w_ichimatsu,.matpv.mat-w_ichimatsu{background:radial-gradient(ellipse at 42% 26%,rgb(255 250 235/.08),transparent 60%),radial-gradient(ellipse at 50% 50%,transparent 60%,rgb(0 0 0/.36) 100%),url(mats/w_ichimatsu_t.webp) center/cover no-repeat,#111!important;border-color:#1a100a!important;box-shadow:0 0 0 3px #d9a744,0 24px 50px rgb(0 0 0/.55)!important}
#felt.mat-w_ichimatsu::after{border-color:rgb(255 220 140/.4)}
#felt.mat-w_seigaiha,.matpv.mat-w_seigaiha{background:radial-gradient(ellipse at 42% 26%,rgb(255 250 235/.08),transparent 60%),radial-gradient(ellipse at 50% 50%,transparent 60%,rgb(0 0 0/.36) 100%),url(mats/w_seigaiha_t.webp) center/cover no-repeat,#111!important;border-color:#06181e!important;box-shadow:0 0 0 3px #d9a744,0 24px 50px rgb(0 0 0/.55)!important}
#felt.mat-w_seigaiha::after{border-color:rgb(200 240 235/.35)}
#felt.mat-w_asanoha,.matpv.mat-w_asanoha{background:radial-gradient(ellipse at 42% 26%,rgb(255 250 235/.08),transparent 60%),radial-gradient(ellipse at 50% 50%,transparent 60%,rgb(0 0 0/.36) 100%),url(mats/w_asanoha_t.webp) center/cover no-repeat,#111!important;border-color:#30060d!important;box-shadow:0 0 0 3px #e0ae50,0 24px 50px rgb(0 0 0/.55)!important}
#felt.mat-w_asanoha::after{border-color:rgb(255 215 150/.4)}
#felt.mat-w_shippo,.matpv.mat-w_shippo{background:radial-gradient(ellipse at 42% 26%,rgb(255 250 235/.08),transparent 60%),radial-gradient(ellipse at 50% 50%,transparent 60%,rgb(0 0 0/.36) 100%),url(mats/w_shippo_t.webp) center/cover no-repeat,#111!important;border-color:#0c0a24!important;box-shadow:0 0 0 3px #d9a744,0 24px 50px rgb(0 0 0/.55)!important}
#felt.mat-w_shippo::after{border-color:rgb(220 215 255/.35)}
#felt.mat-w_karesansui,.matpv.mat-w_karesansui{background:radial-gradient(ellipse at 42% 26%,rgb(255 250 235/.08),transparent 60%),radial-gradient(ellipse at 50% 50%,transparent 60%,rgb(0 0 0/.36) 100%),url(mats/w_karesansui_t.webp) center/cover no-repeat,#111!important;border-color:#120d0a!important;box-shadow:0 0 0 3px #b98c3a,0 24px 50px rgb(0 0 0/.55)!important}
#felt.mat-w_karesansui::after{border-color:rgb(255 225 160/.28)}
#felt.mat-w_fuji,.matpv.mat-w_fuji{background:radial-gradient(ellipse at 42% 26%,rgb(255 250 235/.08),transparent 60%),radial-gradient(ellipse at 50% 50%,transparent 60%,rgb(0 0 0/.36) 100%),url(mats/w_fuji_t.webp) center/cover no-repeat,#111!important;border-color:#150a26!important;box-shadow:0 0 0 3px #c9a0f0,0 24px 50px rgb(0 0 0/.55)!important}
#felt.mat-w_fuji::after{border-color:rgb(225 200 255/.4)}
#felt.mat-w_kintsugi,.matpv.mat-w_kintsugi{background:radial-gradient(ellipse at 42% 26%,rgb(255 250 235/.08),transparent 60%),radial-gradient(ellipse at 50% 50%,transparent 60%,rgb(0 0 0/.36) 100%),url(mats/w_kintsugi_t.webp) center/cover no-repeat,#111!important;border-color:#061a1a!important;box-shadow:0 0 0 3px #e6b84e,0 24px 50px rgb(0 0 0/.55)!important}
#felt.mat-w_kintsugi::after{border-color:rgb(255 220 130/.35)}
#felt.mat-w_momiji,.matpv.mat-w_momiji{background:radial-gradient(ellipse at 42% 26%,rgb(255 250 235/.08),transparent 60%),radial-gradient(ellipse at 50% 50%,transparent 60%,rgb(0 0 0/.36) 100%),url(mats/w_momiji_t.webp) center/cover no-repeat,#111!important;border-color:#0a0c10!important;box-shadow:0 0 0 3px #e8703a,0 24px 50px rgb(0 0 0/.55)!important}
#felt.mat-w_momiji::after{border-color:rgb(255 200 140/.35)}
#felt.mat-w_sansui,.matpv.mat-w_sansui{background:radial-gradient(ellipse at 42% 26%,rgb(255 250 235/.08),transparent 60%),radial-gradient(ellipse at 50% 50%,transparent 60%,rgb(0 0 0/.36) 100%),url(mats/w_sansui_t.webp) center/cover no-repeat,#111!important;border-color:#080c14!important;box-shadow:0 0 0 3px #d9b45a,0 24px 50px rgb(0 0 0/.55)!important}
#felt.mat-w_sansui::after{border-color:rgb(255 225 160/.3)}
#felt.mat-w_koi,.matpv.mat-w_koi{background:radial-gradient(ellipse at 42% 26%,rgb(255 250 235/.08),transparent 60%),radial-gradient(ellipse at 50% 50%,transparent 60%,rgb(0 0 0/.36) 100%),url(mats/w_koi_t.webp) center/cover no-repeat,#111!important;border-color:#e8563a!important;box-shadow:0 0 0 3px #e8563a,0 24px 50px rgb(0 0 0/.55)!important}
#felt.mat-w_koi::after{border-color:rgb(255 220 170/.35)}
#felt.mat-w_tsuru,.matpv.mat-w_tsuru{background:radial-gradient(ellipse at 42% 26%,rgb(255 250 235/.08),transparent 60%),radial-gradient(ellipse at 50% 50%,transparent 60%,rgb(0 0 0/.36) 100%),url(mats/w_tsuru_t.webp) center/cover no-repeat,#111!important;border-color:#f0c050!important;box-shadow:0 0 0 3px #f0c050,0 24px 50px rgb(0 0 0/.55)!important}
#felt.mat-w_tsuru::after{border-color:rgb(255 224 150/.35)}
#felt.mat-w_sakura,.matpv.mat-w_sakura{background:radial-gradient(ellipse at 42% 26%,rgb(255 250 235/.08),transparent 60%),radial-gradient(ellipse at 50% 50%,transparent 60%,rgb(0 0 0/.36) 100%),url(mats/w_sakura_t.webp) center/cover no-repeat,#111!important;border-color:#ffc8b0!important;box-shadow:0 0 0 3px #ffc8b0,0 24px 50px rgb(0 0 0/.55)!important}
#felt.mat-w_sakura::after{border-color:rgb(255 220 190/.4)}
#felt.mat-w_hanabi,.matpv.mat-w_hanabi{background:radial-gradient(ellipse at 42% 26%,rgb(255 250 235/.08),transparent 60%),radial-gradient(ellipse at 50% 50%,transparent 60%,rgb(0 0 0/.36) 100%),url(mats/w_hanabi_t.webp) center/cover no-repeat,#111!important;border-color:#b8a0ff!important;box-shadow:0 0 0 3px #b8a0ff,0 24px 50px rgb(0 0 0/.55)!important}
#felt.mat-w_hanabi::after{border-color:rgb(230 215 255/.32)}
#felt.mat-w_unryu,.matpv.mat-w_unryu{background:linear-gradient(112deg,transparent 44%,rgb(255 244 200/.30) 50%,transparent 56%) 130% 0/320% 100% no-repeat,radial-gradient(ellipse at 42% 26%,rgb(255 250 235/.08),transparent 60%),radial-gradient(ellipse at 50% 50%,transparent 60%,rgb(0 0 0/.36) 100%),url(mats/w_unryu_t.webp?v=78) center/cover no-repeat,#111!important;border-color:#ffce54!important;box-shadow:0 0 0 3px #ffce54,0 0 38px #ffce5488,0 24px 50px rgb(0 0 0/.55)!important;animation:matGlint 9s ease-in-out infinite}
#felt.mat-w_unryu::after{border-color:rgb(255 220 130/.4)}
#felt.mat-w_houou,.matpv.mat-w_houou{background:linear-gradient(112deg,transparent 44%,rgb(255 244 200/.30) 50%,transparent 56%) 130% 0/320% 100% no-repeat,radial-gradient(ellipse at 42% 26%,rgb(255 250 235/.08),transparent 60%),radial-gradient(ellipse at 50% 50%,transparent 60%,rgb(0 0 0/.36) 100%),url(mats/w_houou_t.webp?v=78) center/cover no-repeat,#111!important;border-color:#ffce54!important;box-shadow:0 0 0 3px #ffce54,0 0 38px #ffce5488,0 24px 50px rgb(0 0 0/.55)!important;animation:matGlint 9s ease-in-out infinite}
#felt.mat-w_houou::after{border-color:rgb(255 226 150/.45)}
#felt.mat-w_kyubi,.matpv.mat-w_kyubi{background:linear-gradient(112deg,transparent 44%,rgb(255 244 200/.30) 50%,transparent 56%) 130% 0/320% 100% no-repeat,radial-gradient(ellipse at 42% 26%,rgb(255 250 235/.08),transparent 60%),radial-gradient(ellipse at 50% 50%,transparent 60%,rgb(0 0 0/.36) 100%),url(mats/w_kyubi_t.webp?v=78) center/cover no-repeat,#111!important;border-color:#ffce54!important;box-shadow:0 0 0 3px #ffce54,0 0 38px #ffce5488,0 24px 50px rgb(0 0 0/.55)!important;animation:matGlint 9s ease-in-out infinite}
#felt.mat-w_kyubi::after{border-color:rgb(255 226 150/.45)}
.matpv[class*=mat-w_]{box-shadow:inset 0 0 0 1px rgb(255 255 255/.15)!important}
@keyframes matGlint{0%,62%{background-position:130% 0,center,center,center}92%,100%{background-position:-30% 0,center,center,center}}
@media(prefers-reduced-motion:reduce){[class*=mat-w_],[class*=gm-w_]{animation:none!important}}
@keyframes matGal{0%{background-position:center,center,0% 50%}50%{background-position:center,center,100% 50%}100%{background-position:center,center,0% 50%}}
#felt.mat-m_casino::after{border:3px double rgb(216 176 74/.75)}#felt.mat-m_gold::after{border:2px solid rgb(255 241 184/.4)}
.matpv{display:block;width:44px;height:60px;border-radius:7px;border:4px solid #120e2b;box-shadow:inset 0 0 0 1px rgb(255 255 255/.15);background:radial-gradient(ellipse at 50% 42%,#4a37a8,#221a5e)}`;
  // 画面全体を覆う枠付きプレイマット：[枠の色, 枠のふちの色, ステッチの色]
  const MAT_FRAME = { m_wood: ['#4a2c14', '#8a5a2c', 'rgb(255 230 190/.22)'], m_casino: ['#3a0a0e', '#c9a45c', 'rgb(216 176 74/.45)'], m_tatami: ['#1f2a3a', '#3d5270', 'rgb(255 255 255/.18)'],
    m_denim: ['#1c2a44', '#c9a45c', 'rgb(232 196 120/.6)'], m_marble: ['#2a2622', '#c9a45c', 'rgb(201 164 92/.35)'], m_night: ['#141a3c', '#6a7cff', 'rgb(160 172 255/.35)'],
    m_sakura: ['#4a2030', '#f28ab4', 'rgb(255 200 220/.4)'], m_climb: ['#2a2e34', '#ffcf3f', 'rgb(255 255 255/.2)'], m_gold: ['#5a3c0c', '#fff1b8', 'rgb(255 241 184/.45)'], m_galaxy: ['#1a1036', '#a080ff', 'rgb(190 170 255/.4)'],
    d_ruin: ['#1d1a24', '#5d576c', 'rgb(190 185 210/.2)'], d_altar: ['#1c0a14', '#c22a4a', 'rgb(255 110 140/.35)'],
    l_cloud: ['#3a4a78', '#ffd9a0', 'rgb(255 230 190/.4)'], l_temple: ['#5a4a30', '#f0c050', 'rgb(255 236 190/.45)'], l_rose: ['#141a3c', '#f0b840', 'rgb(255 220 140/.4)'],
    w_ichimatsu: ['#1a100a', '#d9a744', 'rgb(255 220 140/.4)'], w_seigaiha: ['#06181e', '#d9a744', 'rgb(200 240 235/.35)'], w_asanoha: ['#30060d', '#e0ae50', 'rgb(255 215 150/.4)'], w_shippo: ['#0c0a24', '#d9a744', 'rgb(220 215 255/.35)'], w_karesansui: ['#120d0a', '#b98c3a', 'rgb(255 225 160/.28)'], w_fuji: ['#150a26', '#c9a0f0', 'rgb(225 200 255/.4)'], w_kintsugi: ['#061a1a', '#e6b84e', 'rgb(255 220 130/.35)'], w_momiji: ['#0a0c10', '#e8703a', 'rgb(255 200 140/.35)'], w_sansui: ['#080c14', '#d9b45a', 'rgb(255 225 160/.3)'], w_koi: ['#04181b', '#e8563a', 'rgb(255 220 170/.35)'], w_tsuru: ['#0e0907', '#f0c050', 'rgb(255 224 150/.35)'], w_sakura: ['#0a0706', '#ffc8b0', 'rgb(255 220 190/.4)'], w_hanabi: ['#0a0a20', '#b8a0ff', 'rgb(230 215 255/.32)'], w_unryu: ['#08080c', '#ffce54', 'rgb(255 220 130/.4)'], w_houou: ['#0d0b09', '#ffce54', 'rgb(255 226 150/.45)'], w_kyubi: ['#08080a', '#ffce54', 'rgb(255 226 150/.4)'] };
  const MAT_FULL_CSS = Object.keys(MAT_FRAME).map(id => { const [f, r, st] = MAT_FRAME[id];
    const LG = ['w_unryu', 'w_houou', 'w_kyubi'].includes(id);
    return `#game.matfull.gm-${id}{background:${LG ? 'linear-gradient(112deg,transparent 44%,rgb(255 244 200/.26) 50%,transparent 56%) 130% 0/320% 100% no-repeat,' : ''}radial-gradient(ellipse 90% 70% at 45% 35%,rgb(255 255 255/.12),transparent 60%),radial-gradient(ellipse 120% 100% at 50% 50%,transparent 55%,rgb(0 0 0/.55) 100%),url(mats/${id}.webp${LG ? '?v=78' : ''}) center/${id === 'm_galaxy' ? '170% 170%' : 'cover'} no-repeat,#16121c!important${id === 'm_galaxy' ? ';animation:matGal 60s ease-in-out infinite' : LG ? ';animation:matGlint 9s ease-in-out infinite' : ''}}
#game.matfull.gm-${id}::before{border-color:${f};box-shadow:inset 0 0 0 2px ${r},inset 0 6px 24px rgb(0 0 0/.55),0 0 0 2px ${r},0 0 0 60px #0a0810${id === 'm_gold' || id === 'm_galaxy' || id === 'm_night' || LG ? `,inset 0 0 30px ${r}55` : ''}}
#game.matfull.gm-${id}::after{border-color:${st}}` }).join('\n') + `
#game.matfull::before{content:"";position:absolute;inset:4px;border-radius:22px;border:10px solid;pointer-events:none;z-index:-1}
#game.matfull::after{content:"";position:absolute;inset:20px;border-radius:12px;border:2px dashed;pointer-events:none;z-index:-1}
#game.matfull #felt{display:none!important}
#game.matfull{isolation:isolate}
#game.matfull[class*=gm-w_] :is(#turn,#log,#dirTag,#dcount,figcaption,.plate,.seat b,.seat small,.top b,#roomTag){text-shadow:0 0 3px #000,0 0 5px #000,0 1px 2px #000}
#game.matfull[class*=gm-w_] :is(figcaption,#log,.plate span,#roomTag,#dirTag){color:#fff6e4}
#game.matfull[class*=gm-w_] .seat small em{text-shadow:none}
#game.matfull[class*=gm-w_] .plate{background:rgb(10 7 16/.62);border-radius:12px;padding:4px 10px}#game.matfull[class*=gm-w_] #log:not(:empty){background:rgb(10 7 16/.55);border-radius:12px;padding:4px 10px}#game.matfull[class*=gm-w_] #turn:not(:empty){background:rgb(10 7 16/.62);border-radius:99px;padding:4px 16px}#game.matfull.gm-w_unryu figcaption,#game.matfull.gm-w_houou figcaption,#game.matfull.gm-w_kyubi figcaption{background:rgb(14 11 8/.66);border-radius:10px;padding:2px 8px;width:max-content;margin-inline:auto}#game.matfull.gm-w_unryu :is(.seat b,#roomTag),#game.matfull.gm-w_houou :is(.seat b,#roomTag),#game.matfull.gm-w_kyubi :is(.seat b,#roomTag){background:rgb(14 11 8/.66);border-radius:6px;padding:1px 0;box-shadow:0 0 0 2px rgb(14 11 8/.66)}#game.matfull.gm-w_unryu .top,#game.matfull.gm-w_houou .top,#game.matfull.gm-w_kyubi .top{background:linear-gradient(rgb(10 8 6/.82),rgb(10 8 6/.5) 70%,transparent)}`;
  const NP_CSS = `.np{display:inline-block;max-width:100%;padding:1px 9px;border-radius:5px;line-height:1.35;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:middle;font-weight:800;position:relative}
.np-gold{background:linear-gradient(180deg,#fff6cf 0%,#f0c85a 38%,#b07e22 52%,#f4d683 100%);color:#3a2208;border:1px solid #6b4a10;text-shadow:0 1px 0 rgb(255 246 214/.8);box-shadow:0 0 8px rgb(242 199 90/.55),inset 0 1px 0 #fff8dc}
.np-sakura{background:radial-gradient(circle at 12% 30%,#fff 0 1.6px,transparent 2.4px),radial-gradient(circle at 78% 70%,#fff 0 1.4px,transparent 2.2px),radial-gradient(circle at 52% 20%,#ffe4ef 0 1.8px,transparent 2.6px),linear-gradient(100deg,#ffd9e8,#ff9cc3 60%,#f77fb0);color:#5a1230;border:1px solid #e05a90;text-shadow:0 1px 0 rgb(255 255 255/.7)}
.np-night{background:radial-gradient(circle at 15% 35%,#fff 0 1px,transparent 1.6px),radial-gradient(circle at 40% 75%,#cfe0ff 0 .9px,transparent 1.5px),radial-gradient(circle at 70% 25%,#fff 0 1.2px,transparent 1.8px),radial-gradient(circle at 90% 65%,#fff8c8 0 1px,transparent 1.6px),linear-gradient(180deg,#0b1440,#2b1c62);color:#eef0ff;border:1px solid #6a7cff;box-shadow:0 0 8px rgb(106 124 255/.5);text-shadow:0 0 6px #9fb0ff}
.np-fire{background:linear-gradient(0deg,#c41a00,#ff6a00 45%,#ffc23a);color:#fff;border:1px solid #7a1000;text-shadow:0 1px 2px #5a0a00,0 0 6px #ff6a00;box-shadow:0 0 10px rgb(255 106 0/.6);animation:npFire 1.6s ease-in-out infinite}
@keyframes npFire{50%{box-shadow:0 0 16px rgb(255 140 0/.85)}}
.np-ice{background:linear-gradient(120deg,#f4fdff 0%,#a9e7ff 45%,#ffffff 52%,#bdeeff 100%);background-size:220% 100%;color:#0b3a5a;border:1px solid #fff;box-shadow:0 0 0 1px #7fd0f0,0 0 8px rgb(160 230 255/.6);animation:npIce 3s linear infinite}
@keyframes npIce{from{background-position:100% 0}to{background-position:-120% 0}}
.np-jingle{background:radial-gradient(circle at 10% 50%,#ffe27a 0 3px,#b8861e 3.5px,transparent 4.5px),radial-gradient(circle at 90% 50%,#ffe27a 0 3px,#b8861e 3.5px,transparent 4.5px),linear-gradient(180deg,#c9232f,#8a1018);color:#fff6d8;border:1px solid #f2c75a;padding:1px 14px;box-shadow:0 0 8px rgb(242 199 90/.5);text-shadow:0 1px 2px #4a0008}
.np-candy{background:repeating-linear-gradient(135deg,#fff 0 6px,#e3202c 6px 12px);color:#5a0a10;border:1px solid #e3202c;text-shadow:0 0 3px #fff,0 0 3px #fff,0 0 3px #fff}
.np-snowy{background:radial-gradient(circle at 12% 30%,#fff 0 1.4px,transparent 2px),radial-gradient(circle at 35% 70%,#fff 0 1.2px,transparent 1.8px),radial-gradient(circle at 62% 25%,#fff 0 1.6px,transparent 2.2px),radial-gradient(circle at 85% 65%,#fff 0 1.3px,transparent 1.9px),linear-gradient(180deg,#1a2a5a,#3a5a9a);color:#fff;border:1px solid #c8dcff;text-shadow:0 0 6px #9fc0ff}
.np-wreath{background:radial-gradient(circle at 8% 40%,#e3202c 0 2.4px,transparent 3px),radial-gradient(circle at 92% 60%,#e3202c 0 2.4px,transparent 3px),linear-gradient(180deg,#2f7a46,#1a5030);color:#fff8e0;border:2px solid #c9a45c;border-radius:99px;padding:1px 14px}
.np-l_ray{background:repeating-linear-gradient(112deg,rgb(255 255 255/.55) 0 5px,transparent 5px 15px,rgb(255 255 255/.28) 15px 18px,transparent 18px 30px),linear-gradient(180deg,#fff3c4,#f0c45a);color:#5a3a06;border:1px solid #d9a53a;padding:1px 12px;text-shadow:0 1px 0 rgb(255 255 255/.7)}
.np-l_stained{background:linear-gradient(180deg,rgb(255 255 255/.3),transparent 45%,rgb(0 0 0/.22)),url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 30' preserveAspectRatio='none'%3E%3Cg stroke='%233a2a10' stroke-width='1.4'%3E%3Cpath d='M0 0h22L12 30H0z' fill='%231c4fd0'/%3E%3Cpath d='M22 0h20L36 16 12 30z' fill='%23c42a34'/%3E%3Cpath d='M12 30l24-14 12 14z' fill='%23e8a020'/%3E%3Cpath d='M42 0h26L58 14 36 16z' fill='%231f8a58'/%3E%3Cpath d='M36 16l22-2 14 16H48z' fill='%232a86d8'/%3E%3Cpath d='M68 0h24l-8 18-26-4z' fill='%237a2ab0'/%3E%3Cpath d='M58 14l26 4 6 12H72z' fill='%23c42a34'/%3E%3Cpath d='M92 0h28v12l-36 6z' fill='%231c4fd0'/%3E%3Cpath d='M84 18l36-6v18H90z' fill='%23e8a020'/%3E%3C/g%3E%3C/svg%3E") center/100% 100% no-repeat;color:#fff;border:1.5px solid #d9a53a;box-shadow:0 0 8px rgb(255 200 90/.5);padding:1px 13px;text-shadow:0 1px 3px #000,0 0 5px #000,0 0 2px #000}
.np-l_dawn{background:radial-gradient(ellipse at 50% 130%,#fffbe2 0 18%,rgb(255 226 130/.9) 34%,transparent 66%),linear-gradient(90deg,#f2607a,#ff9a4a,#ffd86a,#ff9a4a,#f2607a);background-size:100% 100%,240% 100%;color:#4a1206;border:1px solid #fff0b8;box-shadow:0 0 12px rgb(255 190 90/.85),inset 0 1px 0 rgb(255 255 255/.8);text-shadow:0 1px 0 rgb(255 250 220/.85),0 0 6px rgb(255 246 200/.9);padding:1px 14px;animation:npDawn 4.5s linear infinite}
@keyframes npDawn{0%{background-position:center,0 0}50%{box-shadow:0 0 20px rgb(255 205 110/1),inset 0 1px 0 #fff}100%{background-position:center,240% 0}}@media(prefers-reduced-motion:reduce){.np-l_dawn{animation:none}}
.np-d_web{background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 60 40'%3E%3Cg fill='none' stroke='%23cfc8dc' stroke-width='.7'%3E%3Cpath d='M0 0L60.0 1.2'/%3E%3Cpath d='M0 0L56.4 20.6'/%3E%3Cpath d='M0 0L43.9 40.9'/%3E%3Cpath d='M0 0L24.5 54.8'/%3E%3Cpath d='M0 0L1.2 60.0'/%3E%3Cpath d='M9.0 0.2 Q7.6 1.4 8.5 3.1 Q6.6 4.0 6.6 6.1 Q4.5 6.3 3.7 8.2 Q1.7 7.6 0.2 9.0'/%3E%3Cpath d='M17.0 0.3 Q14.4 2.7 16.0 5.8 Q12.5 7.6 12.4 11.6 Q8.5 11.9 6.9 15.5 Q3.2 14.3 0.4 17.0'/%3E%3Cpath d='M26.0 0.5 Q22.0 4.1 24.4 8.9 Q19.1 11.7 19.0 17.7 Q13.0 18.2 10.6 23.7 Q4.9 21.8 0.5 26.0'/%3E%3Cpath d='M36.0 0.7 Q30.4 5.7 33.8 12.3 Q26.4 16.2 26.3 24.5 Q18.0 25.2 14.7 32.9 Q6.8 30.2 0.7 36.0'/%3E%3C/g%3E%3C/svg%3E") left top/auto 130% no-repeat,linear-gradient(180deg,#3b3547,#191521);color:#efe9f8;border:1px solid #7d7590;padding:1px 12px;text-shadow:0 1px 3px #000}
.np-d_crystal{background:linear-gradient(115deg,rgb(255 190 200/.55) 0 7%,transparent 7% 22%,rgb(255 120 140/.32) 22% 31%,transparent 31% 48%,rgb(255 200 210/.4) 48% 52%,transparent 52% 70%,rgb(255 110 130/.3) 70% 84%,transparent 84%),linear-gradient(65deg,transparent 0 30%,rgb(60 0 14/.55) 30% 44%,transparent 44% 66%,rgb(60 0 14/.5) 66% 78%,transparent 78%),linear-gradient(180deg,#d41f3c,#6a0418);color:#fff;border:1px solid #ff8a9c;box-shadow:0 0 9px rgb(255 40 70/.55),inset 0 1px 0 rgb(255 230 235/.8);text-shadow:0 1px 3px #3a0008,0 0 4px #3a0008;padding:1px 12px}
.np-d_void{background:radial-gradient(ellipse at 50% 50%,#000 0 22%,rgb(60 6 110/.9) 46%,transparent 70%),conic-gradient(from 0deg,#12041f,#7a1fe0,#1a0630,#e0206a,#12041f,#5a14b8,#12041f);background-size:100% 100%,300% 300%;background-position:center;color:#f4e6ff;border:1px solid #b36bff;box-shadow:0 0 10px rgb(150 60 255/.75),inset 0 0 8px rgb(200 120 255/.6);text-shadow:0 0 6px #c78aff,0 1px 2px #000;padding:1px 14px;animation:npVoid 4s ease-in-out infinite}
@keyframes npVoid{0%,100%{background-position:center,0% 30%}50%{background-position:center,100% 70%;box-shadow:0 0 18px rgb(180 80 255/.95),inset 0 0 12px rgb(220 150 255/.8)}}
.np-xtreep{background:radial-gradient(circle at 15% 70%,#ffd84a 0 2px,transparent 2.6px),radial-gradient(circle at 40% 30%,#ff3a4a 0 2px,transparent 2.6px),radial-gradient(circle at 70% 75%,#4a9aff 0 2px,transparent 2.6px),radial-gradient(circle at 88% 35%,#ffd84a 0 2px,transparent 2.6px),linear-gradient(180deg,#2a8a4a,#14502a);color:#fff;border:1px solid #ffd84a;box-shadow:0 0 8px rgb(255 216 74/.45);text-shadow:0 1px 2px #0a2a14}`;
  const plateHtml = (a, name) => { const p = a && a.plate && a.plate !== 'none' && PLATES.some(x => x.id === a.plate) ? a.plate : ''; return p ? `<span class="np np-${p}">${esc(name)}</span>` : esc(name) };
  const FXS = [
    { id: 'none', n: 'なし', g: 0 }, { id: 'l_tear', n: '黄金の涙', g: -2, gacha: 'N', s3: true }, { id: 'l_mark', n: '太陽の刻印', g: -2, gacha: 'N', s3: true }, { id: 'd_tears', n: '血の涙', g: -2, gacha: 'N', s2: true }, { id: 'd_stitch', n: '縫い目', g: -2, gacha: 'N', s2: true }, { id: 'fx_chalk', n: 'チョークまみれ', g: -2, gacha: 'N' }, { id: 'fx_blush', n: 'ほっぺ', g: 1 }, { id: 'fx_whisker', n: 'ねこひげ', g: 1 },
    { id: 'fx_tongue', n: 'ぺろっ', g: 2 }, { id: 'fx_mustache', n: 'おひげ', g: 2 }, { id: 'fx_bubble', n: 'はなちょうちん', g: 3 }, { id: 'fx_zzz', n: 'すやすやZ', g: 3 }
  ];
  const CLOTHES = [
    { id: 'none', n: 'なし', g: 0 }, { id: 'l_toga', n: '白のトーガ', g: -2, gacha: 'N', s3: true }, { id: 'l_vest', n: '聖衣', g: -2, gacha: 'R', s3: true }, { id: 'l_paladin', n: '聖騎士の鎧', g: -2, gacha: 'SR', s3: true }, { id: 'd_robe', n: '黒衣', g: -2, gacha: 'N', s2: true }, { id: 'd_armor', n: '黒騎士の鎧', g: -2, gacha: 'R', s2: true }, { id: 'c_hold', n: 'ホールド柄の服', g: -2, gacha: 'N' }, { id: 'simple', n: 'シンプル', g: 0 }, { id: 'shirt_tie', n: 'シャツ（ネクタイ）', g: 1 },
    { id: 'shirt_bow', n: 'シャツ（蝶ネクタイ）', g: 1 }, { id: 'apron', n: 'エプロン', g: 2 }, { id: 'suit', n: 'スーツ', g: 2 },
    { id: 'prisoner', n: '犯罪者', g: 10 }
  ];
  const BACKS = [
    { id: 'none', n: 'なし', g: 0 }, { id: 'l_harp', n: '竪琴', g: -2, gacha: 'N', s3: true }, { id: 'l_sword', n: '聖剣', g: -2, gacha: 'R', s3: true }, { id: 'l_nimbus', n: '日輪の光背', g: -2, gacha: 'R', s3: true }, { id: 'l_wings', n: '大天使の翼', g: -2, gacha: 'SR', s3: true }, { id: 'l_seraph', n: '熾天使の六翼', g: -2, gacha: 'SR', s3: true }, { id: 'd_coffin', n: '棺桶', g: -2, gacha: 'N', s2: true }, { id: 'd_sword', n: '魔剣', g: -2, gacha: 'R', s2: true }, { id: 'd_wings', n: '堕天使の翼', g: -2, gacha: 'SR', s2: true }, { id: 'b_chalkbag', n: 'チョークバッグ', g: -2, gacha: 'N' }, { id: 't_round', n: 'まるしっぽ', g: 1 }, { id: 't_point', n: 'とがりしっぽ', g: 1 },
    { id: 'w_angel', n: '天使の羽', g: 1 }, { id: 'w_bat', n: 'コウモリの羽', g: 1 }, { id: 'shoulder', n: 'ショルダーバッグ', g: 1 },
    { id: 't_devil', n: 'あくまのしっぽ', g: 2 }, { id: 't_cat', n: 'ねこのしっぽ', g: 2 }, { id: 'backpack', n: 'リュック', g: 2 },
    { id: 't_fox', n: 'キツネのしっぽ', g: 3 }, { id: 't_stripe', n: 'しましましっぽ', g: 3 },
    { id: 'b_cape', n: 'マント', g: 3 }, { id: 'scythe', n: 'カマ', g: 5 }
  ];
  const PETS = [
    { id: 'none', n: 'なし', g: 0 },
    { id: 'l_firefly', n: '蛍', g: -2, gacha: 'N', s3: true }, { id: 'l_sheep', n: '雲ひつじ', g: -2, gacha: 'N', s3: true }, { id: 'l_dove', n: '白鳩', g: -2, gacha: 'R', s3: true }, { id: 'l_sprite', n: '光の精霊', g: -2, gacha: 'R', s3: true }, { id: 'l_unicorn', n: '一角獣', g: -2, gacha: 'SR', s3: true }, { id: 'l_phoenix', n: '不死鳥', g: -2, gacha: 'SR', s3: true }, { id: 'd_skull', n: 'しゃれこうべ', g: -2, gacha: 'N', s2: true }, { id: 'd_wisp', n: '人魂', g: -2, gacha: 'R', s2: true }, { id: 'd_raven', n: '墓守の大鴉', g: -2, gacha: 'SR', s2: true }, { id: 'd_cerberus', n: 'ケルベロス', g: -2, gacha: 'SR', s2: true },
    { id: 'xtree', n: 'ミニツリー', g: -2, gacha: 'SR', xmas: true }, { id: 'gingerbread', n: 'ジンジャーマン', g: -2, gacha: 'R', xmas: true }, { id: 'present', n: 'プレゼントボックス', g: -2, gacha: 'R', xmas: true }, { id: 'pebble', n: 'こいし', g: 1 }, { id: 'chick', n: 'ひよこ', g: 3 },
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
    { id: 'mj_haku', n: '麻雀牌（白）', g: 3 }, { id: 'mj_hatsu', n: '麻雀牌（發）', g: 3 }, { id: 'mj_chun', n: '麻雀牌（中）', g: 3 },
    { id: 'mj_ton', n: '麻雀牌（東）', g: 3 }, { id: 'mj_nan', n: '麻雀牌（南）', g: 3 }, { id: 'mj_sha', n: '麻雀牌（西）', g: 3 }, { id: 'mj_pei', n: '麻雀牌（北）', g: 3 },
    { id: 'mj_aka5', n: '麻雀牌（赤5ピン）', g: 3 },
    { id: 'mouse', n: '魔術師のネズミ', g: -1, ach: 'lose5' },
    { id: 'reaper', n: '死神', g: -1, ach: 'lose5x' },
    { id: 'goldhold', n: '金のホールド', g: -2, gacha: 'SR' }
  ];
  // 実績：条件を満たすと、ゴブレットでは買えない二つ名やアイテムが手に入る
  // 実績：cat=分類（win 勝利 / lose 敗北 / skill 技 / col 収集）、tier=b 銅・s 銀・g 金
  const ACH_CATS = [{ id: 'win', n: '勝利' }, { id: 'lose', n: '敗北' }, { id: 'skill', n: '技' }, { id: 'col', n: '収集' }];
  const ACHS = [
    { id: 'first_win', cat: 'win', tier: 'b', ic: 'flag', n: '初陣の勝利', d: 'はじめて1位になる', rewards: [['title', 'firstwin']] },
    { id: 'wins10', cat: 'win', tier: 's', ic: 'cup', n: '常勝の構え', d: '通算10回1位になる', rewards: [['title', 'jousho']] },
    { id: 'wins30', cat: 'win', tier: 'g', ic: 'crown', n: '伝説の勝者', d: '通算30回1位になる', rewards: [['title', 'ikiden']] },
    { id: 'clean', cat: 'win', tier: 'g', ic: 'shield', n: '無傷の勝利', d: '爆弾を一度も引かずに1位になる', rewards: [['title', 'mukizu']] },
    { id: 'lose5', cat: 'lose', tier: 'b', ic: 'skull', n: '連敗の末路', d: 'どのゲームでも3連敗する', rewards: [['title', 'lonely'], ['pet', 'mouse']] },
    { id: 'lose5x', cat: 'lose', tier: 's', ic: 'scythe', n: '大敗北時代', d: 'どのゲームでも5連敗する', rewards: [['title', 'deathaura'], ['pet', 'reaper']] },
    { id: 'cpu10', cat: 'lose', tier: 'b', ic: 'gear', n: '機械に屈する', d: 'CPUに通算10回負ける', rewards: [['title', 'cpuloser']] },
    { id: 'defuse3', cat: 'skill', tier: 'b', ic: 'bomb', n: '爆弾処理班', d: '爆弾処理を通算3回成功させる', rewards: [['title', 'defuser']] },
    { id: 'nope3', cat: 'skill', tier: 's', ic: 'hand', n: 'ダメダメダメ', d: '1ターンのあいだにダメを3回出す', rewards: [['title', 'nopeking']] },
    { id: 'gacha10', cat: 'col', tier: 'b', ic: 'capsule', n: 'ガチャの沼', d: 'ガチャを通算10回まわす', rewards: [['title', 'gachaholic']] },
    { id: 'own20', cat: 'col', tier: 's', ic: 'chest', n: '収集家', d: '着せかえアイテムを20個持つ', rewards: [['title', 'collector']] }
  ];
  const TITLES = [
    { id: 'novice', n: '見習い挑戦者', g: 0 }, { id: 'first', n: '初陣を越えし者', g: 1 }, { id: 'ash', n: '灰かぶりの旅人', g: 2 },
    { id: 'snow', n: '雪原の狩人', g: 3 }, { id: 'cat', n: '猫に好かれし者', g: 5 }, { id: 'bomb', n: '爆弾処理の匠', g: 7 },
    { id: 'dawn', n: '夜明けを待つ者', g: 9 }, { id: 'iron', n: '不屈の鉄壁', g: 12 }, { id: 'abyss', n: '深淵を歩む者', g: 15 },
    { id: 'crown', n: '王冠を戴く者', g: 20 }, { id: 'legend', n: '伝説の勝負師', g: 30 }, { id: 'ruler', n: 'masakingameの覇者', g: 50 },
    { id: 'lonely', n: '孤高の敗北者', g: -1, ach: 'lose5' },
    { id: 'deathaura', n: '死のオーラ', g: -1, ach: 'lose5x' },
    { id: 'firstwin', n: '初勝利の味', g: -1, ach: 'first_win' }, { id: 'cpuloser', n: '機械の下僕', g: -1, ach: 'cpu10' },
    { id: 'defuser', n: '処理班', g: -1, ach: 'defuse3' }, { id: 'nopeking', n: 'ダメ出し名人', g: -1, ach: 'nope3' },
    { id: 'gachaholic', n: 'ガチャ中毒', g: -1, ach: 'gacha10' }, { id: 'collector', n: '収集家', g: -1, ach: 'own20' },
    { id: 'gachaluck', n: '引き強', g: -2, gacha: 'R' },
    { id: 'xmas_comp', n: '聖夜のコンプリーター', g: -1 },
    { id: 'table_comp', n: 'テーブルの支配者', g: -1 }, { id: 'dark_comp', n: '深淵歩き', g: -1 }, { id: 'light_comp', n: '暁を呼ぶ者', g: -1 }, { id: 'wa_comp', n: '雅を極めし者', g: -1 },
    { id: 'jousho', n: '常勝の剣', g: -1, ach: 'wins10' }, { id: 'ikiden', n: '生ける伝説', g: -1, ach: 'wins30' }, { id: 'mukizu', n: '無傷の英雄', g: -1, ach: 'clean' }
  ];
  // ゴブレットで買えるのは「基本の色」と、ペットのまるた・ぽんた・ろんただけ。ほかはすべてガチャ（二つ名はガチャに入れない。基本レア、ミニドラゴンだけウルトラレア）
  const BUY_KEEP = { pet: ['maruta', 'ponta', 'ronta'] };
  const AUTO_GACHA = [];
  [['hat', HATS_ALL, 1], ['acc', ACCS_ALL, 1], ['face', FACES_ALL, 1], ['fx', FXS], ['cloth', CLOTHES], ['back', BACKS], ['pet', PETS]].forEach(([c, list, needPub]) => list.forEach(x => {
    if (!(x.g > 0) || (needPub && !x.pub) || (BUY_KEEP[c] || []).includes(x.id)) return;
    x.g = -2; x.gacha = x.id === 'dragon' ? 'SR' : 'N'; AUTO_GACHA.push([c, x.id]);
  }));
  // ランクの指定：麻雀牌のペットは激レア。犯罪者・天使シリーズ・王冠・マントはウルトラレア
  const RANK_SET = { 'cloth:prisoner': 'SR', 'hat:halo': 'SR', 'back:w_angel': 'SR', 'pet:angel': 'SR', 'hat:crown': 'SR', 'back:b_cape': 'SR' };
  PETS.forEach(x => { if (/^mj_/.test(x.id)) RANK_SET['pet:' + x.id] = 'R' });
  [['hat', HATS_ALL], ['cloth', CLOTHES], ['back', BACKS], ['pet', PETS]].forEach(([c, list]) => list.forEach(x => { const r = RANK_SET[c + ':' + x.id]; if (r && x.g === -2) x.gacha = r }));
  const titleOf = id => find(TITLES, id).n;
  // ---------- ペット育成：遊んだゲーム数でレベルアップ ----------
  const PET_LV = [0, 5, 15, 30, 50], PET_LV_N = ['', '', 'ガチャ券10枚', 'オーラ解放', 'ガチャ券20枚', '色違い解放'];
  const petFx = (pid, pr) => (((pr || profile || {}).petfx || {})[pid]) || {};
  const petLv = xp => { let l = 1; PET_LV.forEach((t, i) => { if ((xp | 0) >= t) l = i + 1 }); return Math.min(5, l) };
  const petXp = (pid, pr) => ((pr || profile || {}).petxp || {})[pid] | 0;
  const DEF_AV = { body: 'rock', color: 'white', hat: 'none', acc: 'none', face: 'red', pet: 'none', cloth: 'none', back: 'none', fx: 'none', cc: 'white', plate: 'none' };
  const find = (list, id) => list.find(x => x.id === id) || list[0];
  // ゴブレットで買った物だけ使える（0個の物は最初から持っている）
  const owns = (owned, cat, x) => x.g === 0 || !!(owned && owned[cat + ':' + x.id]);
  const clampAv = (a, owned) => { const o = okAv(a); for (const [l, k] of [[BODIES, 'body'], [COLORS, 'color'], [HATS, 'hat'], [ACCS, 'acc'], [FACES, 'face'], [PETS, 'pet'], [CLOTHES, 'cloth'], [BACKS, 'back'], [FXS, 'fx'], [PLATES, 'plate']]) if (!owns(owned, k, find(l, o[k]))) o[k] = (l.find(x => x.g === 0) || l[0]).id; return o };
  const ownTitle = (owned, id) => { const t = find(TITLES, id); return owns(owned, 'title', t) ? t.id : 'novice' };
  const okAv = a => ({ color: find(COLORS, a?.color).id, hat: find(HATS, a?.hat).id, acc: find(ACCS, a?.acc).id, face: find(FACES, a?.face).id, pet: find(PETS, a?.pet).id, body: find(BODIES, a?.body).id, cloth: find(CLOTHES, a?.cloth).id, back: find(BACKS, a?.back).id, fx: find(FXS, a?.fx).id, cc: find(COLORS, a?.cc).id, plate: find(PLATES, a?.plate).id, plv: Math.max(1, Math.min(5, a?.plv | 0)), pshiny: !!a?.pshiny, paura: !!a?.paura });

  // ---------- アバター「まるほむ」（オリジナル・3Dソフビ風、360度回転） ----------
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
    const big = size * Math.min(3, window.devicePixelRatio || 1) > 300, url = A.snap(o, view, big), dl = `animation-delay:-${(gid++ % 11 * .23).toFixed(2)}s`;
    if (url) return `<img class="oav av3" src="${url}" width="${size}" height="${(size * 1.15).toFixed(1)}" alt="${esc(title || 'アバター')}" style="${dl}" draggable="false">`;
    return `<span class="av3w" data-av3="${A.snapKey(o, view, big)}" data-sz="${size}" data-t="${esc(title)}" style="display:inline-flex">${avatar2d(o, size, title, yaw)}</span>`;
  }
  // まるいプロフィールアイコン（顔のあたりを切り抜き）
  function icon(a, size = 44, title = '') { return `<span class="picon" style="width:${size}px;height:${size}px">${avatar({ ...okAv(a), pet: 'none' }, Math.round(size * 2), title, 0, a && a.body === 'd_faceless' ? 'face' : '')}</span>` }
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
.og .it .plvb{position:absolute;top:3px;right:3px;padding:0 5px;border-radius:99px;background:linear-gradient(#f6dc8a,#b8862a);color:#2a1a06;font:800 10px/1.5 system-ui,sans-serif}.og .items .it{position:relative}
.og .pfx{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}.og .pfx button{padding:9px 6px;border-radius:10px;border:1.5px solid #6b5530;background:#1c1722;color:#f2dfae;font:800 13px inherit;cursor:pointer}.og .pfx button[aria-pressed=true]{background:linear-gradient(#f6dc8a,#b8862a);color:#2a1a06;border-color:#f6dc8a}.og .pfx button:disabled{opacity:.45;cursor:default}
.og .pgrow{margin-top:8px;padding:10px 12px;border:1px solid #4a3d26;border-radius:10px;background:rgb(255 255 255/.03)}.og .pgrow b{color:#f2d68a}.og .pbar{height:8px;margin:8px 0 2px;border-radius:99px;background:#2a2430;overflow:hidden}.og .pbar i{display:block;height:100%;background:linear-gradient(90deg,#c0773a,#f2c230,#fff1b8);border-radius:inherit}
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
  // ゴブレット：金属の質感（グラデーションは一度だけ文書に置いて、全部のアイコンで使い回す）
  const GOB_DEFS = '<svg width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true"><defs>'
    + '<linearGradient id="gbG" x1="0" x2="1"><stop offset="0" stop-color="#3a2606"/><stop offset=".14" stop-color="#8a6115"/><stop offset=".33" stop-color="#f3d27a"/><stop offset=".42" stop-color="#fff6d0"/><stop offset=".55" stop-color="#d9a73a"/><stop offset=".78" stop-color="#7a5310"/><stop offset="1" stop-color="#2e1d04"/></linearGradient>'
    + '<linearGradient id="gbR" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff3c4"/><stop offset=".5" stop-color="#d4a23a"/><stop offset="1" stop-color="#6b470c"/></linearGradient>'
    + '<radialGradient id="gbIn" cx=".5" cy=".2" r=".8"><stop offset="0" stop-color="#2a1a04"/><stop offset=".7" stop-color="#140c02"/><stop offset="1" stop-color="#5c3e0c"/></radialGradient>'
    + '<radialGradient id="gbGem" cx=".35" cy=".3" r=".7"><stop offset="0" stop-color="#ffb3b3"/><stop offset=".35" stop-color="#d0202c"/><stop offset="1" stop-color="#4a0408"/></radialGradient>'
    + '<linearGradient id="gbH" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>'
    + '</defs></svg>';
  if (typeof document !== 'undefined') { const put = () => { if (!document.getElementById('gbG')) document.body.insertAdjacentHTML('afterbegin', GOB_DEFS) }; document.body ? put() : document.addEventListener('DOMContentLoaded', put) }
  const GOBLET = '<svg class="ogob" viewBox="0 0 64 64" width="18" height="18" aria-hidden="true">'
    + '<path d="M14 15C3 14 3 30 16 31" fill="none" stroke="#3a2606" stroke-width="5" stroke-linecap="round"/><path d="M14 15C3 14 3 30 16 31" fill="none" stroke="url(#gbR)" stroke-width="3" stroke-linecap="round"/>'
    + '<path d="M50 15C61 14 61 30 48 31" fill="none" stroke="#3a2606" stroke-width="5" stroke-linecap="round"/><path d="M50 15C61 14 61 30 48 31" fill="none" stroke="url(#gbR)" stroke-width="3" stroke-linecap="round"/>'
    + '<path d="M11 10H53C53 27 45 37 32 39C19 37 11 27 11 10Z" fill="url(#gbG)" stroke="#2a1a03" stroke-width="1"/>'
    + '<path d="M13.5 19H50.5" stroke="#4a300a" stroke-width="1.4" opacity=".8"/><path d="M13.8 20.4H50.2" stroke="#ffe9a8" stroke-width=".7" opacity=".6"/>'
    + '<circle cx="32" cy="27" r="4.2" fill="url(#gbGem)" stroke="#5c3e0c" stroke-width="1.2"/><circle cx="30.6" cy="25.6" r="1.1" fill="#fff" opacity=".85"/>'
    + '<path d="M19 13C19 25 22 31 26 34" fill="none" stroke="url(#gbH)" stroke-width="2.6" stroke-linecap="round" opacity=".9"/>'
    + '<ellipse cx="32" cy="10" rx="21" ry="4.2" fill="url(#gbR)" stroke="#2a1a03" stroke-width="1"/><ellipse cx="32" cy="10.4" rx="17.5" ry="2.7" fill="url(#gbIn)"/>'
    + '<path d="M29 38.5H35L34 49H30Z" fill="url(#gbG)" stroke="#2a1a03" stroke-width=".9"/><ellipse cx="32" cy="44" rx="5" ry="2.4" fill="url(#gbG)" stroke="#2a1a03" stroke-width=".9"/>'
    + '<path d="M22 56C22 51 27 49 32 49C37 49 42 51 42 56Z" fill="url(#gbG)" stroke="#2a1a03" stroke-width="1"/><ellipse cx="32" cy="56" rx="10" ry="2.6" fill="url(#gbR)" stroke="#2a1a03" stroke-width="1"/>'
    + '</svg>';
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
.og .tabs{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.og .tabs button{flex:1;min-height:44px;font-size:14px !important;padding:0 2px;white-space:nowrap;border-radius:0;border:1px solid #4a3d26;background:none;color:#a89f8f;font:inherit;font-weight:700;cursor:pointer}.og .tabs.two{grid-template-columns:1fr 1fr}.og .tabs button[aria-pressed=true]{background:#2a2418;color:#e9c97a;border-color:#c9a45c}
.og .prev{display:grid;place-items:center;background:radial-gradient(ellipse at 50% 85%,rgb(255 120 40/.25),transparent 60%),radial-gradient(circle,#2a2630,#141218);padding:10px;border:1px solid #4a3d26}
.og .items{display:grid;grid-template-columns:repeat(auto-fill,minmax(80px,1fr));gap:10px;max-height:40vh;overflow:auto;padding:2px}
.og .it{display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 2px;border-radius:0;border:1px solid #3a3226;background:#0f0e12;color:#d8cfbf;font:inherit;font-size:13px;cursor:pointer;position:relative}
.og .it.pl .plv{min-height:52px;display:grid;place-items:center;max-width:100%;padding:0 3px;font-size:11px}.og .it.pl .plv .np{padding:1px 6px}.og .wpl{text-align:center;margin:6px 0 2px;font-size:14px;color:#a99c86;min-height:4px}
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
<div class="tabs two"><button type="button" data-m="in" aria-pressed="true">ログイン</button><button type="button" data-m="up" aria-pressed="false">はじめて登録</button></div>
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
    // ガチャ券のプレゼント（1人1回、20枚）。いるユーザーも新しいユーザーも、次に開いたときに受け取る
    // ガチャ券のプレゼントは「プレゼントボックス」から受け取る（前に自動で受け取った人は受け取り済み扱い）
    await new Promise(res => pref.on('value', s => {
      const v = s.val() || {};
      const gb = Math.max(0, v.goblets | 0), ow = (v.owned && typeof v.owned === 'object') ? v.owned : {}; profile = { code: v.code || '', title: ownTitle(ow, v.title), name: String(v.name || 'ねこ').slice(0, 12), avatar: clampAv(v.avatar, ow), owned: ow, stat: (v.stat && typeof v.stat === 'object') ? v.stat : {}, ach: (v.ach && typeof v.ach === 'object') ? v.ach : {}, lossStreak: v.lossStreak | 0, mats: (v.mats && typeof v.mats === 'object') ? v.mats : {}, cbs: (v.cbs && typeof v.cbs === 'object') ? v.cbs : {}, petxp: (v.petxp && typeof v.petxp === 'object') ? v.petxp : {}, petfx: (v.petfx && typeof v.petfx === 'object') ? v.petfx : {}, daily: (v.daily && typeof v.daily === 'object') ? v.daily : null, gifts: (v.gifts && typeof v.gifts === 'object') ? v.gifts : {}, tk1: !!v.tk1, goblets: gb, tickets: Math.max(0, v.tickets | 0), points: Math.max(0, v.points | 0), wins: v.wins | 0, games: v.games | 0, lastGame: v.lastGame || '' };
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

  // 実績の判定（ゲーム結果やガチャのあと、トランザクションの中で呼ぶ）
  function checkAch(p, ev = {}) {
    p.ach = p.ach || {}; p.owned = p.owned || {}; p.stat = p.stat || {};
    const st = p.stat, owned = Object.keys(p.owned).length, w = p.wins | 0;
    const ok = {
      first_win: w >= 1, wins10: w >= 10, wins30: w >= 30, clean: !!ev.clean,
      lose5: (p.lossStreak | 0) >= 3, lose5x: (p.lossStreak | 0) >= 5, cpu10: (st.cpuLoss | 0) >= 10,
      defuse3: (st.def | 0) >= 3, nope3: (ev.nmax | 0) >= 3 || (st.nmax | 0) >= 3,
      gacha10: (st.gacha | 0) >= 10, own20: owned >= 20
    };
    const got = [];
    for (const a of ACHS) if (ok[a.id] && !p.ach[a.id]) { p.ach[a.id] = Date.now(); a.rewards.forEach(([c, id]) => { p.owned[c + ':' + id] = true }); got.push(a) }
    return got;
  }
  // 試合結果を自分のプロフィールに記録（同じ試合は1回だけ）。1位はゴブレット+2、2位は+1
  // gs = この試合の自分の記録 { def:爆弾処理の回数, nmax:1ターンで出したダメの最大数, bomb:爆弾を引いた回数, cpuWin:CPUが勝ったか }
  // 終わった部屋はデータが残るので、開き直しても二重に付与しないように
  // ・遊んでいる途中を見た試合だけ付与する（途中で切れて戻ってきた人はもらえる）
  // ・付与済みの試合は、プロフィールに新しい順で40件おぼえておく
  const gidList = k => { try { const v = JSON.parse(store.get(k, '[]')); return Array.isArray(v) ? v : [] } catch (e) { return [] } };
  const gidAdd = (k, g) => { const l = gidList(k); if (l[0] !== g) store.set(k, JSON.stringify([g, ...l.filter(x => x !== g)].slice(0, 40))) };
  // 届いた状態を1手ずつ、前の演出が終わって少し間をあけてから画面に出す
  //  ・新しい手は、前の手から約2秒あける（自分の番の操作はすぐ出す）
  //  ・たまりすぎたとき（画面を閉じていた間など）は、途中の演出をとばして追いつく
  function pacer({ cur, busy, mine, apply, gap = 2000, rest = 700 }) {
    const q = []; let last = 0, idleAt = 0, was = '';
    const keyOf = v => !v ? 'none' : v.phase === 'lobby' ? 'lobby' : JSON.stringify([v.phase, v.gid, v.turn, v.round, v.drawn, v.ev && v.ev.id, v.wait && (v.wait.type || v.wait.id), v.result && v.result.id]);
    const put = (v, quiet) => { const k = keyOf(v); if (k !== was) { was = k; last = Date.now() } apply(v, quiet) };
    const pump = () => {
      while (q.length > 10) put(q.shift(), true);
      while (q.length) {
        const s = cur(), lobby = !s || s.phase === 'lobby', v = q[0], major = keyOf(v) !== was;
        if (!lobby && major) {
          if (busy()) { idleAt = Date.now(); return }
          const t = Date.now(), own = q.length === 1 && mine();
          if (t - idleAt < rest || (!own && t - last < gap)) return;
        }
        q.shift(); put(v, false);
      }
    };
    setInterval(() => { if (busy()) idleAt = Date.now(); if (q.length) pump() }, 100);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) while (q.length > 2) put(q.shift(), true) });
    return { push(v) { q.push(v); pump() }, clear() { q.length = 0; was = ''; last = 0; idleAt = 0 }, pending: () => q.length > 0 };
  }
  // ---- カードが動く演出（全ゲーム共通）と、CPUだけになったときの早送り ----
  const cardFx = (() => {
    const calmQ = matchMedia('(prefers-reduced-motion: reduce)');
    const css = () => putCss('cfCss', `.cfly{position:fixed!important;left:0;top:0;z-index:24;pointer-events:none;will-change:transform}
.cfly .cfs{position:absolute;inset:0;border-radius:12px;background:#000;filter:blur(9px)}
.cfly .cfp{position:absolute;inset:0;perspective:430px}.cfly .cfb,.cfly .cfg{position:absolute;left:0;width:100%;transform-style:preserve-3d}.cfly .cfb{top:0;height:100%}.cfly .cfg{transform-origin:50% 0}
.cfly .cff{position:absolute;inset:0 0 -1.4px 0;clip-path:inset(0 -16px);backface-visibility:hidden;-webkit-backface-visibility:hidden}.cfly .cff>*:first-child{position:absolute!important;left:0;margin:0!important;transform:none!important;animation:none!important}.cfly .cff>i{position:absolute;inset:0;background:#000;opacity:0}
.cflab{position:fixed;z-index:25;left:50%;pointer-events:none;translate:-50% -50%;padding:8px 18px;border-radius:99px;background:rgb(18 12 34/.92);border:2px solid #ffcf3f;color:#fff3d6;font-weight:800;font-size:16px;white-space:nowrap;max-width:92vw;overflow:hidden;text-overflow:ellipsis;box-shadow:0 6px 18px rgb(0 0 0/.45)}
.cfring{position:fixed;z-index:23;pointer-events:none;width:120px;height:120px;margin:-60px 0 0 -60px;border-radius:50%;border:5px solid #ffcf3f;box-shadow:0 0 24px #ffcf3f,inset 0 0 18px rgb(255 207 63/.6)}`);
    const el = x => typeof x === 'string' ? document.querySelector(x) : x && x.getBoundingClientRect ? x : null;
    const at = x => { const e = el(x), r = e ? e.getBoundingClientRect() : x; if (r && r.cx !== undefined) return r; return r && (r.width || r.height) ? { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width, h: r.height } : { cx: innerWidth / 2, cy: innerHeight * .4, w: 60, h: 84 } };
    const live = () => { const g = document.querySelector('#game'); return g && !g.hidden && !document.hidden };
    const label = (text, y, ms) => {
      if (!text) return; document.querySelectorAll('.cflab').forEach(x => x.remove()); const d = document.createElement('div'); d.className = 'cflab'; d.textContent = text; d.style.top = Math.max(96, Math.min(innerHeight - 60, y)) + 'px'; document.body.appendChild(d);
      d.animate([{ opacity: 0, scale: '.7' }, { opacity: 1, scale: '1', offset: .15 }, { opacity: 1, scale: '1', offset: .82 }, { opacity: 0, scale: '1' }], { duration: ms, fill: 'both' }); setTimeout(() => d.remove(), ms + 30);
    };
    const ring = p => { if (calmQ.matches) return; const d = document.createElement('div'); d.className = 'cfring'; d.style.left = p.cx + 'px'; d.style.top = p.cy + 'px'; document.body.appendChild(d); d.animate([{ transform: 'scale(.45)', opacity: .95 }, { transform: 'scale(1.7)', opacity: 0 }], { duration: 420, easing: 'ease-out', fill: 'both' }); setTimeout(() => d.remove(), 450) };
    const pulse = x => { const e = el(x); if (e && !calmQ.matches) e.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.7) drop-shadow(0 0 14px #ffcf3f)', offset: .35 }, { filter: 'brightness(1)' }], { duration: 520 }) };
    // 1枚の紙のカード。細い帯をつないで、本当に曲げる（b=全体のしなり, c=手前のめくれ, y=裏返し）
    const holder = () => { const g = document.querySelector('#game'); return g && !g.hidden ? g : document.body };
    const paper = (back, face, N = 9) => {
      const d = document.createElement('div'); d.className = 'cfly'; d.innerHTML = back; holder().appendChild(d);
      const w = d.offsetWidth, h = d.offsetHeight, sh = h / N, rad = getComputedStyle(d.firstElementChild).borderTopLeftRadius || '10px'; d.style.width = w + 'px'; d.style.height = h + 'px';
      const leaf = (html, i, rev) => `<div class="cff"${rev ? ' style="transform:rotateY(180deg)"' : ''}>${html}<i></i></div>`;
      d.innerHTML = '<div class="cfs"></div><div class="cfp"><div class="cfb"></div></div>';
      const root = d.querySelector('.cfb'), shd = d.firstChild, segs = []; let par = root;
      for (let i = 0; i < N; i++) {
        const g = document.createElement('div'); g.className = 'cfg'; g.style.height = sh + 'px'; g.style.top = (i ? sh : 0) + 'px';
        g.innerHTML = leaf(back, i) + (face ? leaf(face, i, true) : '');
        if (!i) g.querySelectorAll('.cff').forEach(f => f.style.clipPath = 'inset(-16px -16px 0)'); if (!i || i === N - 1) g.querySelectorAll('.cff>i').forEach(e => e.style.borderRadius = (i ? `0 0 ${rad} ${rad}` : `${rad} ${rad} 0 0`));
        g.querySelectorAll('.cff').forEach(f => { const e = f.firstElementChild; e.style.top = -i * sh + 'px'; });
        par.appendChild(g); g.querySelectorAll('.cff>:first-child').forEach(e => { const q = e.offsetWidth; if (q && Math.abs(q - w) > 1) { const z = w / q; e.style.zoom = z; e.style.top = -i * sh / z + 'px' } }); segs.push([g, [...g.querySelectorAll(':scope>.cff>i')]]); par = g;
      }
      return { el: d, w, h, set(k) {
        const B = k.b || 0, C = k.c || 0, y = k.y || 0, z = k.z || 0, v = k.v || 0; let sum = 0; const an = [];
        for (let i = 0; i < N; i++) { const u = N > 1 ? i / (N - 1) : 0, q = (i ? B / N : 0) + C * Math.max(0, u - .3) * 2.2 / N; an.push(q); sum += q }
        d.style.transform = `translate3d(${k.p.cx - w / 2}px,${k.p.cy - h / 2}px,0) scale(${k.s ?? 1}) rotate(${k.r || 0}deg)`; d.style.opacity = k.o ?? 1;
        const lift = Math.min(1, z / 60 + Math.abs(sum) / 160); shd.style.opacity = .22 + .16 * lift; shd.style.transform = `translate(${4 + 12 * lift}px,${6 + 22 * lift}px) scale(${1 - .1 * lift})`;
        const r0 = (k.x || 0) - B / 2 - C * .12; root.style.transform = `translateZ(${z}px) rotateY(${v}deg) rotateY(${y}deg) rotateX(${r0}deg)`;
        let th = r0; segs.forEach(([g, sd], i) => { th += an[i]; g.style.transform = `rotateX(${an[i]}deg)`; const l = Math.sin(th * Math.PI / 180) * (y > 90 ? -1 : 1), q = Math.abs(l); sd.forEach(e => { e.style.background = l > 0 ? '#fff' : '#000'; e.style.opacity = l > 0 ? q * .34 : q * .5 }) });
      } };
    };
    const EZ = { io: t => t * t * (3 - 2 * t), in: t => t * t, out: t => 1 - (1 - t) * (1 - t), lin: t => t, snap: t => { const s = 1.9; t -= 1; return t * t * ((s + 1) * t + s) + 1 } };
    // keys: {p, s:大きさ, r:傾き, o:濃さ, b:しなり, c:手前のめくれ, y:裏返し, x:前後の傾き, z:浮き, w:ここから紙がぷるぷる揺れる, t:0〜1, e:次までの動き方}
    const run = (html, keys, dur, delay, end, face, N) => {
      const go = () => {
        const P = paper(html, face, calmQ.matches ? 1 : N || 9), L = keys[keys.length - 1];
        if (calmQ.matches) { P.set({ ...L, b: 0, c: 0 }); P.el.animate([{ opacity: 0 }, { opacity: 1, offset: .3 }, { opacity: L.o ?? 1 }], { duration: dur, fill: 'both' }); setTimeout(() => { P.el.remove(); end && end() }, dur); return }
        const t0 = performance.now(), D = { s: 1, r: 0, o: 1, b: 0, c: 0, y: 0, x: 0, z: 0, v: 0 }; let fin = false;
        const at1 = t => { let i = 0; while (i < keys.length - 2 && t >= keys[i + 1].t) i++; const A = keys[i], B = keys[i + 1], u = EZ[A.e || 'io'](Math.max(0, Math.min(1, (t - A.t) / Math.max(.001, B.t - A.t)))), m = (a, b) => a + (b - a) * u, k = { p: { cx: m(A.p.cx, B.p.cx), cy: m(A.p.cy, B.p.cy) } };
          for (const q in D) k[q] = m(A[q] ?? D[q], B[q] ?? D[q]);
          for (const q of keys) if (q.w && t > q.t) { const s = (t - q.t) * dur / 1000; k.b += q.w * Math.exp(-s * 6.5) * Math.sin(s * 34) }
          return k };
        const step = () => { if (fin) return; const t = Math.min(1, (performance.now() - t0) / dur); P.set(at1(t)); if (t < 1) requestAnimationFrame(step) };
        P.set(at1(0)); requestAnimationFrame(step); setTimeout(() => { fin = true; P.el.remove(); end && end() }, dur);
      };
      delay ? setTimeout(go, delay) : go();
    };
    const mid = (a, b, up = 40) => ({ cx: (a.cx + b.cx) / 2, cy: Math.min(a.cy, b.cy, (a.cy + b.cy) / 2) - up });
    // 指で山札の上のカードをつまんで引く。はなすと引いたことになる
    let held = null;
    function grab({ deck, can, back }) {
      let st = null, swallow = 0; css(); putCss('cfGrab' + deck.slice(1), `${deck},${deck} *{touch-action:none}#game{user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}`);
      const hit = e => e.target.closest && e.target.closest(deck);
      document.addEventListener('pointerdown', e => { const d = hit(e); if (!d || held || calmQ.matches || !can()) return; st = { d, id: e.pointerId, x: e.clientX, y: e.clientY, a: at(d), P: null, vx: 0, vy: 0, b: 0 }; });
      document.addEventListener('pointermove', e => {
        if (!st || e.pointerId !== st.id) return; const dx = e.clientX - st.x, dy = e.clientY - st.y, L = Math.hypot(dx, dy); if (!st.P && L < 7) return;
        if (!st.P) { st.P = paper(typeof back === 'function' ? back() : back); st.lx = e.clientX; st.ly = e.clientY; held = st;
          const me0 = st, loop = () => { const st = me0; if (held !== st || !st.P) return; st.vy *= .86; st.vx *= .86; const D = Math.hypot(st.dx, st.dy), pull = Math.min(1, D / 90); st.b += ((Math.max(-95, Math.min(95, st.vy * 4)) + 34 * pull) - st.b) * .2;
            st.k = { p: { cx: st.a.cx + st.dx * (D < 40 ? .55 + D / 90 : 1), cy: st.a.cy + st.dy * (D < 40 ? .55 + D / 90 : 1) }, s: 1 + .3 * pull, r: Math.max(-16, Math.min(16, st.vx * .8)), b: st.b, v: Math.max(-34, Math.min(34, -12 - st.dx * .22)), c: 120 * Math.max(0, Math.min(1, D / 26)) * (1 - pull * .82), z: 10 + 40 * pull, x: -10 * pull }; st.P.set(st.k); requestAnimationFrame(loop) };
          st.dx = dx; st.dy = dy; requestAnimationFrame(loop) }
        st.vx += (e.clientX - st.lx) * .35; st.vy += (e.clientY - st.ly) * .35; st.lx = e.clientX; st.ly = e.clientY; st.dx = dx; st.dy = dy;
      });
      const up = e => {
        if (!st || e.pointerId !== st.id) return; const s = st; st = null; if (!s.P) return; swallow = Date.now() + 400;
        const ok = e.type === 'pointerup' && Math.hypot(s.dx, s.dy) > 46 && can();
        const back0 = () => { if (held !== s) return; held = null; s.P.el.remove(); s.P = null; run(typeof back === 'function' ? back() : back, [{ ...s.k, t: 0 }, { p: s.a, b: 0, t: 1 }], 220, 0) };
        if (ok) { s.d.click(); setTimeout(back0, 3500) } else back0();
      };
      document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
      document.addEventListener('click', e => { if (e.isTrusted && Date.now() < swallow && hit(e)) { e.stopImmediatePropagation(); e.preventDefault() } }, true);
    }
    // 山札から引く。back=裏面, face=自分が引いたカード（自分だけに見せる）
    function draw({ deck = '#deck', to, back, face, n = 1, mine, text, hide }) {
      if (!live() || n < 1) return 0; css();
      if (hide) { const H = [...document.querySelectorAll(hide)]; H.forEach(e => e.style.visibility = 'hidden'); setTimeout(() => H.forEach(e => e.style.visibility = ''), mine && n === 1 ? 1500 : 800) }
      const a = at(deck), b = at(to), k = Math.min(n, 4), faces = [].concat(face || []);
      const h = mine && held; if (h) { held = null; if (h.P) h.P.el.remove(); h.P = null } else pulse(deck);
      if (mine && k === 1) {
        const c = { cx: innerWidth / 2, cy: innerHeight * .44 }, big = 1.75, f = faces[0], q = h && h.k;
        label(text, c.cy - 128, 1500);
        const st = q ? [{ ...q, t: 0 }, { p: c, s: big, b: 58, v: -26, z: 40, t: .26 }]
          : [{ p: a, t: 0 }, { p: { cx: a.cx, cy: a.cy + 6 }, c: 120, x: -8, v: -24, z: 10, s: 1.1, t: .2, e: 'in' }, { p: { cx: (a.cx + c.cx) / 2 + 14, cy: a.cy + 34 }, c: 40, b: 78, x: -10, v: -34, z: 40, s: 1.45, r: -9, t: .34 }, { p: c, s: big, b: -42, x: 8, v: -18, z: 40, r: 4, t: .45 }];
        run(back, [...st, ...(f ? [{ p: { cx: c.cx, cy: c.cy - 12 }, s: big, y: 90, b: 46, z: 40, r: -3, t: .54, e: 'out' }] : []), { p: c, s: big, y: f ? 180 : 0, b: 6, z: 20, t: .63, w: 44 }, { p: c, s: big, y: f ? 180 : 0, b: 4, z: 20, t: .85 }, { p: b, s: .95, y: f ? 180 : 0, b: 20, o: .7, t: 1 }], 1560, 0, null, f);
        return 1560;
      }
      label(text, a.cy - a.h / 2 - 26, 1050 + k * 120);
      for (let i = 0; i < k; i++) run(back, [{ p: a, t: 0 }, { p: { cx: a.cx, cy: a.cy + 8 }, c: 120, x: -8, v: -24, z: 10, s: 1.12, t: .3, e: 'in' }, { p: mid(a, b, 34), c: 20, b: 80, v: -34, z: 40, s: 1.25, r: 9, y: mine && faces[i] ? 90 : 0, t: .6 }, { p: b, s: mine ? .95 : .46, b: -22, y: mine && faces[i] ? 180 : 0, r: mine ? 0 : 14, t: .93 }, { p: b, s: mine ? .95 : .3, y: mine && faces[i] ? 180 : 0, o: 0, t: 1 }], 880, i * 140, null, mine && faces[i], mine ? 9 : 7);
      return 940 + (k - 1) * 140;
    }
    // 手札から出す・捨てる。hide=着地するまで隠しておく要素, sweep=着地後に場から流す
    function play({ cards, from, to, text, hide, land, sweep }) {
      if (!live()) { land && land(); return 0 } css();
      const a = at(from), b = at(to), list = [].concat(cards), n = list.length, hid = el(hide), sg = b.cx >= a.cx ? 1 : -1;
      if (hid) hid.style.visibility = 'hidden';
      label(text, b.cy - Math.max(50, b.h / 2) - 28, 1150);
      const step = Math.min(34, 130 / n), low = a.cy > b.cy;
      list.forEach((h, i) => {
        const o = (i - (n - 1) / 2) * step, p = { cx: b.cx + o, cy: b.cy }, m = mid(a, p, 30), a1 = { cx: a.cx + o * .4, cy: a.cy + (low ? -26 : 12) };
        // つまんでしならせる → はじく → 手前のふちから落ちて、ぺたっと平らになる
        run(h, [{ p: { cx: a.cx + o * .3, cy: a.cy }, s: low ? 1 : .55, t: 0, o: .7 }, { p: a1, s: low ? 1.35 : .95, b: 112, x: -6, v: 30 * sg, z: 20, r: -7 * sg, t: .3, e: 'in' }, { p: { cx: m.cx + o * .5, cy: m.cy }, s: 1.45, b: -64, z: 40, x: 14, v: -26 * sg, r: 10 * sg, t: .5 }, { p: { cx: p.cx, cy: p.cy - 10 }, s: 1.14, b: 52, x: 26, v: 12 * sg, z: 20, r: -3 * sg, t: .7, e: 'in' }, { p, s: 1, b: 14, x: 0, t: .78, w: 34 }, { p, s: 1, t: 1 }], 900, i * 45, () => {
          if (i === n - 1) { if (hid) hid.style.visibility = ''; land && land() }
          if (sweep) run(h, [{ p, t: 0 }, { p, t: .5, e: 'in' }, { p: { cx: innerWidth + 90, cy: p.cy - 20 }, r: 28, b: 40, z: 30, t: 1 }], 720, 0);
        }, null, n > 3 ? 6 : 9);
      });
      setTimeout(() => ring(b), 705 + (n - 1) * 45);
      return (sweep ? 1500 : 930) + (n - 1) * 45;
    }
    // ふせたまま（または表で）人から人・場へ動かす
    function move({ card, from, to, text, delay = 0, s0 = .7, s1 = .7, fade = true }) {
      if (!live()) return 0; css(); const a = at(from), b = at(to), m = mid(a, b, 30);
      if (text) label(text, m.cy - 60, 1000);
      run(card, [{ p: a, s: s0, b: 34, t: 0, o: .4 }, { p: m, s: 1.1, r: 6, b: -26, z: 30, t: .5 }, { p: b, s: s1, b: 8, t: .93 }, { p: b, s: s1, o: fade ? 0 : 1, t: 1 }], 640, delay, null, null, 5);
      return 680 + delay;
    }
    // もう盤面に出ているカードへ飛ばして着地させる
    function into({ card, from, slot, delay = 0 }) {
      const e = el(slot); if (!live() || !e) return 0; css(); const a = at(from), b = at(e); e.style.visibility = 'hidden';
      run(card, [{ p: a, s: .45, r: -8, b: 40, t: 0, o: .5 }, { p: mid(a, b, 20), s: 1.3, b: -30, z: 60, t: .45 }, { p: { cx: b.cx, cy: b.cy - 6 }, s: 1.06, b: 22, x: 24, z: 14, t: .68, e: 'in' }, { p: b, s: 1, b: 8, t: .76, w: 18 }, { p: b, s: 1, t: 1 }], 760, delay, () => { e.style.visibility = '' }, null, 6); setTimeout(() => ring(b), delay + 580);
      return 780 + delay;
    }
    // 場のカードをまとめて流す
    function sweep({ cards, at: w, text }) {
      if (!live()) return 0; css(); const b = at(w), n = cards.length, st = Math.min(34, 130 / n); label(text, b.cy - 70, 900);
      cards.forEach((h, i) => { const p = { cx: b.cx + (i - (n - 1) / 2) * st, cy: b.cy }; run(h, [{ p, t: 0 }, { p, t: .25, e: 'in' }, { p: { cx: innerWidth + 90, cy: p.cy - 20 }, r: 25, b: 40, z: 30, t: 1 }], 700, i * 40, null, null, 6) }); return 740;
    }
    const seat = (pid, me, hand = '#myHand') => pid === me ? el(hand) : (() => { const s = document.querySelector(`[data-pid="${window.CSS.escape(pid || '')}"]`); return s && (s.querySelector('.av') || s) })();
    return { draw, play, move, into, sweep, seat, at, label, grab };
  })();
  // 人間が全員抜けて CPU だけが残ったら、その先を一気に計算して結果まで進める
  let skipBad = '';
  function skipAhead(st, { norm, step, done, limit = 3000 }) {
    const tag = st.gid + ':' + (st.seq | 0); if (skipBad === tag) return null;
    try {
      const s = norm(JSON.parse(JSON.stringify(st))); let n = 0;
      while (!done(s) && n++ < limit) if (!step(s)) break;
      if (done(s)) { s.skip = Math.random().toString(36).slice(2, 10); return s }
    } catch (e) { console.error(e) }
    skipBad = tag; return null;
  }
  let liveNow = '';
  function live(gid) { if (!gid || liveNow === gid) return; liveNow = gid; gidAdd('mk_live', gid) }
  async function award(gameId, won, gain = won ? 2 : 0, gs = {}) {
    gain = Math.max(0, Math.min(Math.min(20, gs.cap | 0) || 5, gain | 0));
    const before = profile ? profile.goblets : 0;
    let after = before, counted = false, got = [], lvUp = null;
    if (!gs.bonus && liveNow !== gameId && !gidList('mk_live').includes(gameId)) return { counted, goblets: after, unlocked: [], achievements: [] };
    await db.ref('users/' + uid).transaction(p => {
      if (!p) return p;
      if (gs.bonus) { if (p.lastBonus === gameId) { after = p.goblets | 0; return } counted = true; p.lastBonus = gameId; p.goblets = (p.goblets | 0) + gain; dailyAdd(p, { gob: gain }); after = p.goblets; return p }
      counted = false;
      if (p.lastGame === gameId || (p.paid && p.paid[gameId])) { after = p.goblets | 0; return }
      counted = true;
      p.paid = { ...(p.paid || {}), [gameId]: Date.now() };
      Object.keys(p.paid).sort((a, b) => p.paid[b] - p.paid[a]).slice(40).forEach(k => { delete p.paid[k] });
      p.games = (p.games | 0) + 1; p.lastGame = gameId;
      if (won) p.wins = (p.wins | 0) + 1;
      p.goblets = (p.goblets | 0) + gain;
      dailyAdd(p, { play: 1, win: won ? 1 : 0, gob: gain, game: THIS_GAME });
      { const pid = p.avatar && p.avatar.pet; lvUp = null;
        if (pid && pid !== 'none') { p.petxp = p.petxp || {}; const b0 = petLv(p.petxp[pid]); p.petxp[pid] = (p.petxp[pid] | 0) + 1; const b1 = petLv(p.petxp[pid]); p.avatar.plv = b1; if (b1 > b0 && (b1 === 2 || b1 === 4)) p.tickets = (p.tickets | 0) + (b1 === 2 ? 10 : 20); if (b1 > b0) lvUp = { pid, lv: b1 } } }
      p.lossStreak = won ? 0 : (p.lossStreak | 0) + 1;
      p.stat = p.stat || {};
      p.stat.def = (p.stat.def | 0) + Math.min(9, gs.def | 0);
      p.stat.nmax = Math.max(p.stat.nmax | 0, Math.min(9, gs.nmax | 0));
      if (!won && gs.cpuWin) p.stat.cpuLoss = (p.stat.cpuLoss | 0) + 1;
      got = checkAch(p, { clean: won && !(gs.bomb | 0), nmax: gs.nmax });
      after = p.goblets | 0; return p;
    });
    // 結果発表の演出中は待って、終わってから実績・ペットのレベルアップを出す
    if (counted && !gs.bonus) { finBusy = true; setTimeout(() => { if (finBusy && !finEl) finFlush() }, 60000) }
    const later = (fn, ms) => setTimeout(() => { if (finBusy) finWait.push(fn); else fn() }, ms);
    if (counted && got.length) later(() => showAch(got), 4400);
    if (counted && lvUp) later(() => setTimeout(() => showPetLv(lvUp), got.length ? 900 : 0), 4400);
    return { counted, goblets: after, unlocked: [], achievements: got.map(a => a.id) };
  }

  const rewardName = ([c, id]) => { const l = c === 'cloth' ? CLOTHES : c === 'back' ? BACKS : c === 'title' ? TITLES : c === 'pet' ? PETS : c === 'body' ? BODIES : c === 'color' ? COLORS : c === 'hat' ? HATS_ALL : c === 'acc' ? ACCS_ALL : c === 'fx' ? FXS : c === 'plate' ? PLATES : c === 'mat' ? MATS : c === 'cb' ? CBACKS : FACES_ALL; return { c: { cb: 'カード裏面', mat: 'プレイマット', plate: 'ネームプレート', fx: '顔プラス', title: '二つ名', pet: 'ペット', body: '体', color: '色', hat: '帽子', acc: 'アクセ', face: '目', cloth: '服', back: '背中' }[c], n: find(l, id).n } };
  // 実績で手に入れた物を、1個ずつポップアップで見せる
  const achQ = []; let achBusy = false;
  function showPetLv({ pid, lv }) {
    const av = { ...(profile ? profile.avatar : DEF_AV), pet: pid, plv: lv, paura: lv >= 3, pshiny: lv >= 5 }, nm = (PETS.find(x => x.id === pid) || {}).n || 'ペット';
    const o = document.createElement('div'); o.className = 'og ach';
    o.innerHTML = CSS + `<div class="box2" role="dialog" aria-label="ペットのレベルアップ"><p class="achk">PET LEVEL UP</p><h2 class="ot">${esc(nm)}が Lv.${lv} になった！</h2><div class="achpet"><div class="achpin">${avatar(av, 180, nm)}</div></div><p class="achg">${lv === 3 ? 'オーラを解放！着せかえのペット画面で ON/OFF できます' : lv === 5 ? '色違いを解放！着せかえのペット画面で原色と切り替えられます' : `ごほうびにガチャ券${lv === 2 ? 10 : 20}枚！`}</p>${lv < 5 ? `<p class="achp">あと${PET_LV[lv] - PET_LV[lv - 1]}ゲームで Lv.${lv + 1}（${PET_LV_N[lv + 1]}）</p>` : '<p class="achp">最高レベル！</p>'}<button type="button" class="ob" id="plOk">やったね</button></div>`;
    document.body.appendChild(o);
    let stop3 = null; const pin = o.querySelector('.achpin');
    if (pin && window.Avatar3D && Avatar3D.supported()) stop3 = Avatar3D.mount(pin, () => okAv(av), 180, { auto: false, yaw: .35, tapJump: false, focus: 'pet' });
    o.querySelector('#plOk').onclick = () => { stop3 && stop3(); o.remove() };
  }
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
        u.on('value', x => { const v = x.val() || {}; const g = v.goblets | 0, ow = v.owned || {}; data[id] = { ...data[id], name: String(v.name || '？').slice(0, 12), avatar: clampAv(v.avatar, ow), title: ownTitle(ow, v.title), goblets: g, wins: v.wins | 0, games: v.games | 0, petxp: (v.petxp && typeof v.petxp === 'object') ? v.petxp : {}, ach: ACHS.filter(a => v.ach && v.ach[a.id]).length, items: Object.keys(ow).length }; emit() });
        o.on('value', x => { data[id] = { ...data[id], online: !!x.val() }; emit() });
        subs2[id] = () => { u.off(); o.off() };
      }
      emit();
    });
    return () => { ref.off(); Object.values(subs2).forEach(f => f()) };
  }
  // フレンドのプロフィール：アバターを大きく出して、指で回して見られる
  function openFriend(getF) {
    const f0 = getF(); if (!f0) return; boxCss();
    putCss('fpCss', `.fpv .bx{width:min(420px,100%)}.fpv .ls{padding:0 14px 6px}.fpv .stage{position:relative;display:grid;place-items:center;margin:0 -14px;min-height:276px;padding-bottom:22px;background:radial-gradient(ellipse at 50% 46%,#3a3048,#1a161f 70%);touch-action:pan-y}.fpv .hintr{position:absolute;left:0;right:0;bottom:6px;text-align:center;font-size:12px;color:#a99c86;pointer-events:none}
.fpv .id{text-align:center;padding:12px 0 4px}.fpv .id small{display:block;color:#c9a45c;font-family:"Shippori Mincho B1",serif;font-size:14px}.fpv .id b{display:inline-block;margin:2px 0;font-size:22px;color:#f2e6cf}.fpv .id span.on{display:block;font-size:13px;color:#a99c86}.fpv .id span.on.y{color:#7fd18a}
.fpv dl{display:grid;grid-template-columns:repeat(3,1fr);gap:1px;margin:10px 0;background:#3a3226;border:1px solid #3a3226}.fpv dl div{background:#17141b;padding:8px 4px;text-align:center}.fpv dt{font-size:12px;color:#a99c86}.fpv dd{margin:2px 0 0;font-size:17px;font-weight:700;color:#f2dfae}
.fpv .wear{margin:0 0 8px;padding:0;list-style:none;display:flex;flex-wrap:wrap;gap:6px}.fpv .wear li{padding:4px 10px;border:1px solid #4a3d26;border-radius:99px;font-size:13px;color:#e6dac2}.fpv .wear small{color:#a99c86;margin-right:5px}.fpv h4{margin:10px 0 6px;font-size:13px;color:#a99c86;font-weight:700}`);
    const q = document.createElement('div'); q.className = 'mbox fpv';
    q.innerHTML = `<div class="bx" role="dialog" aria-modal="true" aria-label="${esc(f0.name)}のプロフィール"><div class="ls"><div class="stage"><div class="av"></div><span class="hintr">← スワイプで回せます →</span></div><div class="info"></div></div><div class="ft"><button type="button" class="x">とじる</button></div></div>`;
    const info = q.querySelector('.info'); let was = '';
    const W = [['color', '色'], ['hat', '帽子'], ['face', '目'], ['fx', '顔プラス'], ['cloth', '服'], ['back', '背中'], ['pet', 'ペット']];
    const draw = () => {
      const f = getF() || f0, k = JSON.stringify(f); if (k === was) return; was = k; const a = f.avatar || DEF_AV;
      const lv = a.pet && a.pet !== 'none' ? petLv((f.petxp || {})[a.pet]) : 0;
      info.innerHTML = `<div class="id"><small>${esc(titleOf(f.title))}</small><b>${plateHtml(a, f.name)}</b><span class="on${f.online ? ' y' : ''}">${f.online ? '● オンライン' : 'オフライン'}</span></div>
<dl><div><dt>ゴブレット</dt><dd>${f.goblets | 0}</dd></div><div><dt>戦績</dt><dd>${f.wins | 0}勝 / ${f.games | 0}戦</dd></div><div><dt>実績</dt><dd>${f.ach | 0} / ${ACHS.length}</dd></div></dl>
<h4>いまの着せかえ</h4><ul class="wear">${W.filter(([c]) => a[c] && a[c] !== 'none').map(([c, n]) => `<li><small>${n}</small>${esc(rewardName([c, a[c]]).n)}${c === 'pet' && lv > 1 ? ` Lv.${lv}` : ''}</li>`).join('')}</ul>`;
    };
    draw(); const iv = setInterval(draw, 700);
    document.body.appendChild(q);
    const stop = spin3d(q.querySelector('.av'), () => (getF() || f0).avatar || DEF_AV, 238, f0.name, { tapJump: true });
    const close = () => { clearInterval(iv); stop(); q.remove(); document.removeEventListener('keydown', key) }, key = e => { if (e.key === 'Escape') close() };
    document.addEventListener('keydown', key); q.querySelector('.x').onclick = close; q.addEventListener('click', e => { if (e.target === q) close() }); q.querySelector('.x').focus();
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

  // ---------- お知らせ・プレゼントボックス ----------
  // お知らせ：新しいものを上に足していく
  const NEWS = [
    { id: 'n78', d: '2026/12/29', t: '「雅の卓」に新しい景品が登場！', b: 'シーズン3.5に7種類を追加して、全22種類になりました。3種類目のレジェンドと、和のカード裏面6種類（金箔市松、錦鯉、月下の鶴、ほか3種類はひみつ）。はじめからいたレジェンド2種類も、墨と金の新しい絵に描きかえました。もう持っている人は、そのまま新しい絵になります。' },
    { id: 'n77', d: '2026/12/29', t: 'シーズン3.5「雅の卓」開幕！', b: '和のプレイマットだけが出るテーブル・コレクション第2弾。市松、青海波、金継ぎ、夜桜、錦鯉、大花火など全15種類。レジェンドは2種類、姿は手に入れてからのお楽しみ！ぜんぶ集めると二つ名「雅を極めし者」とガチャ券5枚。開幕記念のガチャ券20枚をプレゼントボックスに届けました。' },
    { id: 'n76', d: '2026/12/28', t: 'こねこばくはつに拡張パックが登場！', b: 'ロビーの「拡張パック」から、入れたいカードを1種類ずつ選べます。リバース、下から引く、やせいのねこ、照準アタック、別の未来、そして爆弾処理がきかない「こねこばくしゅく」の6種類。最初は「なし」なので、いままで通りにも遊べます。' },
    { id: 'n75', d: '2026/12/25', t: 'シーズン3「天光の聖域」開幕！', b: '光がテーマの新ガチャが登場。全41種類！熾天使の六翼、一角獣、不死鳥、聖騎士の鎧、バラ窓のプレイマットなど。レジェンドは2種類、そのうち1つは新しい体のアバター！姿は手に入れてからのお楽しみ。ぜんぶ集めると二つ名「暁を呼ぶ者」とガチャ券5枚。開幕記念のガチャ券30枚をプレゼントボックスに届けました。アバターの絵も、全体的にくっきり高精細になりました。' },
    { id: 'n74', d: '2026/12/25', t: 'カードが本物の紙みたいにしなるようになりました', b: '山札のカードは、手前からめくれて、しなりながら引き抜かれます。出すときは指でしならせて、はじいて、場にぺたっと落ちます。ラブレター・こねこばくはつ・UNOの山札は、指でつまんで引っぱって引くこともできます（いままで通りタップでもOK）。' },
    { id: 'n73', d: '2026/12/24', t: 'カードの動きがわかりやすくなりました', b: '山札から引くとき、カードを出す・捨てるときに、カードが飛ぶ演出が全ゲームに入りました。だれが何をしたかも表示されます。人間が全員抜けてCPUだけになったら、結果まで自動でスキップします。ラブレターの「あなたの番！」が2回出るのも直しました。' },
    { id: 'n71', d: '2026/12/24', t: 'シーズン2「常闇の城」開幕！', b: 'ダークな新ガチャが登場。全30種類、レジェンドは2種類！帽子・服・背中・ペット・プレート・プレイマット・カードの裏面まで入っています。ぜんぶ集めると二つ名「深淵歩き」とガチャ券5枚。開幕記念のガチャ券30枚をプレゼントボックスに届けました。' },
    { id: 'n70', d: '2026/12/24', t: 'フレンドのアバターが見られるようになりました', b: 'プロフィールの「盟友（フレンド）」で名前を押すと、フレンドのアバターを大きく表示して、指で回して見られます。二つ名・ゴブレット・戦績・いまの着せかえも確認できます。' },
    { id: 'n69', d: '2026/12/24', t: '演出の順番とテンポを改善', b: '1手ずつ、2秒くらいの間をあけて進むようになりました。カードの勝負結果を見せてから、盤面と結果発表が変わります。ラブレターでは、最後のラウンドの勝利ボーナスと1位のごほうびが重なってもらえていたので、最後は順位のごほうびだけになりました。' },
    { id: 'n68', d: '2026/12/22', t: 'ゴブレットの二重獲得を修正', b: '終わった部屋を開き直すと、前の試合の結果発表がもう一度流れて、ゴブレットを二重にもらえてしまうことがある不具合を直しました。開き直したときは「前回の結果」とだけ表示されます。' },
    { id: 'n67', d: '2026/12/22', t: 'ホーム画面に追加できるようになりました', b: 'トップページの「アプリみたいに使う」から、masakingameをスマホのホーム画面に追加できます。アイコンから全画面で起動できて、新しいバージョンが出たときは画面の下でお知らせします。最初に開いたときは、もう一度ログインが必要なことがあります。' },
    { id: 'n66', d: '2026/12/22', t: 'ペット育成リニューアル：オーラと色違い', b: 'ペットのレベルアップで、Lv.3「オーラ」・Lv.5「色違い」が解放されるようになりました（足元の輪はなくなりました）。着せかえのペット画面で、オーラのON/OFFと、原色・色違いの切り替えができます。Lv.2でガチャ券10枚、Lv.4でガチャ券20枚のごほうび！' },
    { id: 'n64', d: '2026/12/22', t: 'シーズン1.5「テーブル・コレクション」開幕！', b: 'プレイマット10種とカードの裏面10種だけが出る特別ガチャが登場（通常ガチャからは出なくなりました）。全20種類コンプで二つ名「テーブルの支配者」とガチャ券5枚！ゲームの終わりは「GAME SET!」→順位発表→ゴブレット配布の流れになりました。' },
    { id: 'n63', d: '2026/12/21', t: 'ペット育成＆カード裏面デザイン', b: 'ペットを連れてゲームで遊ぶとレベルアップ！Lv.5まで、足元の輪がブロンズ→シルバー→ゴールド→きらきらに。カードの裏面もゲームごとに着せ替えられるようになりました。プレイマットは画面全体を覆う枠付きに。' },
    { id: 'n59', d: '2026/12/20', t: 'プレイマット登場！', b: 'ゲームの盤面を好きなマットに変えられるようになりました（自分の画面だけ）。木目・畳・ボルダリングウォール・レジェンドの「銀河」など全10種類、通常ガチャで出ます。ゲーム中の左上のボタンから切りかえてね。' },
    { id: 'n57', d: '2026/12/20', t: '🎄 クリスマス限定ガチャ開催！', b: '12/25 23:59まで。サンタ帽・ミニツリー・レジェンド「オーロラ」など全15種類。ぜんぶ集めると二つ名「聖夜のコンプリーター」とガチャ券5枚がもらえます！' },
    { id: 'n56', d: '2026/12/20', t: 'デイリーミッションとスタンプ登場！', b: '毎日3つのミッションをクリアするとガチャ券がもらえます（全部クリアでボーナスも）。ゲーム中は左上の吹き出しボタンからスタンプを送れます。' },
    { id: 'n55', d: '2026/12/20', t: 'ガチャ券30枚プレゼント！', b: 'さくや、テストプレイありがとう！みんなにガチャ券30枚を配りました。プレゼントボックスから受け取ってね。あわせて、ドカン！ねこの「いいね」は相手の手札から引く形に、爆弾は5枚目まで戻す場所を選べるようになりました。' },
    { id: 'n52', d: '2026/12/16', t: 'ガチャがパワーアップ！', b: 'カプセルが1個ずつ自動で開くようになりました。ダブりはポイントに変わります（使い道は近日公開）。着せかえはガチャ限定に。' },
    { id: 'n51', d: '2026/12/16', t: 'UNO・ラブレターのルール変更', b: 'UNOは同じ数字・記号をまとめて出せるように、UNO宣言はなしに。ラブレターは元祖16枚版になり、ラウンドごとにゴブレットがもらえます。' },
    { id: 'n40', d: '2026/12/15', t: '新しいゲームが8つ登場！', b: 'ラブレター・犯人は踊る・ハゲタカの餌食・UNO・大富豪・テキサスホールデム・ニムト・人生ゲーム。' }
  ];
  // プレゼント：r の中身を受け取れる。legacy は前に自動で配った印（あれば受け取り済み）
  const GIFTS = [
    { id: 's35-release', t: 'シーズン3.5「雅の卓」開幕記念！', b: '和のテーブル・コレクション「雅の卓」の開幕を記念して、みんなにガチャ券を20枚プレゼント！', r: { tickets: 20 } },
    { id: 's3-release', t: 'シーズン3「天光の聖域」開幕記念！', b: '新しいガチャ「天光の聖域」の開幕を記念して、みんなにガチャ券を30枚プレゼント！', r: { tickets: 30 } },
    { id: 's2-release', t: 'シーズン2「常闇の城」開幕記念！', b: '新しいガチャ「常闇の城」の開幕を記念して、みんなにガチャ券を30枚プレゼント！', r: { tickets: 30 } },
    { id: 'table-release', t: 'テーブル・コレクション リリース記念！', b: 'シーズン1.5「テーブル・コレクション」の開幕を記念して、みんなにガチャ券をプレゼント！', r: { tickets: 20 } },
    { id: 'sakuya-test', t: 'さくやテストプレイありがとう！', b: 'テストプレイへの感謝をこめて、みんなにガチャ券をプレゼント！', r: { tickets: 30 } },
    { id: 'welcome', t: 'はじめましてプレゼント', b: 'ようこそ、masakingameへ。ガチャを回してみよう', r: { tickets: 20 }, legacy: 'tk1' }
  ];
  const giftDone = g => !!(profile && (profile.gifts[g.id] || (g.legacy && profile[g.legacy])));
  const giftsLeft = () => GIFTS.filter(g => !giftDone(g) && (!g.until || Date.now() < g.until));
  const newsSeen = () => { try { return JSON.parse(localStorage.getItem('mk_news_seen') || '[]') } catch (e) { return [] } };
  const newsUnread = () => { const s = newsSeen(); return NEWS.filter(n => !s.includes(n.id)).length };
  const rewText = r => [r.tickets ? `ガチャ券×${r.tickets}` : '', r.goblets ? `ゴブレット×${r.goblets}` : ''].filter(Boolean).join('・');
  const TK_ICON = '<svg viewBox="0 0 36 22" width="30" height="19" style="vertical-align:middle"><path d="M3 1h30a2 2 0 0 1 2 2v5a3 3 0 0 0 0 6v5a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2v-5a3 3 0 0 0 0-6V3a2 2 0 0 1 2-2z" fill="#e7b84a" stroke="#6b4a10" stroke-width=".8"/><path d="M25 3.5v15" stroke="#7a5212" stroke-width=".9" stroke-dasharray="1.6 1.4"/><path d="M13.2 6.2l1.4 2.9 3.2.4-2.3 2.2.6 3.1-2.9-1.5-2.9 1.5.6-3.1-2.3-2.2 3.2-.4z" fill="#fff3c4" stroke="#8a5e14" stroke-width=".6"/></svg>';
  function boxCss() {
    putCss('mboxCss', `.mbox{position:fixed;inset:0;z-index:110;display:grid;place-items:center;padding:16px;background:rgb(6 5 8/.78);animation:bqIn .15s ease-out}
.mbox .bx{width:min(420px,100%);max-height:86vh;display:flex;flex-direction:column;background:linear-gradient(180deg,#24202a,#16141a);border:1px solid #c9a45c;box-shadow:inset 0 0 0 4px #0f0e12,inset 0 0 0 5px rgb(201 164 92/.3),0 20px 50px rgb(0 0 0/.7);color:#e9dfc8;font-family:"Zen Kaku Gothic New",system-ui,sans-serif}
.mbox h3{margin:0;padding:16px 18px 10px;font-family:"Shippori Mincho B1",serif;font-size:20px;color:#f2dfae;letter-spacing:.12em;text-align:center;border-bottom:1px solid #3a3226}
.mbox .ls{overflow:auto;padding:8px 14px;flex:0 1 auto}.mbox .em{color:#a99c86;text-align:center;padding:30px 0}
.mbox .nw{padding:12px 4px;border-bottom:1px solid #2a241c}.mbox .nw:last-child{border:0}.mbox .nw small{color:#a99c86;font-size:12px}.mbox .nw b{display:block;color:#f2dfae;margin:2px 0 4px;font-size:16px}.mbox .nw p{margin:0;font-size:14px;line-height:1.6}
.mbox .nw .new{display:inline-block;margin-left:6px;padding:0 6px;background:#c0392b;color:#fff;font-size:10px;font-weight:700;vertical-align:1px}
.mbox .gf{display:flex;gap:12px;align-items:center;padding:12px 4px;border-bottom:1px solid #2a241c}.mbox .gf:last-child{border:0}
.mbox .gf .gi{flex:none;width:52px;height:52px;display:grid;place-items:center;border:1px solid #6b5530;background:radial-gradient(circle,#3a2e1a,#16141a)}
.mbox .gf>div{flex:1;min-width:0}.mbox .gf b{display:block;color:#f2dfae}.mbox .gf small{display:block;color:#a99c86;font-size:12px}.mbox .gf .rw{color:#f2c75a;font-size:14px;font-weight:700}
.mbox .gf button{flex:none;min-height:40px;padding:0 14px;background:linear-gradient(#7d2222,#6e1b1b);border:1px solid #c9a45c;color:#f2e6cf;font:inherit;font-weight:700;cursor:pointer}
.mbox .gf button:disabled{background:#141217;border-color:#4a3d26;color:#8a7e6a;cursor:default}.mbox .gf.done{opacity:.45}.mbox .gf.done button{background:#141217;border-color:#4a3d26;color:#8a7e6a}
.mbox .ft{display:grid;gap:8px;padding:12px 14px 14px;border-top:1px solid #3a3226}.mbox .ft button{min-height:46px;font:inherit;font-weight:700;letter-spacing:.1em;cursor:pointer}
.mbox .ft .all{background:linear-gradient(#c9a45c,#8a6a2a);border:1px solid #f2dfae;color:#1a1208}.mbox .ft .x{background:#141217;border:1px solid #4a3d26;color:#b9ad97}
.mbox .msg{min-height:18px;text-align:center;color:#f2c75a;font-size:14px}
.mbox .mhint{margin:4px 2px 6px;color:#a99c86;font-size:12px}.mbox .mis .gi .ck{color:#7fe09a;font-size:26px}.mbox .mis .gi .pr{color:#f2dfae;font-size:15px;font-family:"Cinzel",serif}
.mbox .bar{display:block;height:5px;margin:4px 0 2px;background:#2a241c;border-radius:3px;overflow:hidden}.mbox .bar i{display:block;height:100%;background:linear-gradient(90deg,#c9a45c,#f2dfae)}.mbox .mis.all{border-top:1px dashed #4a3d26}
@keyframes bqIn{from{opacity:0}}`);
  }
  const boxListeners = new Set();
  const boxChanged = () => boxListeners.forEach(f => { try { f() } catch (e) { } });
  function openNews() {
    boxCss(); const seen = newsSeen(), q = document.createElement('div'); q.className = 'mbox';
    q.innerHTML = `<div class="bx" role="dialog" aria-modal="true"><h3>お知らせ</h3><div class="ls">${NEWS.length ? NEWS.map(n => `<div class="nw"><small>${esc(n.d)}</small>${seen.includes(n.id) ? '' : '<span class="new">NEW</span>'}<b>${esc(n.t)}</b><p>${esc(n.b)}</p></div>`).join('') : '<p class="em">お知らせはありません</p>'}</div><div class="ft"><button type="button" class="x">とじる</button></div></div>`;
    try { localStorage.setItem('mk_news_seen', JSON.stringify(NEWS.map(n => n.id))) } catch (e) { }
    q.querySelector('.x').onclick = () => q.remove(); q.addEventListener('click', e => { if (e.target === q) q.remove() });
    document.body.appendChild(q); boxChanged();
  }
  async function claimGifts(list) {
    if (!profile || !uid || !list.length) return 0; let got = 0;
    await db.ref('users/' + uid).transaction(p => {
      if (!p) return p; got = 0; p.gifts = p.gifts || {};
      list.forEach(g => { if (p.gifts[g.id] || (g.legacy && p[g.legacy])) return; p.gifts[g.id] = true; got++;
        if (g.r.tickets) p.tickets = (p.tickets | 0) + g.r.tickets; if (g.r.goblets) p.goblets = (p.goblets | 0) + g.r.goblets });
      return got ? p : undefined;
    });
    return got;
  }
  function openGifts() {
    boxCss(); const q = document.createElement('div'); q.className = 'mbox';
    const draw = () => {
      const left = giftsLeft(), shown = GIFTS.filter(g => !g.until || Date.now() < g.until);
      q.innerHTML = `<div class="bx" role="dialog" aria-modal="true"><h3>プレゼント</h3><div class="ls">${shown.length ? shown.map(g => `<div class="gf${giftDone(g) ? ' done' : ''}"><span class="gi">${g.r.tickets ? TK_ICON : GOBLET}</span><div><b>${esc(g.t)}</b><span class="rw">${rewText(g.r)}</span><small>${esc(g.b)}</small></div><button type="button" data-g="${g.id}" ${giftDone(g) ? 'disabled' : ''}>${giftDone(g) ? '受取済み' : '受け取る'}</button></div>`).join('') : '<p class="em">プレゼントはありません</p>'}</div><div class="ft"><p class="msg" id="gfMsg"></p>${left.length > 1 ? '<button type="button" class="all">まとめて受け取る</button>' : ''}<button type="button" class="x">とじる</button></div></div>`;
      const take = async ls => { const n = await claimGifts(ls).catch(() => 0); const m = q.querySelector('#gfMsg'); if (m) m.textContent = n ? `${rewText(ls.reduce((a, g) => ({ tickets: (a.tickets | 0) + (g.r.tickets | 0), goblets: (a.goblets | 0) + (g.r.goblets | 0) }), {}))} を受け取った！` : '受け取れませんでした'; setTimeout(() => { draw(); const m2 = q.querySelector('#gfMsg'); if (m2 && n) m2.textContent = '受け取りました！'; boxChanged() }, 600) };
      q.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { const g = GIFTS.find(x => x.id === b.dataset.g); if (g) take([g]) });
      const al = q.querySelector('.all'); if (al) al.onclick = () => take(giftsLeft());
      q.querySelector('.x').onclick = () => q.remove();
    };
    q.addEventListener('click', e => { if (e.target === q) q.remove() });
    document.body.appendChild(q); draw();
  }
  const boxCounts = () => ({ news: newsUnread(), gifts: profile ? giftsLeft().length : 0, missions: profile ? missionState().claimable : 0 });
  const onBox = f => { boxListeners.add(f); f(); return () => boxListeners.delete(f) };

  // ---------- デイリーミッション ----------
  const GAME_NAMES = { dokan: 'こねこばくはつ', letter: 'ラブレター', hannin: '犯人は踊る', hagetaka: 'ハゲタカの餌食', lastone: 'UNO', daifugo: '大富豪', holdem: 'テキサスホールデム', nimmt: 'ニムト', life: '人生ゲーム' };
  const THIS_GAME = (location.pathname.split('/').pop() || '').replace(/\.html$/, '');
  const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // 日本時間の日付（0時に切り替わる）
  function dailyAdd(p, x) {
    const d = today(); if (!p.daily || p.daily.d !== d) p.daily = { d, plays: 0, wins: 0, gob: 0, g: {}, got: {} };
    const q = p.daily; q.g = q.g || {}; q.got = q.got || {};
    q.plays = (q.plays | 0) + (x.play | 0); q.wins = (q.wins | 0) + (x.win | 0); q.gob = (q.gob | 0) + (x.gob | 0);
    if (x.game && GAME_NAMES[x.game]) q.g[x.game] = (q.g[x.game] | 0) + 1;
  }
  function missionsFor(d) {
    let h = 0; for (const c of d) h = (h * 31 + c.charCodeAt(0)) >>> 0; const r = () => (h = (h * 1103515245 + 12345) >>> 0) / 4294967296;
    const A = [{ id: 'p1', t: 'ゲームを1回遊ぶ', n: 1, v: q => q.plays }, { id: 'p3', t: 'ゲームを3回遊ぶ', n: 3, v: q => q.plays }];
    const B = [{ id: 'w1', t: '1回1位になる', n: 1, v: q => q.wins }, { id: 'two', t: '2種類のゲームを遊ぶ', n: 2, v: q => Object.keys(q.g || {}).length }, { id: 'gob8', t: 'ゴブレットを8個集める', n: 8, v: q => q.gob }];
    const gs = Object.keys(GAME_NAMES), gk = gs[Math.floor(r() * gs.length)];
    return [A[Math.floor(r() * A.length)], B[Math.floor(r() * B.length)], { id: 'g_' + gk, t: `${GAME_NAMES[gk]}を1回遊ぶ`, n: 1, v: q => (q.g || {})[gk] | 0 }];
  }
  const MIS_REW = 1, MIS_ALL = 2; // 1つクリアでガチャ券1枚、全部クリアでさらに2枚
  const dailyOf = () => { const q = profile && profile.daily; return q && q.d === today() ? q : { d: today(), plays: 0, wins: 0, gob: 0, g: {}, got: {} } };
  function missionState() {
    const q = dailyOf(), ms = missionsFor(today()).map(m => ({ ...m, cur: Math.min(m.n, m.v(q) | 0), got: !!(q.got || {})[m.id] }));
    ms.forEach(m => m.done = m.cur >= m.n); const allDone = ms.every(m => m.done), allGot = !!(q.got || {}).all;
    return { ms, allDone, allGot, claimable: ms.filter(m => m.done && !m.got).length + (allDone && !allGot ? 1 : 0) };
  }
  async function claimMission(id) {
    const d = today(), ms = missionsFor(d); let got = 0;
    await db.ref('users/' + uid).transaction(p => {
      if (!p) return p; got = 0; if (!p.daily || p.daily.d !== d) return; const q = p.daily; q.got = q.got || {};
      const take = m => { if (q.got[m.id] || (m.v(q) | 0) < m.n) return; q.got[m.id] = true; got += MIS_REW };
      if (id === '*') ms.forEach(take); else { const m = ms.find(x => x.id === id); if (m) take(m) }
      if ((id === '*' || id === 'all') && !q.got.all && ms.every(m => (m.v(q) | 0) >= m.n)) { q.got.all = true; got += MIS_ALL }
      if (!got) return; p.tickets = (p.tickets | 0) + got; return p;
    });
    return got;
  }
  function openMissions() {
    boxCss(); const q = document.createElement('div'); q.className = 'mbox';
    const draw = msg => {
      const st = missionState();
      q.innerHTML = `<div class="bx" role="dialog" aria-modal="true"><h3>デイリーミッション</h3><div class="ls"><p class="mhint">毎日0時に入れかわります。クリアするとガチャ券がもらえます。</p>${st.ms.map(m => `<div class="gf mis${m.got ? ' done' : ''}"><span class="gi">${m.done ? '<b class="ck">✓</b>' : `<b class="pr">${m.cur}/${m.n}</b>`}</span><div><b>${esc(m.t)}</b><span class="rw">ガチャ券×${MIS_REW}</span><span class="bar"><i style="width:${m.cur / m.n * 100}%"></i></span></div><button type="button" data-m="${m.id}" ${m.done && !m.got ? '' : 'disabled'}>${m.got ? '受取済み' : m.done ? '受け取る' : 'まだ'}</button></div>`).join('')}
      <div class="gf mis all${st.allGot ? ' done' : ''}"><span class="gi">${TK_ICON}</span><div><b>3つ全部クリア</b><span class="rw">ボーナス ガチャ券×${MIS_ALL}</span></div><button type="button" data-m="all" ${st.allDone && !st.allGot ? '' : 'disabled'}>${st.allGot ? '受取済み' : st.allDone ? '受け取る' : 'まだ'}</button></div></div>
      <div class="ft"><p class="msg">${msg || ''}</p>${st.claimable > 1 ? '<button type="button" class="all">まとめて受け取る</button>' : ''}<button type="button" class="x">とじる</button></div></div>`;
      const take = async id => { const n = await claimMission(id).catch(() => 0); setTimeout(() => { draw(n ? `ガチャ券×${n} を受け取った！` : '受け取れませんでした'); boxChanged() }, 500) };
      q.querySelectorAll('[data-m]').forEach(b => b.onclick = () => take(b.dataset.m));
      const al = q.querySelector('.all'); if (al) al.onclick = () => take('*');
      q.querySelector('.x').onclick = () => q.remove();
    };
    q.addEventListener('click', e => { if (e.target === q) q.remove() });
    document.body.appendChild(q); draw();
  }


  // ---------- プレイマットの切りかえ（自分の画面だけ） ----------
  function matInit() {
    const felt = document.getElementById('felt'); if (!felt || !GAME_NAMES[THIS_GAME] || THIS_GAME === 'life') return;
    putCss('cbCss', CB_CSS); putCss('matCss', MAT_CSS + MAT_FULL_CSS + `.matbtn{position:fixed;z-index:40;left:58px;top:calc(58px + env(safe-area-inset-top));width:42px;height:42px;border-radius:50%;border:2px solid #ffcf3f;background:rgb(20 16 40/.75);color:#ffcf3f;display:grid;place-items:center;cursor:pointer;padding:0;box-shadow:0 3px 10px rgb(0 0 0/.5)}.matbtn svg{width:24px;height:24px}
.matpal{position:fixed;z-index:41;left:8px;right:8px;top:calc(106px + env(safe-area-inset-top));max-width:420px;max-height:calc(100vh - 130px);overflow-y:auto;padding:10px;border-radius:14px;background:rgb(20 16 40/.95);border:1px solid rgb(255 207 63/.5);box-shadow:0 8px 24px rgb(0 0 0/.6);color:#f2dfae;font:700 13px "M PLUS Rounded 1c",system-ui,sans-serif}
.matpal .ml{display:grid;grid-template-columns:repeat(auto-fill,minmax(86px,1fr));gap:8px;margin-top:8px}.matpal button{display:grid;justify-items:center;gap:4px;padding:6px 4px;border-radius:10px;border:2px solid transparent;background:rgb(255 255 255/.06);color:#f2dfae;font:700 11px "M PLUS Rounded 1c",system-ui,sans-serif;cursor:pointer}.matpal button[aria-pressed=true]{border-color:#ffcf3f}.matpal small{display:block;opacity:.7;font-weight:400;margin-top:6px}`);
    const apply = () => { const id = (profile && profile.mats && profile.mats[THIS_GAME]) || 'none'; const own = id === 'none' || (profile && profile.owned && profile.owned['mat:' + id]);
      const gm = document.getElementById('game') || felt.parentElement;
      MATS.forEach(m => { felt.classList.remove('mat-' + m.id); gm.classList.remove('gm-' + m.id) });
      const on = own && id !== 'none' && MAT_FRAME[id]; gm.classList.toggle('matfull', !!on); if (on) gm.classList.add('gm-' + id);
      const cb = (profile && profile.cbs && profile.cbs[THIS_GAME]) || 'none', cbOwn = cb !== 'none' && profile && profile.owned && profile.owned['cb:' + cb];
      CBACKS.forEach(x => gm.classList.remove('cb-' + x.id)); if (cbOwn) gm.classList.add('cb-' + cb) };
    subs.add(apply); apply();
    if (document.querySelector('.matbtn')) return;
    const b = document.createElement('button'); b.className = 'matbtn'; b.type = 'button'; b.setAttribute('aria-label', 'プレイマット');
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="13" rx="10" ry="6.5" fill="currentColor" fill-opacity=".25"/><ellipse cx="12" cy="13" rx="6" ry="3.5"/></svg>';
    document.body.appendChild(b);
    b.onclick = () => { const o = document.querySelector('.matpal'); if (o) { o.remove(); return }
      const cur = (profile && profile.mats && profile.mats[THIS_GAME]) || 'none', own = profile && profile.owned || {};
      const list = MATS.filter(m => m.id === 'none' || own['mat:' + m.id]), cbl = CBACKS.filter(m => m.id === 'none' || own['cb:' + m.id]), ccb = (profile && profile.cbs && profile.cbs[THIS_GAME]) || 'none';
      const p = document.createElement('div'); p.className = 'matpal';
      p.innerHTML = `プレイマット（${esc(GAME_NAMES[THIS_GAME])}）<div class="ml">${list.map(m => `<button type="button" data-m="${m.id}" aria-pressed="${m.id === cur}"><span class="matpv ${m.id === 'none' ? '' : 'mat-' + m.id}"></span>${esc(m.n)}</button>`).join('')}</div>
<p style="margin:12px 0 0">カードの裏面</p><div class="ml">${cbl.map(m => `<button type="button" data-cb="${m.id}" aria-pressed="${m.id === ccb}"><span class="cbpv ${m.id === 'none' ? '' : 'cb-' + m.id}"></span>${esc(m.n)}</button>`).join('')}</div><small>${list.length < 2 && cbl.length < 2 ? 'マットと裏面はガチャで手に入ります。' : '自分の画面だけ変わります。ゲームごとに選べます。'}</small>`;
      document.body.appendChild(p);
      p.onclick = e => { const y = e.target.closest('[data-cb]'); if (y && uid) { db.ref('users/' + uid + '/cbs/' + THIS_GAME).set(y.dataset.cb).catch(() => { }); if (profile) profile.cbs = { ...(profile.cbs || {}), [THIS_GAME]: y.dataset.cb }; apply(); p.remove(); return }
        const x = e.target.closest('[data-m]'); if (!x || !uid) return; db.ref('users/' + uid + '/mats/' + THIS_GAME).set(x.dataset.m).catch(() => { }); if (profile) { profile.mats = { ...(profile.mats || {}), [THIS_GAME]: x.dataset.m } } apply(); p.remove() } };
    document.addEventListener('click', e => { const p = document.querySelector('.matpal'); if (p && !e.target.closest('.matpal,.matbtn')) p.remove() });
  }
  // ---------- ゲーム中のスタンプ ----------
  const STAMPS = [['nice', 'ナイス！', '#2ecc71'], ['yarareta', 'やられた…', '#8e6cff'], ['onegai', 'おねがい！', '#ff9f43'], ['abunai', 'あぶない！', '#e74c3c'], ['arigato', 'ありがとう', '#ff6b9a'], ['gomen', 'ごめん！', '#3fa7e0'], ['majika', 'まじか！', '#e0b400'], ['gg', 'GG', '#c9a45c']];
  let stRef = null, stSeen = '', stLast = 0;
  function stampRoom(key) {
    if (!db || !key) return; if (stRef) stRef.off(); try { matInit() } catch (e) { }
    putCss('stampCss', `.stbtn{position:fixed;z-index:40;left:8px;top:calc(58px + env(safe-area-inset-top));width:42px;height:42px;border-radius:50%;border:2px solid #ffcf3f;background:rgb(20 16 40/.75);color:#ffcf3f;display:grid;place-items:center;cursor:pointer;padding:0;box-shadow:0 3px 10px rgb(0 0 0/.5)}
.stbtn svg{width:24px;height:24px}.stpal{position:fixed;z-index:41;left:8px;top:calc(106px + env(safe-area-inset-top));display:grid;grid-template-columns:repeat(4,auto);gap:6px;padding:8px;border-radius:14px;background:rgb(20 16 40/.94);border:1px solid rgb(255 207 63/.5);box-shadow:0 8px 24px rgb(0 0 0/.6)}
.stpal button{padding:8px 10px;border-radius:99px;border:0;font:800 13px "M PLUS Rounded 1c",system-ui,sans-serif;color:#fff;background:var(--k);cursor:pointer;white-space:nowrap;box-shadow:inset 0 -3px 0 rgb(0 0 0/.25)}
.stfeed{position:fixed;z-index:42;left:50%;top:calc(60px + env(safe-area-inset-top));translate:-50% 0;display:grid;gap:6px;pointer-events:none;justify-items:center}
.stmsg{display:flex;align-items:center;gap:6px;padding:4px 12px 4px 4px;border-radius:99px;background:rgb(255 255 255/.95);box-shadow:0 4px 14px rgb(0 0 0/.45);animation:stIn .35s cubic-bezier(.2,1.6,.4,1) both,stOut .4s ease-in 2.4s forwards;font:800 13px "M PLUS Rounded 1c",system-ui,sans-serif;color:#1d1a2e}
.stmsg .who{max-width:90px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;opacity:.7}.stmsg .ss{padding:3px 10px;border-radius:99px;color:#fff;background:var(--k);font-size:15px}
@keyframes stIn{from{transform:scale(.3) translateY(-10px);opacity:0}}@keyframes stOut{to{opacity:0;transform:translateY(-10px)}}`);
    if (!document.querySelector('.stbtn')) {
      const b = document.createElement('button'); b.className = 'stbtn'; b.type = 'button'; b.setAttribute('aria-label', 'スタンプ');
      b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 5h16v11H9l-5 4z" fill="currentColor" fill-opacity=".2"/><circle cx="9" cy="10.5" r="1" fill="currentColor"/><circle cx="15" cy="10.5" r="1" fill="currentColor"/></svg>';
      const feed = document.createElement('div'); feed.className = 'stfeed'; document.body.append(b, feed);
      b.onclick = () => { const o = document.querySelector('.stpal'); if (o) { o.remove(); return } const pal = document.createElement('div'); pal.className = 'stpal';
        pal.innerHTML = STAMPS.map(([id, t, k]) => `<button type="button" data-s="${id}" style="--k:${k}">${t}</button>`).join(''); document.body.appendChild(pal);
        pal.onclick = e => { const x = e.target.closest('[data-s]'); if (!x || !stRef || Date.now() - stLast < 1500) return; stLast = Date.now(); pal.remove();
          stRef.set({ id: 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), by: uid, n: profile ? profile.name : '', s: x.dataset.s, t: Date.now() }).catch(() => { }) } };
      document.addEventListener('click', e => { const pal = document.querySelector('.stpal'); if (pal && !e.target.closest('.stpal,.stbtn')) pal.remove() });
    }
    stRef = db.ref('stamps/' + key); const since = Date.now() - 5000;
    stRef.on('value', s => { const v = s.val(); if (!v || v.id === stSeen || (Number(v.t) || 0) < since) return; stSeen = v.id; const st = STAMPS.find(x => x[0] === v.s); if (!st) return;
      const feed = document.querySelector('.stfeed'); if (!feed) return; const m = document.createElement('div'); m.className = 'stmsg';
      m.innerHTML = `<span class="who">${v.by === uid ? 'あなた' : esc(v.n || '')}</span><span class="ss" style="--k:${st[2]}">${st[1]}</span>`; feed.appendChild(m); setTimeout(() => m.remove(), 3000);
      while (feed.children.length > 3) feed.firstChild.remove() });
  }
  // 購入の確認ポップアップ
  function askBuy(name, cost) {
    putCss('buyCss', `.buyq{position:fixed;inset:0;z-index:120;display:grid;place-items:center;padding:20px;background:rgb(6 5 8/.72);animation:bqIn .15s ease-out}
.buyq .bx{width:min(320px,100%);padding:22px 18px 18px;text-align:center;background:linear-gradient(180deg,#24202a,#16141a);border:1px solid #c9a45c;box-shadow:inset 0 0 0 4px #0f0e12,inset 0 0 0 5px rgb(201 164 92/.3),0 20px 50px rgb(0 0 0/.7);color:#e9dfc8;font-family:"Zen Kaku Gothic New",system-ui,sans-serif}
.buyq h4{margin:0 0 6px;font-family:"Shippori Mincho B1",serif;font-size:19px;color:#f2dfae;letter-spacing:.08em}
.buyq p{margin:0 0 4px;font-size:15px;line-height:1.6}.buyq .cost{display:inline-flex;align-items:center;gap:6px;margin:8px 0 4px;font-family:"Cinzel",serif;font-size:20px;color:#f2c75a}.buyq .cost .ogob{width:22px;height:22px}
.buyq small{display:block;color:#a99c86;font-size:12px;margin-bottom:14px}
.buyq .row{display:grid;grid-template-columns:1fr 1fr;gap:10px}.buyq button{min-height:46px;font:inherit;font-weight:700;letter-spacing:.12em;cursor:pointer;border-radius:0}
.buyq .no{background:#141217;border:1px solid #4a3d26;color:#b9ad97}.buyq .yes{background:linear-gradient(#7d2222,#6e1b1b);border:1px solid #c9a45c;color:#f2e6cf;box-shadow:inset 0 0 0 2px #3a0d0d}
@keyframes bqIn{from{opacity:0}}`);
    return new Promise(res => {
      const q = document.createElement('div'); q.className = 'buyq'; q.setAttribute('role', 'dialog'); q.setAttribute('aria-modal', 'true');
      const left = profile ? profile.goblets - cost : 0;
      q.innerHTML = `<div class="bx"><h4>購入しますか？</h4><p>「${esc(name)}」</p><div class="cost">${GOBLET}×${cost}</div><small>買ったあとの残り：${GOBLET.replace('class="', 'style="width:14px;height:14px;vertical-align:-2px" class="')} ${left}</small><div class="row"><button type="button" class="no">やめる</button><button type="button" class="yes">購入する</button></div></div>`;
      const end = v => { q.remove(); res(v) };
      q.querySelector('.no').onclick = () => end(false); q.querySelector('.yes').onclick = () => end(true);
      q.addEventListener('click', e => { if (e.target === q) end(false) });
      document.body.appendChild(q); q.querySelector('.yes').focus();
    });
  }
  function openWardrobe() {
    if (!profile) return;
    let av = { ...profile.avatar, plv: petLv(petXp(profile.avatar.pet)) }; { const l0 = av.plv, f0 = petFx(av.pet); av.paura = l0 >= 3 && !!f0.a; av.pshiny = l0 >= 5 && !!f0.s } let tab = 'body', name = profile.name, title = profile.title;
    const d = overlay(`<div class="box2"><div style="display:flex;justify-content:space-between;align-items:center"><h2>着せかえ</h2><span class="gb" id="wG"></span></div>
<p class="ttl" id="wTitle"></p><div class="prev" id="wPrev" aria-label="スワイプで回せます"></div><p style="text-align:center;margin-top:-6px">← スワイプでくるっと回せます →</p><input id="wName" maxlength="12" placeholder="なまえ" value="${esc(name)}"><div class="wpl" id="wPl"></div>
<div class="tabs"><button type="button" data-t="body" aria-pressed="true">体</button><button type="button" data-t="color" aria-pressed="false">色</button><button type="button" data-t="face" aria-pressed="false">顔</button><button type="button" data-t="fx" aria-pressed="false">顔＋</button><button type="button" data-t="hat" aria-pressed="false">帽子</button><button type="button" data-t="cloth" aria-pressed="false">服</button><button type="button" data-t="back" aria-pressed="false">背中</button><button type="button" data-t="pet" aria-pressed="false">ペット</button><button type="button" data-t="title" aria-pressed="false">二つ名</button><button type="button" data-t="plate" aria-pressed="false">プレート</button><button type="button" data-t="mat" aria-pressed="false">マット</button><button type="button" data-t="cb" aria-pressed="false">カード裏</button></div>
<div class="items" id="wItems"></div><div id="wExtra"></div><p id="wMsg" style="min-height:1.4em;margin:0;color:#c9a45c"></p><p>ゲームで勝つとゴブレットがもらえます。ゴブレットを使って装飾品や二つ名を買えます（買った物はずっと使えます）。</p>
<button class="ob" id="wSave">保存する</button><button class="ob sub" id="wClose">閉じる</button>
<p style="text-align:center">${esc(email)}　<button type="button" class="ol" id="wOut">ログアウト</button></p></div>`);
    const $ = s => d.querySelector(s);
    const listOf = t => t === 'cloth' ? CLOTHES : t === 'back' ? BACKS : t === 'title' ? TITLES : t === 'body' ? BODIES : t === 'color' ? COLORS : t === 'hat' ? HATS : t === 'face' ? FACES : t === 'fx' ? FXS : t === 'pet' ? PETS : t === 'plate' ? PLATES : ACCS;
    const draw = () => {
      $('#wG').innerHTML = GOBLET + ' ×' + profile.goblets;
      $('#wTitle').textContent = titleOf(title);
      { const nv = ($('#wName').value || '').trim() || 'なまえ'; $('#wPl').innerHTML = av.plate && av.plate !== 'none' ? 'プレート：' + plateHtml(av, nv) : '' }
      if (tab === 'mat' || tab === 'cb') {
        const CB = tab === 'cb', own = profile.owned || {}, mats = (CB ? profile.cbs : profile.mats) || {}, cur = mats[matG] || 'none';
        const games = Object.keys(GAME_NAMES).filter(g => g !== 'life');
        const list = (CB ? CBACKS : MATS).filter(m => m.id === 'none' || own[(CB ? 'cb:' : 'mat:') + m.id]);
        $('#wItems').innerHTML = `<div class="mgs" style="grid-column:1/-1;display:flex;flex-wrap:wrap;gap:6px">${games.map(g => `<button type="button" class="mg" data-mg="${g}" aria-pressed="${g === matG}" style="padding:5px 10px;border-radius:99px;font:700 12px inherit;border:1.5px solid ${g === matG ? '#ffcf3f' : 'rgb(255 255 255/.25)'};background:${g === matG ? 'rgb(255 207 63/.18)' : 'none'};color:inherit;cursor:pointer">${esc(GAME_NAMES[g])}${mats[g] && mats[g] !== 'none' ? ' ●' : ''}</button>`).join('')}</div>`
          + list.map(m => `<button type="button" class="it mt" data-mat="${m.id}" aria-pressed="${m.id === cur}"><span class="${CB ? 'cbpv' : 'matpv'} ${m.id === 'none' ? '' : (CB ? 'cb-' : 'mat-') + m.id}"></span><span>${esc(m.n)}</span></button>`).join('');
        $('#wExtra').innerHTML = `<p class="cct">${list.length < 2 ? (CB ? 'カードの裏面' : 'プレイマット') + 'はガチャで手に入ります。' : 'ゲームを選んでからマットをタップ。自分の画面だけ変わります（すぐ反映）。'}</p>`;
        return;
      }
      if (tab === 'title') {
        $('#wExtra').innerHTML = '';
        $('#wItems').innerHTML = TITLES.filter(x => !x.gacha || owns(profile.owned, 'title', x)).map(x => { const lock = !owns(profile.owned, 'title', x); if (lock && x.ach) return `<button type="button" class="it tt lock secret" data-id="${x.id}" aria-pressed="false"><span>？？？</span><span class="lk">実績</span></button>`; return `<button type="button" class="it tt${lock ? ' lock' : ''}" data-id="${x.id}" aria-pressed="${title === x.id}" ><span>${esc(x.n)}</span>${lock ? `<span class="lk">${x.ach ? '実績' : x.gacha ? 'ガチャ' : GOBLET + x.g}</span>` : ''}</button>` }).join('');
        return;
      }
      const list = listOf(tab);
      $('#wItems').innerHTML = list.filter(x => !x.gacha || owns(profile.owned, tab, x)).map(x => {
        const lock = !owns(profile.owned, tab, x), sample = { ...av, [tab]: x.id, ...(tab === 'pet' ? (() => { const l = lock ? 1 : petLv(petXp(x.id)), f = petFx(x.id); return { plv: l, paura: l >= 3 && !!f.a, pshiny: l >= 5 && !!f.s } })() : {}) };
        if (lock && x.ach) return `<button type="button" class="it lock secret" data-id="${x.id}" aria-pressed="false" aria-label="ひみつのアイテム"><b class="q">？</b><span>？？？</span><span class="lk">実績</span></button>`;
        if (lock && x.gacha === 'SSR') return `<button type="button" class="it lock secret" data-id="${x.id}" aria-pressed="false" aria-label="ひみつのレジェンド"><b class="q">？</b><span>？？？</span><span class="lk">ガチャ</span></button>`;
        if (tab === 'plate') return `<button type="button" class="it pl${lock ? ' lock' : ''}" data-id="${x.id}" aria-pressed="${av.plate === x.id}"><span class="plv">${plateHtml({ plate: x.id }, profile.name)}</span><span>${esc(x.n)}</span>${lock ? `<span class="lk">ガチャ</span>` : ''}</button>`;
        return `<button type="button" class="it${lock ? ' lock' : ''}" data-id="${x.id}" aria-pressed="${av[tab] === x.id}" >${avatar(sample, 56, x.n, 0, tab === 'back' ? 'back' : '')}<span>${esc(x.n)}</span>${tab === 'pet' && !lock && x.id !== 'none' ? `<span class="plvb">Lv.${petLv(petXp(x.id))}</span>` : ''}${lock ? `<span class="lk">${x.gacha ? 'ガチャ' : GOBLET + x.g}</span>` : ''}</button>`;
      }).join('');
      $('#wExtra').innerHTML = tab === 'cloth' ? `<p class="cct">シンプルの色（無料）</p><div class="ccrow">${COLORS.filter(c => c.g >= 0).map(c => `<button type="button" class="ccb" data-cc="${c.id}" aria-label="${esc(c.n)}" aria-pressed="${av.cloth === 'simple' && av.cc === c.id}" style="background:${c.c}"></button>`).join('')}</div>` : '';
      if (tab === 'pet') { const pid = av.pet, xp = petXp(pid), l = petLv(xp), lk = !owns(profile.owned, 'pet', find(PETS, pid));
        $('#wExtra').innerHTML = pid === 'none' || lk ? '<p class="cct">ペットを連れてゲームで遊ぶと、ペットのレベルが上がります（最大Lv.5）。</p>'
          : `<div class="pgrow"><b>${esc(find(PETS, pid).n)}　Lv.${l}</b><div class="pbar"><i style="width:${l >= 5 ? 100 : Math.round((xp - PET_LV[l - 1]) / (PET_LV[l] - PET_LV[l - 1]) * 100)}%"></i></div><p class="cct">${l >= 5 ? '最高レベル！' : `あと${PET_LV[l] - xp}ゲームで Lv.${l + 1}（${PET_LV_N[l + 1]}）`}　遊んだ回数 ${xp}</p><div class="pfx"><button type="button" data-pfx="a" aria-pressed="${!!av.paura}" ${l < 3 ? 'disabled' : ''}>${l < 3 ? '🔒 Lv.3' : '🔥'} オーラ ${l >= 3 ? (av.paura ? 'ON' : 'OFF') : ''}</button><button type="button" data-pfx="s" aria-pressed="${!!av.pshiny}" ${l < 5 ? 'disabled' : ''}>${l < 5 ? '🔒 Lv.5' : '✨'} ${l >= 5 ? (av.pshiny ? '色違い' : '原色') : '色違い'}</button></div></div>` }
    };
    draw();
    d.querySelectorAll('[data-t]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.t; d.querySelectorAll('[data-t]').forEach(x => x.setAttribute('aria-pressed', x === b)); draw() }));
    let arm = '', matG = GAME_NAMES[THIS_GAME] && THIS_GAME !== 'life' ? THIS_GAME : 'dokan';
    putCss('matCssW', MAT_CSS); putCss('cbCssW', CB_CSS);
    const pick = id => { if (tab === 'title') title = id; else { av[tab] = id; if (tab === 'pet') { const l = petLv(petXp(id)), f = petFx(id); av.plv = l; av.paura = l >= 3 && !!f.a; av.pshiny = l >= 5 && !!f.s } } };
    $('#wItems').addEventListener('click', async e => {
      if (tab === 'mat' || tab === 'cb') {
        const g = e.target.closest("[data-mg]"); if (g) { matG = g.dataset.mg; draw(); return }
        const m = e.target.closest('[data-mat]'); if (!m) return;
        const CB = tab === 'cb', fk = CB ? 'cbs' : 'mats';
        profile[fk] = { ...(profile[fk] || {}), [matG]: m.dataset.mat }; draw();
        db.ref('users/' + uid + '/' + fk + '/' + matG).set(m.dataset.mat).catch(() => { });
        const nm = ((CB ? CBACKS : MATS).find(x => x.id === m.dataset.mat) || {}).n || ''; $('#wMsg').textContent = `${GAME_NAMES[matG]}の${CB ? 'カード裏面' : 'マット'}を「${nm}」にしました`; return
      }
      const b = e.target.closest('.it'); if (!b) return; const id = b.dataset.id, x = find(listOf(tab), id);
      if (!b.classList.contains('lock')) { arm = ''; $('#wMsg').textContent = ''; pick(id); draw(); return }
      if (tab !== 'title' && !x.ach && x.gacha !== 'SSR') { av[tab] = id; draw() } // 試着（ひみつのレジェンドは試着できない）
      if (x.ach) { arm = ''; $('#wMsg').textContent = 'ひみつのアイテム。ある実績を達成すると手に入ります'; return }
      if (x.gacha === 'SSR') { arm = ''; $('#wMsg').textContent = 'ひみつのレジェンド。ガチャで当てると正体がわかります'; return }
      if (x.gacha) { arm = ''; $('#wMsg').textContent = `「${x.n}」はガチャで当たるアイテムです（試着中）`; return }
      if (profile.goblets < x.g) { arm = ''; $('#wMsg').textContent = `「${x.n}」は ${x.g}個。あと${x.g - profile.goblets}個たりません（試着中）`; return }
      const key = tab + ':' + id;
      arm = ''; if (!(await askBuy(x.n, x.g))) { $('#wMsg').textContent = ''; return }
      let ok = false, ng = 0;
      await db.ref('users/' + uid).transaction(p => { ok = false; if (!p) return p; if ((p.goblets | 0) < x.g) return; p.goblets = (p.goblets | 0) - x.g; p.owned = p.owned || {}; p.owned[key] = true; ok = true; ng = p.goblets; return p });
      if (ok) { profile.owned = { ...profile.owned, [key]: true }; profile.goblets = ng; pick(id); $('#wMsg').textContent = `「${x.n}」を手に入れた！`; draw() } else $('#wMsg').textContent = '買えませんでした。もう一度ためしてね';
    });
    $('#wExtra').addEventListener('click', e => { const t = e.target.closest('[data-pfx]'); if (!t || t.disabled) return; const k = t.dataset.pfx, pid = av.pet;
      if (k === 'a') av.paura = !av.paura; else av.pshiny = !av.pshiny;
      profile.petfx = { ...(profile.petfx || {}), [pid]: { a: !!av.paura, s: !!av.pshiny } };
      db.ref('users/' + uid + '/petfx/' + pid).set({ a: !!av.paura, s: !!av.pshiny }).catch(() => { }); $('#wMsg').textContent = '「保存」でアバターに反映されます'; draw() });
    $('#wExtra').addEventListener('click', e => { const b = e.target.closest('[data-cc]'); if (!b) return; av.cc = b.dataset.cc; av.cloth = 'simple'; $('#wMsg').textContent = ''; draw() });
    $('#wName').addEventListener('input', e => { name = e.target.value.trim().slice(0, 12) });
    const stop = spin3d($('#wPrev'), () => av, 200, 'アバター');
    $('#wSave').addEventListener('click', async () => {
      if (!name) { $('#wName').focus(); return }
      const ok = clampAv(av, profile.owned); ok.plv = petLv(petXp(ok.pet)); ok.paura = ok.plv >= 3 && !!av.paura; ok.pshiny = ok.plv >= 5 && !!av.pshiny; const tt = ownTitle(profile.owned, title);
      await db.ref('users/' + uid).transaction(p => { if (!p) return p; p.name = name; p.avatar = ok; p.title = tt; return p });
      stop(); d.remove();
    });
    $('#wClose').addEventListener('click', () => { stop(); d.remove() });
    $('#wOut').addEventListener('click', async () => { await firebase.auth().signOut(); location.reload() });
  }

  // ---------- 実績の一覧（ゲームの実績画面のように、分類ごとのタブで見る） ----------
  const ACH_IC = {
    flag: '<path d="M7 4v17M7 5h10l-2.5 3.5L17 12H7"/>', cup: '<path d="M7 4h10v4a5 5 0 0 1-10 0zM7 6H4.5a2.5 2.5 0 0 0 3 3.5M17 6h2.5a2.5 2.5 0 0 1-3 3.5M12 13v4M8.5 20h7l-1-3h-5z"/>',
    crown: '<path d="M4 17 3 7l5 4 4-6 4 6 5-4-1 10zM4 20h16"/>', shield: '<path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6zM9 12l2 2 4-4"/>',
    skull: '<path d="M12 3a7 7 0 0 0-7 7c0 2.5 1.3 4.3 3 5.3V19h8v-3.7c1.7-1 3-2.8 3-5.3a7 7 0 0 0-7-7zM9 11h.01M15 11h.01M10 19v2M14 19v2"/>',
    scythe: '<path d="M6 21 15 6M15 6C12 3 6 3 3 7c4-1 8 0 12 3"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
    bomb: '<circle cx="11" cy="14" r="6"/><path d="M15 9l2-2M17 7l1-2M19 6h2M18 8l1.5 1"/>', hand: '<path d="M8 13V6a1.5 1.5 0 0 1 3 0v5V4.5a1.5 1.5 0 0 1 3 0V11V6a1.5 1.5 0 0 1 3 0v8c0 4-2.5 7-6 7-3 0-4.5-2-6-4.5L3.5 13a1.5 1.5 0 0 1 2.5-1.5z"/>',
    capsule: '<circle cx="12" cy="12" r="8"/><path d="M4 12h16M10 12a2 2 0 0 0 4 0"/>', chest: '<path d="M3 10h18v10H3zM3 10a9 5 0 0 1 18 0M10 13h4v3h-4z"/>'
  };
  const TIER = { b: { n: '銅', c: '#c98a52' }, s: { n: '銀', c: '#c7ccd6' }, g: { n: '金', c: '#f0c75a' } };
  const achIcon = (a, done, size = 44) => `<span class="aci t${a.tier}${done ? ' on' : ''}" style="width:${size}px;height:${size}px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${done ? ACH_IC[a.ic] || '' : '<path d="M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4M12 18h.01"/>'}</svg></span>`;
  const tierMark = t => `<svg class="tmk" viewBox="0 0 24 24" aria-label="${TIER[t].n}"><path d="M7 4h10v4a5 5 0 0 1-10 0zM12 13v4M8.5 20h7l-1-3h-5z" fill="${TIER[t].c}" stroke="#1a1612" stroke-width="1"/></svg>`;
  const ACH_CSS = `.achv{position:fixed;inset:0;z-index:70;background:rgb(6 5 8/.92);display:flex;justify-content:center;align-items:stretch;padding:max(12px,env(safe-area-inset-top)) 10px max(12px,env(safe-area-inset-bottom))}
.achv .box{width:min(560px,100%);display:flex;flex-direction:column;background:linear-gradient(#1b1720,#110e14);border:1px solid rgb(201 164 92/.5);border-radius:8px;box-shadow:0 20px 60px rgb(0 0 0/.7);overflow:hidden}
.achv h3{margin:0;padding:14px;text-align:center;font-family:"Shippori Mincho B1",serif;font-size:20px;letter-spacing:.3em;color:#f2dfae;border-bottom:1px solid rgb(201 164 92/.35);background:linear-gradient(rgb(201 164 92/.12),transparent)}
.achv .sum{display:flex;align-items:center;gap:12px;padding:12px 14px;border-bottom:1px solid #2a241c;color:#b9ad97;font-size:13px}
.achv .bar{flex:1;height:6px;background:#2a241c;border-radius:99px;overflow:hidden}.achv .bar i{display:block;height:100%;background:linear-gradient(90deg,#8a6115,#f2d27a)}
.achv .cnt{display:flex;gap:8px;align-items:center}.achv .cnt span{display:flex;align-items:center;gap:2px}
.tmk{width:20px;height:20px;flex:none}
.achv .tabs{display:flex;gap:6px;padding:10px 14px;justify-content:center;border-bottom:1px solid #2a241c}
.achv .tabs button{flex:1;max-width:96px;padding:7px 4px;background:#16121a;border:1px solid #3a3226;color:#b9ad97;font:inherit;font-size:13px;border-radius:4px;cursor:pointer}
.achv .tabs button[aria-pressed=true]{border-color:#c9a45c;color:#f2dfae;background:#2a2216}
.achv .list{flex:1;overflow:auto;padding:10px 12px;display:grid;gap:8px;align-content:start}
.achv .row{display:flex;gap:12px;align-items:center;padding:10px;background:#18141c;border:1px solid #2e2720;border-radius:6px}
.achv .row.done{background:linear-gradient(90deg,rgb(201 164 92/.1),#18141c 60%);border-color:rgb(201 164 92/.45)}
.achv .row>div{flex:1;min-width:0}.achv .row b{display:block;font-family:"Shippori Mincho B1",serif;color:#f2dfae;font-size:15px}
.achv .row:not(.done) b{color:#8a8070}.achv .row small{display:block;color:#a99c86;font-size:12px;line-height:1.5}.achv .row .rw{color:#c9a45c}.achv .row .dt{color:#6f665a}
.aci{display:grid;place-items:center;flex:none;border-radius:6px;background:#0f0c10;border:2px solid #3a3226;color:#5a5040}
.aci svg{width:60%;height:60%}.aci.on{color:#fff6d8;box-shadow:inset 0 0 14px rgb(0 0 0/.6)}
.aci.on.tb{border-color:#c98a52;background:radial-gradient(circle at 40% 30%,#7a4a22,#2a170a)}.aci.on.ts{border-color:#c7ccd6;background:radial-gradient(circle at 40% 30%,#6a7080,#1e2128)}.aci.on.tg{border-color:#f0c75a;background:radial-gradient(circle at 40% 30%,#9a7420,#2e2206)}
.achv .back{margin:10px 12px;padding:12px;background:#2a1414;border:1px solid #8a3a3a;color:#f2dfae;font:inherit;font-family:"Shippori Mincho B1",serif;letter-spacing:.3em;border-radius:6px;cursor:pointer}
.achsum{display:flex;align-items:center;gap:12px;width:100%;padding:12px;background:#16121a;border:1px solid #3a3226;border-radius:6px;color:#e8d9b8;font:inherit;cursor:pointer;text-align:left}
.achsum .aci{width:40px;height:40px}.achsum>div{flex:1}.achsum b{font-family:"Shippori Mincho B1",serif}.achsum small{display:block;color:#a99c86;font-size:12px;margin-top:4px}.achsum .go{color:#c9a45c}`;
  const putCss = (id, css) => { if (!document.getElementById(id)) { const st = document.createElement('style'); st.id = id; st.textContent = css; document.head.appendChild(st) } };
  const achStats = () => { const d = ACHS.filter(a => profile && profile.ach && profile.ach[a.id]); const c = { b: 0, s: 0, g: 0 }; d.forEach(a => c[a.tier]++); return { done: d.length, all: ACHS.length, c } };
  function achSummary() { // プロフィール用のコンパクトな1行
    putCss('achCss', ACH_CSS); const s = achStats();
    return `<button type="button" class="achsum" id="achOpen">${achIcon({ tier: 'g', ic: 'cup' }, true, 40)}<div><b>実績 ${s.done} / ${s.all}</b><small>${['g', 's', 'b'].map(t => `${TIER[t].n} ${s.c[t]}`).join('　')}</small></div><span class="go">一覧 ›</span></button>`;
  }
  function openAchievements() {
    putCss('achCss', ACH_CSS);
    const o = document.createElement('div'); o.className = 'achv'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', '実績');
    let cat = 'all';
    const draw = () => {
      const s = achStats(), pct = Math.round(s.done / s.all * 100);
      const list = ACHS.filter(a => cat === 'all' || a.cat === cat);
      o.innerHTML = `<div class="box"><h3>実績</h3>
        <div class="sum"><span>${pct}%</span><div class="bar"><i style="width:${pct}%"></i></div><div class="cnt">${['g', 's', 'b'].map(t => `<span>${tierMark(t)}${s.c[t]}</span>`).join('')}</div></div>
        <div class="tabs">${[{ id: 'all', n: 'すべて' }, ...ACH_CATS].map(c => `<button type="button" data-c="${c.id}" aria-pressed="${cat === c.id}">${c.n}</button>`).join('')}</div>
        <div class="list">${list.map(a => { const at = profile && profile.ach && profile.ach[a.id]; const done = !!at;
          const rw = done ? a.rewards.map(r => { const x = rewardName(r); return `${x.c}「${x.n}」` }).join('・') : '？？？';
          return `<div class="row${done ? ' done' : ''}">${achIcon(a, done)}<div><b>${done ? esc(a.n) : '？？？'}</b><small>${done ? esc(a.d) : 'まだ達成していない実績'}</small><small class="rw">ほうび：${esc(rw)}</small>${done ? `<small class="dt">${new Date(at).toLocaleDateString('ja-JP')} 達成</small>` : ''}</div>${tierMark(a.tier)}</div>` }).join('')}</div>
        <button type="button" class="back">もどる</button></div>`;
      o.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { cat = b.dataset.c; draw() });
      o.querySelector('.back').onclick = () => o.remove();
    };
    draw(); document.body.appendChild(o);
  }

  // ---------- ガチャ（ゴブレット3個で1回。ここでしか手に入らないアイテム） ----------
  const GACHA_COST = 3;
  const GACHA = [
    ['cloth', 'c_hold', 20], ['fx', 'fx_chalk', 20], ['back', 'b_chalkbag', 20],
    ['hat', 'crown', 15],
    ['color', 'bronze', 20], ['color', 'silver', 15],
    ['pet', 'goldhold', 5], ['color', 'gold', 5], ['color', 'rainbow', 4],
    ['color', 'galaxy', 1], ['color', 'platinum', 1],
    ...AUTO_GACHA.map(g => [g[0], g[1], 1]),
    ...PLATES.filter(x => x.gacha && !x.xmas && !x.s2 && !x.s3 && !x.s35).map(x => ['plate', x.id, 1]),

  ];
  // 出やすさ：レア70%・激レア18%・ウルトラレア10%・レジェンド2%を、同じランクの中で山分け
  { const SHARE = { N: 70, R: 18, SR: 10, SSR: 2 }, cnt = {}; const L2 = { cloth: CLOTHES, back: BACKS, title: TITLES, pet: PETS, color: COLORS, hat: HATS_ALL, acc: ACCS_ALL, face: FACES_ALL, fx: FXS, plate: PLATES, mat: MATS, cb: CBACKS }, rk = g => find(L2[g[0]], g[1]).gacha;
    GACHA.forEach(g => { cnt[rk(g)] = (cnt[rk(g)] || 0) + 1 }); GACHA.forEach(g => { g[2] = SHARE[rk(g)] / cnt[rk(g)] }) }
  // ダブったときにもどるポイント（使い道は近日公開）
  const DUP_PT = { N: 1, R: 10, SR: 20, SSR: 50 };
  const RAR = { N: { n: 'レア', c: '#d08a50' }, R: { n: '激レア', c: '#d9dde6' }, SR: { n: 'ウルトラレア', c: '#f2c75a' }, SSR: { n: 'レジェンド', c: '#ff8ad8' } };
  const GA_CSS = `.gacha{position:fixed;inset:0;z-index:70;background:radial-gradient(circle at 50% 40%,rgb(70 46 14/.55),transparent 55%),rgb(8 6 10/.97);overflow:auto;display:grid;place-items:center;padding:16px}
.gacha .box{width:min(380px,100%);text-align:center;color:#efe4cf}
.gacha h3{margin:0 0 4px;font-family:"Cinzel","Shippori Mincho B1",serif;font-size:28px;letter-spacing:.2em;background:linear-gradient(#f2dfae,#c9a45c 45%,#6b4f22);-webkit-background-clip:text;background-clip:text;color:transparent}
.gacha .sub{margin:0 0 14px;color:#b9ad97;font-family:"Shippori Mincho B1",serif;letter-spacing:.2em;font-size:13px}
.gacha .stage{position:relative;height:300px;display:grid;place-items:center}
.gacha .cap{position:relative;width:120px;height:120px;border-radius:50%;background:radial-gradient(circle at 35% 28%,rgb(255 255 255/.55),transparent 22%),linear-gradient(180deg,color-mix(in srgb,var(--k) 55%,transparent) 0 50%,#241d2a 50%);border:2px solid rgb(201 164 92/.7);box-shadow:inset 0 -14px 22px rgb(0 0 0/.5),inset 0 10px 24px color-mix(in srgb,var(--k) 60%,transparent),0 16px 30px rgb(0 0 0/.6),0 0 26px color-mix(in srgb,var(--k) 35%,transparent)}
.gacha .cap.rN{background:radial-gradient(circle at 35% 28%,rgb(255 240 220/.75),transparent 20%),linear-gradient(160deg,#f3b07a,#8a4a1e 45%,#d58c52 70%,#5a2a0c) 0 0/100% 50% no-repeat,#241d2a}
.gacha .cap.rR{background:radial-gradient(circle at 35% 28%,rgb(255 255 255/.9),transparent 20%),linear-gradient(160deg,#ffffff,#9aa1ad 45%,#eef1f6 70%,#6d7480) 0 0/100% 50% no-repeat,#241d2a}
.gacha .cap.rSR{background:radial-gradient(circle at 35% 28%,rgb(255 250 220/.9),transparent 20%),linear-gradient(160deg,#fff3c4,#b98a22 45%,#ffe08a 70%,#7a5310) 0 0/100% 50% no-repeat,#241d2a}
.gacha .cap.rSSR{background:radial-gradient(circle at 35% 28%,rgb(255 255 255/.9),transparent 20%),linear-gradient(115deg,#ff4f5e,#ffb347 20%,#fff36b 36%,#6bff8f 52%,#5fd4ff 68%,#8a7cff 84%,#ff6bd6) 0 0/100% 50% no-repeat,#241d2a;animation:rbwCap 2s linear infinite}
@keyframes rbwCap{to{filter:hue-rotate(360deg)}}
.gacha .cap.rSSR.shake{animation:capShake .5s 2,rbwCap 2s linear infinite}
.gacha .cap::after{content:"";position:absolute;left:-2px;right:-2px;top:calc(50% - 2px);height:4px;background:linear-gradient(90deg,#6b4f22,#f2dfae,#6b4f22)}
.gacha .cap.drop{animation:capDrop .7s cubic-bezier(.3,1.4,.5,1) both}
.gacha .cap.shake{animation:capShake .5s 2}
@keyframes capDrop{from{transform:translateY(-180px) rotate(-90deg)}}
@keyframes capShake{25%{transform:rotate(-12deg)}75%{transform:rotate(12deg)}}
.gacha .burst{position:absolute;inset:-40px;border-radius:50%;background:radial-gradient(closest-side,var(--k),transparent);opacity:0;animation:burst .9s ease-out forwards}
@keyframes burst{30%{opacity:1}to{opacity:0;transform:scale(1.8)}}
.gacha .prize{display:grid;justify-items:center;gap:6px;animation:prizeIn .6s cubic-bezier(.2,1.4,.4,1) both}
@keyframes prizeIn{from{transform:scale(.3);opacity:0}}
.gacha .rar{font-family:"Cinzel",serif;letter-spacing:.2em;font-size:13px;padding:2px 10px;border:1px solid currentColor;border-radius:99px}
.gacha .rar.rbw{border-color:#ffc371;background:linear-gradient(90deg,#ff5f6d,#ffc371,#7cff9e,#5fd4ff,#b57cff);-webkit-background-clip:text;background-clip:text;color:transparent!important}
.gacha .pn{font-family:"Shippori Mincho B1",serif;font-size:22px;color:#f2dfae}
.gacha .pc{color:#a99c86;font-size:13px}.gacha .ttlbig{font-family:"Shippori Mincho B1",serif;font-size:26px;color:#f2dfae;padding:24px 10px}
.gacha .msg{min-height:20px;margin:10px 0;color:#c9a45c;font-size:13px}
.gacha .btns{display:flex;gap:10px;justify-content:center}
.gacha button{padding:12px 18px;font:inherit;font-family:"Shippori Mincho B1",serif;letter-spacing:.15em;border-radius:6px;cursor:pointer}
.gacha .spin{background:linear-gradient(#7a1f22,#4a1012);border:1px solid #c9a45c;color:#f2dfae;display:flex;align-items:center;gap:6px}
.gacha .spin:disabled{opacity:.4}.gacha .close{background:#16121a;border:1px solid #3a3226;color:#b9ad97}
.gacha .lineup{margin-top:14px;color:#8a8070;font-size:12px;line-height:1.7}`;
  // ガチャ シーズン1「黄金の岩壁」：1回3個・10連27個（ウルトラレア以上1つ確定）・100回でレジェンド確定（天井）
  const BANNER = { no: 1, // シーズン番号
    title: '黄金の岩壁', sub: 'GOLDEN WALL', lead: '岩の奥で眠っていた、まばゆい宝が目を覚ます', pick: [['color', 'gold'], ['pet', 'goldhold'], ['color', 'rainbow']] };
  const COST10 = 27, PITY = 100;
  // クリスマス限定ガチャ（15種・コンプ報酬つき）：12/25 23:59（日本時間）まで
  const XMAS_END = Date.UTC(2026, 11, 25, 15, 0, 0);
  const XMAS = [['color', 'santared', 1], ['color', 'firgreen', 1], ['color', 'ginger', 1], ['color', 'aurora', 1], ['hat', 'santa', 1], ['hat', 'antler', 1], ['hat', 'holly', 1],
    ['pet', 'xtree', 1], ['pet', 'gingerbread', 1], ['pet', 'present', 1], ['plate', 'jingle', 1], ['plate', 'candy', 1], ['plate', 'snowy', 1], ['plate', 'wreath', 1], ['plate', 'xtreep', 1]];
  { const SH = { N: 60, R: 25, SR: 12, SSR: 3 }, L = { color: COLORS, hat: HATS_ALL, pet: PETS, plate: PLATES }, rk = g => find(L[g[0]], g[1]).gacha, c = {};
    XMAS.forEach(g => c[rk(g)] = (c[rk(g)] || 0) + 1); XMAS.forEach(g => g[2] = SH[rk(g)] / c[rk(g)]) }
  // シーズン1.5：プレイマットとカード裏面だけの特別ガチャ
  const TABLE = [...MATS.filter(x => x.gacha && !x.s2 && !x.s3 && !x.s35).map(x => ['mat', x.id, 1]), ...CBACKS.filter(x => x.gacha && !x.s2 && !x.s3 && !x.s35).map(x => ['cb', x.id, 1])];
  { const SH = { N: 60, R: 25, SR: 12, SSR: 3 }, L = { mat: MATS, cb: CBACKS }, rk = g => find(L[g[0]], g[1]).gacha, c = {};
    TABLE.forEach(g => c[rk(g)] = (c[rk(g)] || 0) + 1); TABLE.forEach(g => g[2] = SH[rk(g)] / c[rk(g)]) }
  // シーズン2「常闇の城」：30種類（レジェンド2・ウルトラレア7・激レア8・レア13）
  const SEASON = key => [['body', BODIES], ['color', COLORS], ['hat', HATS_ALL], ['face', FACES_ALL], ['fx', FXS], ['cloth', CLOTHES], ['back', BACKS], ['pet', PETS], ['plate', PLATES], ['mat', MATS], ['cb', CBACKS]].flatMap(([c, l]) => l.filter(x => x[key]).map(x => [c, x.id, 1, x.gacha]));
  const DARK = SEASON('s2'), LIGHT = SEASON('s3'), WAFU = SEASON('s35'); // シーズン3は41種類（レジェンド2・ウルトラレア10・激レア13・レア16）
  for (const DK of [DARK, LIGHT, WAFU]) { const SH = { N: 60, R: 25, SR: 12, SSR: 3 }, c = {}; DK.forEach(g => c[g[3]] = (c[g[3]] || 0) + 1); DK.forEach(g => { g[2] = SH[g[3]] / c[g[3]]; g.length = 3 }) }
  const BANNERS = [
    { id: 'wa', no: 'シーズン3.5', title: '雅の卓', sub: 'WAFU TABLE COLLECTION', lead: '漆黒に、金の蒔絵。月と流水がめぐる和のプレイマットとカード裏面、全22種類。', mats: ['w_sakura', '?', 'w_koi'], secret: ['mat:w_unryu', 'mat:w_houou', 'mat:w_kyubi'], pu: 'レジェンド？？？×3・夜桜・錦鯉', pool: WAFU, comp: { title: 'wa_comp', tickets: 5 } },
    { id: 'light', no: 'シーズン3', title: '天光の聖域', sub: 'SANCTUARY OF DAWN', lead: '長い夜が明け、雲の上の聖堂に光が満ちる。全41種類。', pick: [['back', 'l_wings'], ['pet', 'l_unicorn'], ['hat', 'l_suncrown']], pu: 'レジェンド？？？・熾天使の六翼・一角獣', pool: LIGHT,
      looks: [{ color: 'l_pearl', cloth: 'l_paladin', back: 'l_sword', hat: 'l_suncrown', face: 'l_star' }, { body: 'l_starkid', color: 'l_dawn', back: 'l_seraph', hat: 'l_halo', face: 'l_star', secret: ['body:l_starkid', 'color:l_dawn'] }, { color: 'l_sun', cloth: 'l_vest', back: 'l_nimbus', hat: 'l_laurel', face: 'l_rest' }], comp: { title: 'light_comp', tickets: 5 } },
    { id: 'dark', no: 'シーズン2', title: '常闇の城', sub: 'CASTLE OF ETERNAL NIGHT', lead: '月が血に染まる夜、城の奥で闇が目を覚ます。全30種類。', pick: [['back', 'd_wings'], ['pet', 'd_cerberus'], ['hat', 'd_crown']], pu: 'レジェンド？？？・ケルベロス・夜帝の冠', pool: DARK,
      looks: [{ color: 'd_iron', cloth: 'd_armor', back: 'd_sword', face: 'd_evil' }, { body: 'd_faceless', color: 'd_abyss', back: 'd_wings', face: 'd_hollow', secret: ['body:d_faceless', 'color:d_abyss'] }, { color: 'd_dusk', hat: 'd_hood', cloth: 'd_robe', face: 'd_hollow' }], comp: { title: 'dark_comp', tickets: 5 } },
    { id: 'xmas', until: XMAS_END, no: 'クリスマス限定', title: '聖夜の贈りもの', sub: 'HOLY NIGHT', lead: '雪の夜にだけ届く15種類のおくりもの。ぜんぶ集めてコンプリート！', pick: [['hat', 'santa'], ['color', 'aurora'], ['pet', 'xtree']], pu: 'サンタ帽・オーロラ・ミニツリー', pool: XMAS, comp: { title: 'xmas_comp', tickets: 5 } },
    { id: 'table', no: 'シーズン1.5', title: 'テーブル・コレクション', sub: 'TABLE COLLECTION', lead: 'プレイマットとカードの裏面だけが出る特別ガチャ。全20種類、ぜんぶ集めてコンプリート！', pick: [['mat', 'm_gold'], ['cb', 'cb_holo'], ['mat', 'm_galaxy']], pu: '銀河・ホログラム・黄金の盤', pool: TABLE, comp: { title: 'table_comp', tickets: 5 } },
    { id: 'normal', no: 'シーズン' + BANNER.no, title: BANNER.title, sub: BANNER.sub, lead: BANNER.lead, pick: BANNER.pick, pu: '金のホールド・きん・にじ', pool: GACHA }
  ];
  const liveBanners = () => BANNERS.filter(b => !b.until || Date.now() < b.until);
  const BN_CSS = `.gacha{display:block;padding:0}
.gacha .gw{width:min(440px,100%);margin:0 auto;min-height:100%;display:flex;flex-direction:column;padding:max(10px,env(safe-area-inset-top)) 12px max(14px,env(safe-area-inset-bottom))}
.gacha .top{display:flex;align-items:center;justify-content:space-between;padding:4px 2px 10px}
.gacha .top b{font-family:"Cinzel",serif;letter-spacing:.3em;color:#c9a45c;font-size:15px}
.gacha .chip{display:flex;align-items:center;gap:6px;padding:5px 12px;border:1px solid rgb(201 164 92/.6);border-radius:99px;background:#130f16;color:#f2dfae;font-family:"Cinzel",serif;font-size:15px}
.gacha .chip .ogob{width:18px;height:18px}
.gacha .tops{display:flex;gap:6px;align-items:center}
.gacha .tki{width:30px;height:19px;flex:none;vertical-align:middle;filter:drop-shadow(0 1px 2px rgb(0 0 0/.6)) drop-shadow(0 0 4px rgb(242 199 90/.45))}
.gacha .pull span .tki{width:28px;height:18px}
.gacha .chip.tk{color:#ffe7a3}
.gacha .chip{padding:5px 9px}
.gacha .chip.pt{position:relative;color:#d9e6ff;border-color:rgb(150 180 230/.5)}.gacha .chip.pt b{display:grid;place-items:center;width:18px;height:18px;border-radius:50%;background:linear-gradient(#a9c4f2,#4f6fa8);color:#0e1424;font-size:11px}
.gacha .chip.pt small{position:absolute;left:50%;top:100%;translate:-50% 3px;white-space:nowrap;font-size:8px;letter-spacing:.12em;color:#8fa6cc}
.gacha .bntabs{display:flex;gap:6px;margin:0 0 8px}.gacha .bntabs:empty{display:none}.gacha .bntabs button{flex:1;padding:8px 6px;background:#16121a;border:1px solid #3a3226;color:#b9ad97;font:700 13px "Zen Kaku Gothic New",sans-serif;cursor:pointer}.gacha .bntabs button[aria-pressed=true]{background:linear-gradient(#3a2a10,#1e160a);border-color:#c9a45c;color:#f2dfae}
.gacha .bn.xmas{background:radial-gradient(circle at 50% 30%,#2a6a40,#0e2a1a 60%,#060f0a)!important;border-color:#e3202c}.gacha .bn.xmas .no{background:#c9232f!important}
.gacha .bn.light{border-color:#e8bc5a;background:radial-gradient(ellipse at 50% 30%,rgb(255 246 205/.75),rgb(255 206 120/.35) 40%,rgb(60 40 90/.5) 84%),url(mats/l_rose.webp) 50% 8%/150% no-repeat,#5a4a80}.gacha .bn.light .no{background:linear-gradient(#ffe08a,#c98a1e);border-color:#fff3c8;color:#4a2a04}.gacha .bn.light .new{color:#fff}.gacha .bn.light .rays{background:repeating-conic-gradient(rgb(255 240 180/.34) 0 6deg,transparent 6deg 18deg)}.gacha .bn.light .tt h3{background:linear-gradient(#fff,#ffeaa8 50%,#f0a63a);-webkit-background-clip:text;background-clip:text}.gacha .bn.light .tt small{color:#ffe2a0}.gacha .bn.light .stars .m.sil{filter:drop-shadow(0 0 6px #fff6d0) drop-shadow(0 0 18px rgb(255 200 90/.95))!important}.gacha .bn.light .pu{background:linear-gradient(90deg,#ffe08a,#ffb0a0)}
.gacha .bn.wa{border-color:#d9a441;background:linear-gradient(rgb(10 6 6/.12),rgb(10 6 6/.5) 62%,rgb(8 5 5/.96)),url(mats/w_sansui.webp) 50% 12%/120% no-repeat,#120a0a}.gacha .bn.wa .no{background:linear-gradient(#b8281a,#5e0e0a);border-color:#f2c75a}.gacha .bn.wa .rays{opacity:.5}.gacha .bn.wa .tt h3{font-size:40px;letter-spacing:.18em}.gacha .bn.wa .pu{background:linear-gradient(90deg,#f2c75a,#ffd9c0)}
.gacha .bn.wa .stars{padding-bottom:47%}.gacha .show .cell.SSR .it:has(.matpv,.cbpv){animation:none!important;filter:none!important;border-color:#ffd76a;box-shadow:0 0 14px rgb(255 206 84/.7)}.gacha .bn .wm{flex:none;display:block;border-radius:10px;filter:drop-shadow(0 12px 16px rgb(0 0 0/.75))}.gacha .bn .wm .matpv{width:104px;height:148px;border-radius:10px;border:3px solid #e6c06a}.gacha .bn .wm.w0{rotate:-9deg;margin-right:-14px}.gacha .bn .wm.w2{rotate:9deg;margin-left:-14px}.gacha .bn .wm.w1{z-index:2}.gacha .bn .wm.w1 .matpv,.gacha .bn .wm.hid{width:128px;height:184px;margin-bottom:12px}.gacha .bn .wm.hid{display:grid;place-items:center;border:3px solid #ffd76a;background:repeating-conic-gradient(#1a0e0c 0 25%,#0c0606 0 50%) 0 0/32px 32px;box-shadow:inset 0 0 40px #000,0 0 26px rgb(255 206 84/.6)}.gacha .bn .wm.hid b{font:800 62px "Shippori Mincho B1",serif;color:#ffe7a0;text-shadow:0 0 16px #ffb02a}
.gacha .bn.dark{border-color:#8a3a5a;background:radial-gradient(ellipse at 50% 36%,rgb(255 60 60/.22),rgb(70 10 60/.35) 38%,rgb(8 4 14/.82) 72%),url(mats/d_altar.webp) 50% 22%/135% no-repeat,#0a0610}.gacha .bn.dark .no{background:linear-gradient(#5a2a8a,#240c40);border-color:#b58aff}.gacha .bn.dark .rays{background:repeating-conic-gradient(rgb(200 90 255/.1) 0 6deg,transparent 6deg 18deg)}.gacha .bn.dark .tt h3{background:linear-gradient(#fff,#d9b8ff 45%,#a0204a);-webkit-background-clip:text;background-clip:text}.gacha .bn.dark .tt small{color:#c79aff}.gacha .bn.dark .pu{background:linear-gradient(90deg,#b58aff,#ff8aa6)}
.gacha .bn .snow{position:absolute;inset:0;pointer-events:none;background-image:radial-gradient(circle at 20% 30%,#fff 0 1.6px,transparent 2.2px),radial-gradient(circle at 70% 60%,#fff 0 1.1px,transparent 1.6px),radial-gradient(circle at 45% 85%,#fff 0 2px,transparent 2.6px),radial-gradient(circle at 85% 15%,#fff 0 1px,transparent 1.5px);background-size:83px 97px,61px 71px,127px 113px,47px 59px;animation:snowF 14s linear infinite;opacity:.7}
@keyframes snowF{to{background-position:20px 970px,-12px 710px,30px 1130px,-8px 590px}}
.gacha .pull i{white-space:nowrap;width:max-content}
.gacha .bn .lim{display:inline-block;margin-left:8px;color:#ffd84a;font-size:11px;font-weight:700}
.gacha .comp{display:grid;grid-template-columns:1fr auto;gap:4px 10px;align-items:center;margin:8px 2px 0;color:#f2dfae;font-size:13px}.gacha .comp .cbar{grid-column:1/-1;height:7px;background:#2a241c;border-radius:4px;overflow:hidden}.gacha .comp .cbar i{display:block;height:100%;background:linear-gradient(90deg,#c9232f,#2f7a46,#ffd84a)}
.gacha .comp small{grid-column:1/-1;color:#a99c86;font-size:11px}.gacha .comp b{color:#7fe09a}.gacha .comp button{padding:6px 12px;background:linear-gradient(#c9a45c,#8a6a2a);border:1px solid #f2dfae;color:#1a1208;font-weight:800;cursor:pointer}
.gacha .bn{position:relative;border-radius:10px;overflow:hidden;border:1px solid rgb(201 164 92/.7);box-shadow:0 18px 40px rgb(0 0 0/.6);aspect-ratio:4/5;max-height:62vh;background:
 radial-gradient(ellipse at 50% 38%,rgb(255 214 120/.55),rgb(140 90 20/.25) 32%,transparent 60%),
 radial-gradient(circle at 18% 70%,#e8434f 0 1.6%,transparent 1.8%),radial-gradient(circle at 84% 58%,#3fa9f5 0 1.4%,transparent 1.6%),radial-gradient(circle at 70% 84%,#f5c33f 0 1.8%,transparent 2%),radial-gradient(circle at 30% 24%,#8f5bf2 0 1.2%,transparent 1.4%),radial-gradient(circle at 88% 22%,#3fd18a 0 1.3%,transparent 1.5%),radial-gradient(circle at 10% 40%,#f58a3f 0 1.2%,transparent 1.4%),
 linear-gradient(115deg,#1c1610 0 18%,#2a2116 18% 34%,#161210 34% 52%,#2b2318 52% 70%,#1a1511 70%)}
.gacha .bn::before{content:"";position:absolute;inset:0;background:repeating-linear-gradient(60deg,transparent 0 22px,rgb(255 255 255/.025) 22px 23px),linear-gradient(transparent 55%,rgb(8 6 10/.95));pointer-events:none}
.gacha .bn .rays{position:absolute;left:50%;top:38%;width:160%;aspect-ratio:1;translate:-50% -50%;background:repeating-conic-gradient(rgb(255 225 150/.12) 0 6deg,transparent 6deg 18deg);animation:raySpin 30s linear infinite;-webkit-mask:radial-gradient(closest-side,#000,transparent);mask:radial-gradient(closest-side,#000,transparent)}
@keyframes raySpin{to{rotate:360deg}}
.gacha .bn .no{position:absolute;top:10px;left:10px;z-index:2;padding:3px 10px;background:linear-gradient(#a8222a,#5a0e12);border:1px solid #f2c75a;color:#fff0c8;font-family:"Shippori Mincho B1",serif;font-size:12px;letter-spacing:.15em}
.gacha .bn .new{position:absolute;top:10px;right:10px;z-index:2;font-family:"Cinzel",serif;font-weight:800;color:#ffe08a;font-size:13px;letter-spacing:.15em;text-shadow:0 0 10px #c9a45c}
.gacha .bn .stars{position:absolute;inset:0;display:flex;align-items:flex-end;justify-content:center;padding-bottom:40%;z-index:1}
.gacha .bn .stars .m{margin:0 -18px;filter:drop-shadow(0 10px 16px rgb(0 0 0/.7))}
.gacha .bn .stars .m.c{z-index:2}
.gacha .bn .stars .m.sil{position:relative;filter:drop-shadow(0 0 5px #ff5a7a) drop-shadow(0 0 16px rgb(190 70 255/.85))}.gacha .bn .stars .m.sil .oav,.gacha .bn .stars .m.sil .av3w{filter:brightness(0)}.gacha .bn .stars .m.sil b{position:absolute;left:50%;top:47%;translate:-50% -50%;font:800 44px "Shippori Mincho B1",serif;color:#ffd9e6;text-shadow:0 0 12px #ff5a7a,0 0 26px #b04aff}
.gacha .bn .myst{position:relative;width:104px;height:136px;margin:0 -6px 8px;display:grid;place-items:center;border-radius:50% 50% 46% 46%/58% 58% 42% 42%;background:radial-gradient(circle at 50% 40%,#1a1420,#050307 70%);box-shadow:0 0 0 1px rgb(255 225 150/.35),0 0 30px 6px rgb(255 214 120/.35),inset 0 0 22px rgb(255 214 120/.25);animation:mystPulse 2.4s ease-in-out infinite}
.gacha .bn .myst i{font-style:normal;font-family:"Shippori Mincho B1",serif;font-size:56px;background:linear-gradient(90deg,#ff5f6d,#ffc371,#7cff9e,#5fd4ff,#b57cff);-webkit-background-clip:text;background-clip:text;color:transparent;animation:rbwCap 3s linear infinite}
@keyframes mystPulse{50%{box-shadow:0 0 0 1px rgb(255 225 150/.6),0 0 44px 12px rgb(255 214 120/.5),inset 0 0 26px rgb(255 214 120/.4)}}
.gacha .bn .tt{position:absolute;left:0;right:0;bottom:0;z-index:3;padding:14px 16px 16px;text-align:left}
.gacha .bn .tt small{display:block;font-family:"Cinzel",serif;letter-spacing:.35em;color:#c9a45c;font-size:11px}
.gacha .bn .tt h3{margin:2px 0 4px;font-family:"Shippori Mincho B1",serif;font-size:34px;letter-spacing:.08em;background:linear-gradient(#fff6d8,#f2c75a 50%,#8a6115);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 2px 4px rgb(0 0 0/.9))}
.gacha .bn .tt p{margin:0;color:#d8ccb4;font-size:12px;font-family:"Shippori Mincho B1",serif}
.gacha .bn .pu{display:inline-block;margin-top:8px;padding:2px 8px;font-size:11px;color:#1a1208;background:linear-gradient(90deg,#f2c75a,#fff1b8);font-weight:700;letter-spacing:.1em}
.gacha .info{display:flex;justify-content:space-between;align-items:center;margin:10px 2px;font-size:12px;color:#a99c86}
.gacha .info .pity b{color:#f2dfae;font-size:14px}
.gacha .info button{padding:5px 10px;font-size:12px;background:#16121a;border:1px solid #3a3226;color:#c9a45c;letter-spacing:.05em}
.gacha .pulls{display:grid;grid-template-columns:1fr 1.25fr;gap:10px;margin-top:2px}
.gacha .pull{position:relative;padding:12px 8px 10px;border-radius:8px;border:1px solid #c9a45c;color:#fff3d6;display:grid;gap:3px;justify-items:center;font-family:"Shippori Mincho B1",serif}
.gacha .pull.p1{background:linear-gradient(#3a2c48,#1d1624)}
.gacha .pull.p10{background:linear-gradient(#8a1e24,#4a0e12);box-shadow:0 0 18px rgb(232 67 79/.35)}
.gacha .pull b{font-size:18px;letter-spacing:.15em}.gacha .pull span{display:flex;align-items:center;gap:4px;font-family:"Cinzel",serif;font-size:14px}.gacha .pull span .ogob{width:16px;height:16px}
.gacha .pull i{position:absolute;top:-9px;left:50%;translate:-50% 0;white-space:nowrap;font-style:normal;font-size:10px;padding:2px 8px;background:#f2c75a;color:#1a1208;font-weight:700;letter-spacing:.05em}
.gacha .pull:disabled{opacity:.4}
.gacha .foot{display:flex;justify-content:center;margin-top:12px}
.gacha .rates{position:fixed;inset:0;z-index:10;background:rgb(0 0 0/.75);display:grid;place-items:center;padding:16px}
.gacha .rates .rb{width:min(380px,100%);max-height:80vh;overflow:auto;background:#151118;border:1px solid #c9a45c;border-radius:8px;padding:16px;color:#d8ccb4;font-size:13px}
.gacha .rates h4{margin:0 0 8px;font-family:"Shippori Mincho B1",serif;color:#f2dfae;letter-spacing:.2em}
.gacha .rates table{width:100%;border-collapse:collapse}.gacha .rates td{padding:5px 2px;border-bottom:1px solid #2a241c}.gacha .rates td:last-child{text-align:right;font-family:"Cinzel",serif}
.gacha .rates .note{color:#8a8070;font-size:12px;line-height:1.6;margin:10px 0}
.gacha .show{position:fixed;inset:0;z-index:10;background:radial-gradient(circle at 50% 40%,rgb(70 46 14/.6),transparent 55%),rgb(6 5 8/.98);display:flex;flex-direction:column;align-items:center;justify-content:safe center;padding:56px 16px max(20px,env(safe-area-inset-bottom));overflow-y:auto;-webkit-overflow-scrolling:touch}
.gacha .show .shx{position:absolute;top:max(12px,env(safe-area-inset-top));left:12px;width:38px;height:38px;border-radius:50%;background:rgb(20 16 24/.85);border:1px solid #6b5530;color:#f2dfae;font-size:20px;line-height:1;cursor:pointer;z-index:2}
.gacha .show .grid{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;width:100%}
.gacha .show .cell{position:relative;aspect-ratio:3/4;display:grid;place-items:center}
.gacha .show .cell .cap{width:58px;height:58px}
.gacha .show .cell .it{position:absolute;inset:0;display:grid;justify-items:center;align-content:center;gap:2px;border:1px solid var(--k);border-radius:6px;background:radial-gradient(circle at 50% 35%,color-mix(in srgb,var(--k) 30%,transparent),#120e14 70%);animation:prizeIn .5s cubic-bezier(.2,1.4,.4,1) both;overflow:hidden}
.gacha .show .cell .it small{font-size:9px;color:#d8ccb4;line-height:1.2;text-align:center;padding:0 2px}
.gacha .show .cell .it .rk{font-size:8px;color:var(--k);letter-spacing:.05em}
.gacha .show .cell .it .nw{position:absolute;top:2px;right:3px;font-size:8px;color:#ffe08a;font-family:"Cinzel",serif}
.gacha .show .cell .it .tx{font-family:"Shippori Mincho B1",serif;font-size:11px;color:#f2dfae;padding:6px 2px;text-align:center}
.gacha .show .cell.SSR .it{animation:prizeIn .5s cubic-bezier(.2,1.4,.4,1) both,rbwCap 2s linear infinite}
.gacha .show .one{display:grid;justify-items:center;gap:6px;min-height:300px;align-content:center}
.gacha .show .sum{margin:14px 0 10px;color:#c9a45c;font-size:13px;min-height:18px;text-align:center}
.gacha .show .one .cnt{font-family:"Cinzel",serif;color:#c9a45c;letter-spacing:.2em;font-size:15px;min-height:20px}
.gacha .show .capbtn{background:none;border:0;padding:20px;cursor:pointer}.gacha .show .capbtn .cap{width:150px;height:150px}
.gacha .show .tap{color:#f2dfae;font-family:"Shippori Mincho B1",serif;letter-spacing:.2em;animation:tapBlink 1.2s ease-in-out infinite}
@keyframes tapBlink{50%{opacity:.35}}
.gacha .show .one{cursor:pointer;user-select:none}.gacha .show .cap.open{animation:capOpen .22s ease-in forwards}@keyframes capOpen{to{transform:scale(1.35);opacity:0;filter:brightness(2.5)}}
.gacha .show .one.pop .prize{animation:popIn .45s cubic-bezier(.2,1.5,.4,1) both}
@keyframes popIn{from{transform:scale(.4);opacity:0}}
.gacha .show .nx{margin-top:10px;padding:11px 44px;background:linear-gradient(#7a1f22,#4a1012);border:1px solid #c9a45c;color:#f2dfae;font-family:"Shippori Mincho B1",serif;font-size:16px;letter-spacing:.2em;cursor:pointer}
.gacha .show .nwb{font-family:"Cinzel",serif;font-size:12px;color:#1a1208;background:#ffe08a;padding:1px 8px;letter-spacing:.15em}
.gacha .show .dp{font-size:12px;color:#a9c4f2;min-height:16px}
.gacha .show .capdots{display:flex;gap:6px;justify-content:center;margin-top:14px}
.gacha .show .capdots i{width:14px;height:14px;border-radius:50%;border:1px solid #5a4a32;background:#1a161e}
.gacha .show .capdots i.now{border-color:#f2dfae;box-shadow:0 0 8px #f2dfae}.gacha .show .capdots i.done{background:var(--k);border-color:var(--k);box-shadow:0 0 6px var(--k)}
.gacha .show .ok{position:sticky;bottom:12px;flex:none;box-shadow:0 6px 20px rgb(0 0 0/.6);padding:12px 40px;background:linear-gradient(#7a1f22,#4a1012);border:1px solid #c9a45c;color:#f2dfae;font-family:"Shippori Mincho B1",serif;letter-spacing:.3em;border-radius:6px}
.gacha .show .skip{position:absolute;top:max(14px,env(safe-area-inset-top));right:14px;padding:6px 12px;background:none;border:1px solid #3a3226;color:#a99c86;font-size:12px;border-radius:99px}`;
  let POOL = GACHA;
  const W8 = () => { let t = 0; POOL.forEach(g => t += g[2]); return t };
  const RK = ['N', 'R', 'SR', 'SSR'];
  const roll = (minR) => { // minR: 'SR' ならウルトラレア以上の中から
    const pool = minR ? POOL.filter(g => RK.indexOf(find(listOf2(g[0]), g[1]).gacha) >= RK.indexOf(minR)) : POOL;
    let t = 0; pool.forEach(g => t += g[2]); let r = Math.random() * t;
    for (const g of pool) { if ((r -= g[2]) < 0) return g } return pool[pool.length - 1];
  };
  function openGacha() {
    putCss('gaCss', GA_CSS); putCss('bnCss', BN_CSS); putCss('matCss0', MAT_CSS); putCss('cbCss0', CB_CSS);
    const o = document.createElement('div'); o.className = 'gacha'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'ガチャ');
    const pityLeft = () => PITY - ((profile && profile.stat && profile.stat.pity) | 0);
    const star = (g, sz, cls) => { const x = rewardName(g); if (g[0] === 'mat' || g[0] === 'cb') return `<span class="m ${cls}" style="display:grid;place-items:center;width:${sz}px;height:${sz}px"><span class="${g[0] === 'cb' ? 'cbpv cb-' : 'matpv mat-'}${g[1]}" style="width:${Math.round(sz * .55)}px;height:${Math.round(sz * .78)}px"></span></span>`; const av = { ...DEF_AV, [g[0]]: g[1] }; return `<span class="m ${cls}">${avatar(av, sz, x.n, 0)}</span>` };
    o.innerHTML = `<div class="gw"><div class="top"><span style="display:flex;align-items:center;gap:8px"><button type="button" id="gaBack" aria-label="もどる" style="width:34px;height:34px;border-radius:50%;background:#16121a;border:1px solid #6b5530;color:#f2dfae;font-size:18px;cursor:pointer">←</button><b>GACHA</b></span><span class="tops"><span class="chip tk" id="gaT" title="ガチャ券：1枚で1回"></span><span class="chip pt" id="gaP" title="ポイント：使い道は近日公開"></span><span class="chip" id="gaG"></span></span></div>
      <div class="bntabs" id="gaTabs"></div><div id="gaBn"></div>
      <div class="info"><span></span><button type="button" id="gaRate">提供割合</button></div>
      <div class="pulls"><button type="button" class="pull p1" id="ga1"><b>1回</b><span id="ga1c"></span></button>
        <button type="button" class="pull p10" id="ga10"><i>ウルトラレア以上1つ確定</i><b>10連</b><span id="ga10c"></span></button></div>
      <div class="foot"><button type="button" class="close" id="gaX">もどる</button></div></div>`;
    document.body.appendChild(o);
    try { window.MKBGM && MKBGM.setMode('gacha') } catch (e) { }
    const upd = () => { o.querySelector('#gaP').innerHTML = `<b>P</b> ${profile ? profile.points | 0 : 0}<small>COMING SOON</small>`; o.querySelector('#gaG').innerHTML = GOBLET + ' ' + (profile ? profile.goblets : 0); const tk = profile ? profile.tickets | 0 : 0, gb = profile ? profile.goblets : 0, TK = '<svg class="tki" viewBox="0 0 36 22" aria-label="ガチャ券"><defs><linearGradient id="tkG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6c8"/><stop offset=".28" stop-color="#f2c75a"/><stop offset=".5" stop-color="#9a6a14"/><stop offset=".72" stop-color="#f7d77a"/><stop offset="1" stop-color="#b07e22"/></linearGradient><linearGradient id="tkS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><path d="M3 1h30a2 2 0 0 1 2 2v5a3 3 0 0 0 0 6v5a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2v-5a3 3 0 0 0 0-6V3a2 2 0 0 1 2-2z" fill="url(#tkG)" stroke="#6b4a10" stroke-width=".8"/><path d="M25 3.5v15" stroke="#7a5212" stroke-width=".9" stroke-dasharray="1.6 1.4"/><rect x="4" y="4" width="18.5" height="14" rx="1.5" fill="none" stroke="#7a5212" stroke-width=".7" opacity=".8"/><path d="M13.2 6.2l1.4 2.9 3.2.4-2.3 2.2.6 3.1-2.9-1.5-2.9 1.5.6-3.1-2.3-2.2 3.2-.4z" fill="#fff3c4" stroke="#8a5e14" stroke-width=".6"/><circle cx="30" cy="11" r="2" fill="#fff3c4" stroke="#8a5e14" stroke-width=".6"/><path d="M3 1h30a2 2 0 0 1 2 2v6H1V3a2 2 0 0 1 2-2z" fill="url(#tkS)"/></svg>';
      o.querySelector('#gaT').innerHTML = TK + ' ' + tk;
      o.querySelector('#ga1c').innerHTML = tk >= 1 ? TK + '×1' : GOBLET + '×' + GACHA_COST; o.querySelector('#ga10c').innerHTML = tk >= 10 ? TK + '×10' : GOBLET + '×' + COST10;
      o.querySelector('#ga1').disabled = !profile || (tk < 1 && gb < GACHA_COST); o.querySelector('#ga10').disabled = !profile || (tk < 10 && gb < COST10) };
    let BN = liveBanners()[0];
    const compOf = b => { const own = profile && profile.owned || {}; const n = b.pool.filter(g => own[g[0] + ':' + g[1]]).length; return { n, all: b.pool.length, done: n >= b.pool.length, got: !!own['title:' + (b.comp && b.comp.title)] } };
    const drawBn = () => {
      const bs = liveBanners(); if (!bs.includes(BN)) BN = bs[0]; POOL = BN.pool;
      o.querySelector('#gaTabs').innerHTML = bs.length > 1 ? bs.map(b => `<button type="button" data-bn="${b.id}" aria-pressed="${b === BN}">${b.id === 'xmas' ? '🎄 ' : ''}${esc(b.no)}</button>`).join('') : '';
      const cp = BN.comp ? compOf(BN) : null, left = BN.until ? Math.max(0, BN.until - Date.now()) : 0;
      const sm = (g, sz) => { if (g[0] === 'plate') return `<span class="m">${plateHtml({ plate: g[1] }, 'Merry')}</span>`; return star(g, sz, '') };
      o.querySelector('#gaBn').innerHTML = `<div class="bn${BN.id === 'xmas' ? ' xmas' : BN.id === 'dark' ? ' dark' : BN.id === 'light' ? ' light' : BN.id === 'wa' ? ' wa' : ''}"><div class="rays"></div>${BN.id === 'xmas' ? '<div class="snow"></div>' : ''}<span class="no">${esc(BN.no)}</span><span class="new">${BN.until ? 'LIMITED' : 'NEW'}</span>
        <div class="stars">${BN.mats ? BN.mats.map((m, i) => { const own = m === '?' && BN.secret.find(k => profile && profile.owned && profile.owned[k]), id = m === '?' ? (own ? own.slice(4) : '') : m; return `<span class="wm w${i}${id ? '' : ' hid'}">${id ? `<span class="matpv mat-${id}"></span>` : '<b aria-label="ひみつのレジェンド">？</b>'}</span>` }).join('') : BN.looks ? BN.looks.map((l, i) => { const hid = l.secret && !l.secret.every(k => profile && profile.owned && profile.owned[k]); return `<span class="m${i === 1 ? ' c' : ''}${hid ? ' sil' : ''}"${i === 1 ? '' : ' style="margin:0 -34px"'}>${avatar({ ...DEF_AV, ...l }, i === 1 ? 190 : 128, hid ? 'ひみつのレジェンド' : '')}${hid ? '<b aria-hidden="true">？</b>' : ''}</span>` }).join('') : star(BN.pick[0], 100, '') + star(BN.pick[1], 140, 'c') + star(BN.pick[2], 100, '')}</div>
        <div class="tt"><small>${BN.sub}</small><h3>${BN.title}</h3><p>${BN.lead}</p><span class="pu">PICK UP　${BN.pu}</span>${BN.until ? `<span class="lim">のこり ${Math.floor(left / 864e5)}日${Math.floor(left % 864e5 / 36e5)}時間（12/25 23:59まで）</span>` : ''}</div></div>
        ${cp ? `<div class="comp"><div class="cbar"><i style="width:${cp.n / cp.all * 100}%"></i></div><span>コンプ ${cp.n} / ${cp.all}</span>${cp.done ? (cp.got ? '<b>コンプ達成！</b>' : '<button type="button" id="gaComp">コンプ報酬を受け取る</button>') : `<small>ぜんぶ集めると 二つ名「${esc(find(TITLES, BN.comp.title).n)}」＋ガチャ券×${BN.comp.tickets}</small>`}</div>` : ''}`;
      o.querySelectorAll('[data-bn]').forEach(b => b.onclick = () => { BN = BANNERS.find(x => x.id === b.dataset.bn) || BN; drawBn() });
      const cb = o.querySelector('#gaComp'); if (cb) cb.onclick = async () => { cb.disabled = true; const b = BN; let ok2 = false;
        await db.ref('users/' + uid).transaction(p => { if (!p) return p; p.owned = p.owned || {}; const k = 'title:' + b.comp.title; if (p.owned[k] || !b.pool.every(g => p.owned[g[0] + ':' + g[1]])) return; p.owned[k] = true; p.tickets = (p.tickets | 0) + b.comp.tickets; ok2 = true; return p }).catch(() => { });
        if (ok2) { const m = document.createElement('div'); m.className = 'rates'; m.innerHTML = `<div class="rb" style="text-align:center"><h4>コンプリート！</h4><p style="font-size:15px;line-height:1.8">二つ名「${esc(find(TITLES, b.comp.title).n)}」と<br>ガチャ券×${b.comp.tickets} を手に入れた！</p><div class="foot"><button type="button" class="close">やったね</button></div></div>`; m.querySelector('.close').onclick = () => m.remove(); o.appendChild(m) } drawBn() };
    };
    drawBn(); const upd0 = upd; const upd2 = () => { upd0(); drawBn() };
    upd(); subs.add(upd2); const unsub = () => subs.delete(upd2);
    o.querySelector('#gaBack').onclick = () => o.querySelector('#gaX').click();
    o.querySelector('#gaX').onclick = () => { unsub && unsub(); o.remove(); try { window.MKBGM && MKBGM.setMode('home') } catch (e) { } };
    o.querySelector('#gaRate').onclick = () => {
      const t = W8(), byR = {}; POOL.forEach(g => { const r = find(listOf2(g[0]), g[1]).gacha; byR[r] = (byR[r] || 0) + g[2] });
      const r = document.createElement('div'); r.className = 'rates';
      r.innerHTML = `<div class="rb"><h4>提供割合</h4><table>${['SSR', 'SR', 'R', 'N'].map(k => `<tr><td style="color:${RAR[k].c}">${RAR[k].n}</td><td>${(byR[k] / t * 100).toFixed(1)}%</td></tr>`).join('')}</table>
        <p class="note">10連では、ウルトラレア以上が1つ以上確定します（それまでに出なければ10回目がウルトラレア以上になります）。<br>レジェンドが出ないまま${PITY}回まわすと、次はレジェンド確定です。<br>もう持っている物が出たら、ポイントに変わります（レア1・激レア10・ウルトラレア20・レジェンド50）。ポイントの使い道は近日公開！</p>
        <table>${POOL.map(g => { const x = rewardName(g), k = find(listOf2(g[0]), g[1]).gacha; const own = profile && profile.owned && profile.owned[g[0] + ':' + g[1]]; return `<tr><td><span style="color:${RAR[k].c}">${RAR[k].n}</span>　${(k === 'SSR' || (g[0] === 'cb' && find(CBACKS, g[1]).hid)) && !own ? '？？？' : `${esc(x.c)}「${esc(x.n)}」`}</td><td>${(g[2] / t * 100).toFixed(2)}%</td></tr>` }).join('')}</table>
        <div class="foot"><button type="button" class="close">とじる</button></div></div>`;
      r.querySelector('.close').onclick = () => r.remove(); o.appendChild(r);
    };
    const pullN = async n => {
      const cost = n === 10 ? COST10 : GACHA_COST; if (!profile || ((profile.tickets | 0) < n && profile.goblets < cost)) return;
      o.querySelector('#ga1').disabled = o.querySelector('#ga10').disabled = true;
      let res = [], ok = false, got = [], ng = 0;
      await db.ref('users/' + uid).transaction(p => {
        ok = false; if (!p) return;
        if ((p.tickets | 0) >= n) p.tickets = (p.tickets | 0) - n; else if ((p.goblets | 0) >= cost) p.goblets = (p.goblets | 0) - cost; else return; p.owned = p.owned || {}; p.stat = p.stat || {}; res = [];
        let pity = p.stat.pity | 0;
        for (let i = 0; i < n; i++) {
          let g = pity + 1 >= PITY ? (L => L[Math.floor(Math.random() * L.length)])(POOL.filter(x => find(listOf2(x[0]), x[1]).gacha === 'SSR')) : roll(n === 10 && i === 9 && !res.some(r => RK.indexOf(r.r) >= 2) ? 'SR' : '');
          const r = find(listOf2(g[0]), g[1]).gacha, key = g[0] + ':' + g[1], dup = !!p.owned[key];
          if (dup) p.points = (p.points | 0) + DUP_PT[r]; else p.owned[key] = true;
          pity = r === 'SSR' ? 0 : pity + 1; res.push({ g, r, dup });
        }
        p.stat.pity = pity; p.stat.gacha = (p.stat.gacha | 0) + n; got = checkAch(p); ok = true; ng = p.goblets; return p;
      });
      if (!ok) { upd(); return }
      showPulls(res, () => { upd(); if (got.length) showAch(got) });
    };
    o.querySelector('#ga1').onclick = () => pullN(1);
    o.querySelector('#ga10').onclick = () => pullN(10);
    const showPulls = (res, done) => {
      const sh = document.createElement('div'); sh.className = 'show';
      const best = res.reduce((m, x) => ['N', 'R', 'SR', 'SSR'].indexOf(x.r) > ['N', 'R', 'SR', 'SSR'].indexOf(m) ? x.r : m, 'N');
      const prev = (x, sz) => { const nm = rewardName(x.g); return x.g[0] === 'cb' ? `<span class="tx"><span class="cbpv cb-${x.g[1]}" style="width:${sz > 100 ? 84 : 30}px;height:${sz > 100 ? 120 : 43}px"></span></span>` : x.g[0] === 'mat' ? `<span class="tx"><span class="matpv mat-${x.g[1]}" style="width:${sz > 100 ? 168 : 32}px;height:${sz > 100 ? 232 : 44}px"></span></span>` : x.g[0] === 'plate' ? `<span class="tx plt" style="font-size:${sz > 100 ? 22 : 12}px">${plateHtml({ plate: x.g[1] }, profile ? profile.name : 'なまえ')}</span>` : x.g[0] === 'title' ? `<span class="tx">${esc(nm.n)}</span>` : avatar({ ...DEF_AV, [x.g[0]]: x.g[1] }, sz, nm.n, 0, x.g[0] === 'back' ? 'back' : '') };
      let skip = false; const wait = ms => new Promise(r => setTimeout(r, skip ? 0 : ms));
      sh.innerHTML = `<button type="button" class="shx" aria-label="結果をとじる">×</button><button type="button" class="skip">スキップ</button><div id="shBody" style="width:min(420px,100%)"></div><p class="sum" id="shSum"></p><button type="button" class="ok" hidden>OK</button>`;
      o.appendChild(sh);
      const body = sh.querySelector('#shBody'), sum = sh.querySelector('#shSum'), ok = sh.querySelector('.ok');
      // カプセルを1個ずつ開ける：タップで開封 → 景品のポップアップ → 「つぎへ」で次のカプセル
      const tapOn = el => new Promise(r => { if (skip) return r(); const f = () => { el.removeEventListener('click', f); sh.removeEventListener('skipped', f); r() }; el.addEventListener('click', f); sh.addEventListener('skipped', f) });
      sh.querySelector('.skip').onclick = () => { skip = true; sh.dispatchEvent(new Event('skipped')) };
      let closed = false; const closeAll = () => { if (closed) return; closed = true; skip = true; sh.dispatchEvent(new Event('skipped')); setTimeout(() => { sh.remove(); done() }, 60) };
      sh.querySelector('.shx').onclick = e => { e.stopPropagation(); closeAll() };
      const prizeHtml = (x, sz) => { const rr = RAR[x.r], nm = rewardName(x.g); return `<div class="burst" style="--k:${rr.c}"></div><div class="prize"><span class="rar${x.r === 'SSR' ? ' rbw' : ''}" style="color:${rr.c}">${rr.n}</span>${x.dup ? '' : '<span class="nwb">NEW</span>'}${prev(x, sz)}${x.g[0] === 'title' ? '' : `<span class="pn">${esc(nm.n)}</span>`}<span class="pc">${esc(nm.c)}</span><span class="dp">${x.dup ? `ダブり → ${DUP_PT[x.r]}ポイント` : ''}</span></div>`; };
      const dots = cur => res.length > 1 ? `<div class="capdots">${res.map((x, i) => `<i class="${i < cur ? 'done r' + x.r : i === cur ? 'now' : ''}" style="--k:${RAR[x.r].c}"></i>`).join('')}</div>` : '';
      (async () => {
        for (let i = 0; i < res.length && !skip; i++) {
          const x = res[i], rr = RAR[x.r];
          // カプセルが落ちてきて、自動でパカッと開く
          body.innerHTML = `<div class="one"><div class="cnt">${res.length > 1 ? `${i + 1} / ${res.length}` : ''}</div><div class="capbtn"><div class="cap drop r${x.r}" style="--k:${rr.c}"></div></div><div class="tap" style="visibility:hidden">.</div>${dots(i)}</div>`;
          const cb = body.querySelector('.capbtn'); await wait(550); if (skip) break;
          cb.querySelector('.cap').classList.add('shake');
          await wait(x.r === 'SSR' ? 1500 : x.r === 'SR' ? 1100 : 650); if (skip) break;
          cb.querySelector('.cap').classList.add('open'); await wait(220); if (skip) break;
          const lastOne = i === res.length - 1;
          body.innerHTML = `<div class="one pop"><div class="cnt">${res.length > 1 ? `${i + 1} / ${res.length}` : ''}</div>${prizeHtml(x, 170)}<div class="tap">${lastOne ? (res.length > 1 ? 'タップでけっかへ' : 'タップでとじる') : 'タップで次へ'}</div>${dots(i + 1)}</div>`;
          if (x.r !== 'N' || res.length === 1) try { kin() } catch (e) { }
          if (res.length === 1) sum.textContent = x.dup ? `もう持っていたので、${DUP_PT[x.r]}ポイントに変わった` : '手に入れた！着せかえで使えます';
          await wait(350); await tapOn(sh);
          if (closed) return;
          if (res.length === 1 && !skip) { closed = true; sh.remove(); done(); return }
        }
        if (res.length === 1) { const x = res[0]; body.innerHTML = `<div class="one pop">${prizeHtml(x, 170)}</div>`; sum.textContent = x.dup ? `もう持っていたので、${DUP_PT[x.r]}ポイントに変わった` : '手に入れた！着せかえで使えます' }
        else {
          // まとめ：開けたもの全部を一覧で
          body.innerHTML = `<div class="grid">${res.map((x, i) => { const rr = RAR[x.r], nm = rewardName(x.g); return `<div class="cell ${x.r}"><div class="it" style="--k:${rr.c}">${x.dup ? '' : '<span class="nw">NEW</span>'}${prev(x, 52)}<span class="rk">${rr.n}</span><small>${esc(nm.n)}</small></div></div>` }).join('')}</div>`;
          const nNew = res.filter(x => !x.dup).length, nDup = res.length - nNew;
          const nPt = res.filter(x => x.dup).reduce((t, x) => t + DUP_PT[x.r], 0);
          sum.textContent = `新しく ${nNew}個 手に入れた` + (nDup ? `・ダブり${nDup}個で${nPt}ポイント` : '');
        }
        sh.querySelector('.skip').hidden = true; ok.hidden = false;
        if (closed) return;
        ok.onclick = () => { if (closed) return; closed = true; sh.remove(); done() };
      })();
    };
  }
  const listOf2 = c => c === 'cloth' ? CLOTHES : c === 'back' ? BACKS : c === 'title' ? TITLES : c === 'pet' ? PETS : c === 'body' ? BODIES : c === 'color' ? COLORS : c === 'hat' ? HATS_ALL : c === 'acc' ? ACCS_ALL : c === 'fx' ? FXS : c === 'plate' ? PLATES : c === 'mat' ? MATS : c === 'cb' ? CBACKS : FACES_ALL;

  // ---- ゴブレット獲得：右上に出る通知（回る3Dのゴブレット → 所持数が増えて光る → キンッ） ----
  const GOB_FS = `precision highp float;
uniform vec2 uR; uniform float uT;
float sdTor(vec3 p, vec2 t){ return length(vec2(length(p.xz)-t.x,p.y))-t.y; }
float sdCyl(vec3 p, float r, float h){ vec2 d=abs(vec2(length(p.xz),p.y))-vec2(r,h); return min(max(d.x,d.y),0.)+length(max(d,0.)); }
float smin(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
vec2 map(vec3 p){
  vec3 c=p-vec3(0.,1.,0.); vec3 cq=vec3(c.x,c.y*.78,c.z);
  float bowl=max(abs(length(cq)-.52)-.028, p.y-1.);
  float rim=sdTor(p-vec3(0.,1.,0.), vec2(.52,.036));
  float band=sdTor(p-vec3(0.,.86,0.), vec2(.5,.016));
  float g=min(min(bowl*.9,rim),band);
  float stem=sdCyl(p-vec3(0.,.2,0.), .05, .14);
  float knot=length((p-vec3(0.,.2,0.))*vec3(1.,1.7,1.))/1.7-.08;
  float neck=length((p-vec3(0.,.35,0.))*vec3(1.,1.3,1.))/1.3-.09;
  float cone=max(length(p.xz)-(.3-1.1*(p.y-.04)), max(p.y-.2,-p.y+.04));
  float base=sdCyl(p-vec3(0.,.035,0.), .32, .022)-.012;
  g=min(g, smin(smin(smin(stem,knot,.04),neck,.06), smin(cone,base,.04),.05));
  vec3 q=vec3(abs(p.x)-.53,p.y-.76,p.z); float hdl=max(length(vec2(length(q.xy)-.17,q.z))-.032, -q.x-.01);
  g=min(g,hdl);
  float gem=length(p-vec3(0.,.68,.445))-.07;
  return gem<g ? vec2(gem,2.) : vec2(g,1.);
}
vec3 nor(vec3 p){ vec2 e=vec2(.0015,0.); return normalize(vec3(map(p+e.xyy).x-map(p-e.xyy).x,map(p+e.yxy).x-map(p-e.yxy).x,map(p+e.yyx).x-map(p-e.yyx).x)); }
vec3 env(vec3 r){
  float y=r.y, az=atan(r.x,r.z);
  vec3 c=vec3(.012,.009,.006)+vec3(.05,.035,.02)*smoothstep(-.6,.3,y);
  c+=vec3(.9,.7,.42)*exp(-pow((y-.02)*9.,2.))*.9;
  c+=vec3(2.6,2.25,1.8)*smoothstep(.55,.62,y)*smoothstep(.95,.7,y)*smoothstep(1.3,.6,abs(az+.6));
  c+=vec3(1.8,1.45,1.0)*smoothstep(.16,.08,abs(az-1.25))*smoothstep(-.25,.05,y)*smoothstep(.75,.4,y);
  c+=vec3(.5,.6,.8)*smoothstep(.2,.1,abs(az-2.9))*smoothstep(-.1,.2,y)*smoothstep(.7,.4,y)*.8;
  c+=vec3(.35,.25,.14)*smoothstep(-.1,-.7,y);
  c+=vec3(3.)*smoothstep(.994,1.,dot(r,normalize(vec3(-.35,.55,.75))));
  return c;
}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*uR)/uR.y;
  float a=uT*1.1, ct=cos(a), st=sin(a);
  vec3 ro=vec3(3.*st,1.15,3.*ct), ta=vec3(0.,.54,0.);
  vec3 fw=normalize(ta-ro), rt=normalize(cross(fw,vec3(0.,1.,0.))), up=cross(rt,fw);
  vec3 rd=normalize(uv.x*rt+uv.y*up+2.15*fw);
  float t=2.2; vec2 h=vec2(1.); bool hit=false;
  for(int i=0;i<110;i++){ h=map(ro+rd*t); if(h.x<.0008){hit=true;break;} t+=h.x*.9; if(t>5.5) break; }
  if(!hit){ gl_FragColor=vec4(0.); return; }
  vec3 p=ro+rd*t, n=nor(p), r=reflect(rd,n);
  float ao=clamp(map(p+n*.06).x/.06,0.,1.)*.5+.5;
  float fr=pow(1.-max(dot(n,-rd),0.),5.);
  vec3 col;
  if(h.y>1.5){ col=vec3(.5,.02,.04)*(.3+.7*max(dot(n,normalize(vec3(-.5,.7,.6))),0.))+env(r)*mix(.08,1.,fr)+vec3(1.,.4,.4)*pow(max(dot(r,normalize(vec3(-.5,.7,.6))),0.),60.); }
  else { vec3 gold=vec3(1.,.78,.36); col=env(r)*mix(gold,vec3(1.),fr*.6)*ao*1.15; }
  col=col/(1.+col*.42); col=pow(col,vec3(.4545));
  gl_FragColor=vec4(col,1.);
}`;
  function gob3d(cv) {
    const gl = cv.getContext('webgl', { premultipliedAlpha: false, alpha: true, antialias: true }); if (!gl) return () => { };
    const sh = (t, src) => { const x = gl.createShader(t); gl.shaderSource(x, src); gl.compileShader(x); return x };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, GOB_FS)); gl.linkProgram(pr); gl.useProgram(pr);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uR = gl.getUniformLocation(pr, 'uR'), uT = gl.getUniformLocation(pr, 'uT');
    let raf = 0, t0 = performance.now();
    const draw = () => { gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(uR, cv.width, cv.height); gl.uniform1f(uT, (performance.now() - t0) / 1000 - .6); gl.drawArrays(gl.TRIANGLES, 0, 3); raf = requestAnimationFrame(draw) };
    draw();
    return () => { cancelAnimationFrame(raf); const e = gl.getExtension('WEBGL_lose_context'); e && e.loseContext() };
  }
  let sfx = null;
  function kin() { // コインを取ったときのような「キンッ」
    try {
      sfx = sfx || new (window.AudioContext || window.webkitAudioContext)(); if (sfx.state !== 'running') sfx.resume();
      const t = sfx.currentTime + .02, out = sfx.createGain(); out.gain.value = .22; out.connect(sfx.destination);
      [[1976, 0, .9], [2637, .075, 1]].forEach(([f, dt, v]) => {
        [[1, 1, .35], [2.76, .35, .18], [5.4, .18, .1], [8.93, .08, .06]].forEach(([m, a, d]) => {
          const o = sfx.createOscillator(), g = sfx.createGain(); o.type = 'sine'; o.frequency.value = f * m;
          g.gain.setValueAtTime(0, t + dt); g.gain.linearRampToValueAtTime(a * v, t + dt + .003); g.gain.exponentialRampToValueAtTime(.0001, t + dt + d);
          o.connect(g); g.connect(out); o.start(t + dt); o.stop(t + dt + d + .05);
        });
      });
    } catch (e) { }
  }
  const GT_CSS = `.gtoast{position:fixed;top:max(14px,env(safe-area-inset-top));right:12px;z-index:60;display:flex;align-items:center;gap:12px;padding:10px 18px 10px 10px;min-width:250px;background:linear-gradient(180deg,rgb(30 26 32/.96),rgb(14 12 16/.96));border:1px solid rgb(201 164 92/.55);border-radius:6px;box-shadow:0 12px 34px rgb(0 0 0/.65),inset 0 1px 0 rgb(255 240 200/.08);transform:translateX(calc(100% + 24px));transition:transform .5s cubic-bezier(.2,.9,.25,1);pointer-events:none;color:#efe4cf}
.gtoast.on{transform:none}
.gtoast canvas{width:58px;height:58px;flex:none;border-radius:4px;background:radial-gradient(circle at 50% 45%,rgb(90 62 18/.55),rgb(10 8 10) 70%);box-shadow:inset 0 0 0 1px rgb(201 164 92/.35)}
.gtoast b{display:block;font-family:"Shippori Mincho B1",serif;font-weight:800;font-size:15px;letter-spacing:.06em;color:#f2dfae}
.gtoast .gc{display:flex;align-items:center;gap:6px;margin-top:4px;font-family:"Cinzel","Shippori Mincho B1",serif;font-size:13px;color:#b9ad97;letter-spacing:.12em}
.gtoast .gc .ogob{width:16px;height:16px}
.gtoast .gn{display:inline-block;min-width:1.6em;font-weight:800;font-size:17px;color:#e8d4a2;transition:color .3s,text-shadow .3s}
.gtoast .gn.up{animation:gnUp .9s ease-out}
@keyframes gnUp{0%{transform:scale(1)}18%{transform:scale(1.55);color:#fff6d0;text-shadow:0 0 10px #ffd76a,0 0 22px #c9a45c}100%{transform:scale(1);color:#e8d4a2;text-shadow:0 0 6px rgb(255 215 106/.4)}}
.gtoast::after{content:"";position:absolute;inset:0;border-radius:6px;box-shadow:0 0 0 1px #ffd76a,0 0 24px rgb(255 215 106/.55);opacity:0;transition:opacity .4s}
.gtoast.flash::after{opacity:1}`;
  // ---------- ゲームセット → 順位発表 → ゴブレット配布（全ゲーム共通） ----------
  const FIN_CSS = `
.fin{position:fixed;inset:0;z-index:96;display:flex;flex-direction:column;align-items:center;overflow-y:auto;padding:max(18px,env(safe-area-inset-top)) 14px max(18px,env(safe-area-inset-bottom));
 background:repeating-linear-gradient(115deg,rgb(255 255 255/.025) 0 26px,transparent 26px 52px),radial-gradient(ellipse at 50% 0%,#24203a,#0b0a12 72%);color:#f4ecd8;font-family:"M PLUS Rounded 1c",system-ui,sans-serif;opacity:0;transition:opacity .35s;-webkit-tap-highlight-color:transparent}
.fin.on{opacity:1}.fin *{box-sizing:border-box}
.fin .gs{position:fixed;inset:0;display:grid;place-items:center;pointer-events:none;z-index:2}
.fin .gs b{font:italic 900 clamp(52px,17vw,96px)/1 system-ui,sans-serif;letter-spacing:.02em;background:linear-gradient(180deg,#fff 0%,#fff1b8 40%,#f2c230 60%,#b8862a 100%);-webkit-background-clip:text;background-clip:text;color:transparent;
 filter:drop-shadow(0 4px 0 #5a3c0c) drop-shadow(0 10px 24px rgb(0 0 0/.6));transform:scale(2.6);opacity:0;white-space:nowrap}
.fin .gs i{position:absolute;left:0;right:0;top:50%;height:6px;background:linear-gradient(90deg,transparent,#fff1b8,transparent);transform:scaleX(0)}
.fin.p1 .gs b{animation:finSlam .5s cubic-bezier(.2,1.6,.4,1) forwards}.fin.p1 .gs i{animation:finLine .6s .15s ease-out forwards}
.fin.p2 .gs{animation:finOut .45s ease-in forwards}
@keyframes finSlam{0%{transform:scale(2.6);opacity:0}100%{transform:scale(1);opacity:1}}@keyframes finLine{0%{transform:scaleX(0);opacity:1}100%{transform:scaleX(1);opacity:0}}
@keyframes finOut{to{transform:translateY(-40vh) scale(.5);opacity:0}}
.fin .hd{margin:6px 0 2px;font:italic 900 15px system-ui,sans-serif;letter-spacing:.34em;color:#f2c230;opacity:0;transition:opacity .3s}.fin .gn{font-size:13px;color:#b8ad98;margin-bottom:12px;opacity:0;transition:opacity .3s}
.fin.p2 .hd,.fin.p2 .gn{opacity:1}
.fin .rows{width:100%;max-width:440px;display:flex;flex-direction:column;gap:7px}
.fin .row{display:grid;grid-template-columns:52px 46px 1fr auto;align-items:center;gap:8px;height:58px;padding:0 14px 0 6px;transform:translateX(110vw) skewX(-12deg);
 background:linear-gradient(90deg,#2b2740,#1b1828);border-left:5px solid #555;border-radius:6px;box-shadow:0 4px 0 rgb(0 0 0/.35)}
.fin .row>*{transform:skewX(12deg)}
.fin .row.in{transition:transform .42s cubic-bezier(.2,1.3,.4,1);transform:translateX(0) skewX(-12deg)}
.fin .row .rk{font:italic 900 34px/1 system-ui,sans-serif;text-align:center;color:#cfc8ff}.fin .row .rk small{font-size:14px;margin-left:1px}
.fin .row.r1{border-left-color:#f2c230;background:linear-gradient(90deg,#5a430f,#2a2010)}.fin .row.r1 .rk{background:linear-gradient(#fff1b8,#f2c230 55%,#b8862a);-webkit-background-clip:text;background-clip:text;color:transparent}
.fin .row.r2{border-left-color:#d6dbe3;background:linear-gradient(90deg,#3f4450,#22252d)}.fin .row.r2 .rk{color:#e8edf5}
.fin .row.r3{border-left-color:#c0773a;background:linear-gradient(90deg,#4a2d18,#241710)}.fin .row.r3 .rk{color:#e9a066}
.fin .row.me{outline:3px solid #ffe14d;outline-offset:2px;animation:finMe 1.2s ease-in-out infinite}.fin .row.me .nm::after{content:"YOU";margin-left:6px;padding:1px 6px;border-radius:4px;background:#ffe14d;color:#2a1a06;font:900 10px/1.5 system-ui,sans-serif;vertical-align:2px}
@keyframes finMe{50%{outline-color:#fff6b0;box-shadow:0 4px 0 rgb(0 0 0/.35),0 0 22px rgb(255 225 77/.45)}}
.fin .row .av{width:46px;height:46px;display:grid;place-items:center;overflow:hidden}.fin .row .av>*{transform:scale(.9)}
.fin .row .nm{font-weight:800;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.fin .row .sb{display:block;font-size:11px;font-weight:600;color:#b8ad98;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fin .row .gb{font:900 15px system-ui,sans-serif;color:#f2d68a;opacity:0;transform:scale(.4) skewX(12deg);transition:.3s cubic-bezier(.2,1.6,.4,1);white-space:nowrap}.fin .row .gb.on{opacity:1;transform:scale(1) skewX(12deg)}
.fin .gob{margin-top:16px;width:100%;max-width:440px;display:flex;align-items:center;gap:12px;padding:10px 16px;border-radius:14px;border:1px solid #6b5530;background:linear-gradient(180deg,#2a2232,#17131e);opacity:0;transform:translateY(16px);transition:.4s}
.fin .gob.on{opacity:1;transform:none}.fin .gob canvas{width:70px;height:70px;flex:none}.fin .gob b{display:block;font-size:13px;color:#d8cfbf}.fin .gob .ct{font:900 30px/1.1 system-ui,sans-serif;color:#f2c230}.fin .gob .ct small{font-size:13px;color:#b8ad98;margin-left:6px}
.fin .gob.flash{box-shadow:0 0 0 2px #f2c230,0 0 30px rgb(242 194 48/.5)}
.fin .acts{margin-top:16px;width:100%;max-width:440px;display:grid;gap:10px;opacity:0;transform:translateY(12px);transition:.4s;pointer-events:none}.fin .acts.on{opacity:1;transform:none;pointer-events:auto}
.fin .acts .btn{width:100%}.fin details{margin-top:12px;width:100%;max-width:440px;font-size:13px;color:#d8cfbf}.fin details summary{cursor:pointer;color:#f2d68a}.fin details table{width:100%;border-collapse:collapse;margin-top:6px}.fin details td{padding:4px;border-bottom:1px solid #332c3c}
.fin .skip{position:fixed;right:12px;bottom:max(12px,env(safe-area-inset-bottom));font-size:11px;color:#8a8070}`;
  let finGid = '', finEl = null, finBusy = false, finWait = [];
  const finFlush = () => { finBusy = false; const w = finWait.splice(0); w.forEach((f, i) => setTimeout(f, 500 + i * 300)) };
  function finaleEnd() { if (finEl) { const e = finEl; finEl = null; e.classList.remove('on'); setTimeout(() => e.remove(), 350) } }
  function finale(o) {
    if (!o || !o.gid || finGid === o.gid) return; finGid = o.gid; const again = gidList('mk_fin').includes(o.gid) || ((o.rows || []).some(r => r.me) && liveNow !== o.gid && !gidList('mk_live').includes(o.gid)); finaleEnd(); finBusy = true; setTimeout(() => { if (finBusy && !finEl) finFlush() }, 60000);
    putCss('finCss', FIN_CSS);
    const tmp = document.createElement('div'); tmp.innerHTML = o.html || '';
    const list = tmp.querySelector('.list'), tbl = tmp.querySelector('table.res'), hint = tmp.querySelector('.hint');
    const rows = (o.rows || []).slice().sort((a, b) => a.rank - b.rank);
    const el = document.createElement('div'); el.className = 'fin'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '結果発表');
    el.innerHTML = `<div class="gs"><b>GAME SET!</b><i></i></div><p class="hd">${again ? '前回の結果' : 'RESULTS'}</p><p class="gn">${esc(o.game || GAME_NAMES[THIS_GAME] || '')}</p>
<div class="rows">${rows.map(r => `<div class="row r${r.rank}${r.me ? ' me' : ''}"><span class="rk">${r.rank}<small>${['', 'st', 'nd', 'rd'][r.rank] || 'th'}</small></span><span class="av">${avatar(r.av || DEF_AV, 44, r.name)}</span><span style="min-width:0"><span class="nm">${esc(r.name || '')}</span>${r.sub ? `<span class="sb">${esc(r.sub)}</span>` : ''}</span><span class="gb">${again || r.cpu || r.gain == null ? '' : GOBLET + ' +' + r.gain}</span></div>`).join('')}</div>
<div class="gob" hidden><canvas width="140" height="140"></canvas><div><b>ゴブレット獲得</b><div class="ct"><span>+0</span><small></small></div></div></div>
<div class="acts">${list ? list.innerHTML : '<a class="btn" href="index.html">ホームに戻る</a>'}</div>
${tbl ? `<details hidden><summary>くわしい結果</summary>${tbl.outerHTML}${hint ? hint.outerHTML : ''}</details>` : ''}<span class="skip">タップでスキップ</span>`;
    el.querySelectorAll('.acts a.btn').forEach(a => { a.style.display = 'grid'; a.style.placeItems = 'center'; a.style.textDecoration = 'none' });
    let skip = again, done = false, stopG = null; const T = []; // 一度見た結果は演出なしで出す
    const wait = ms => new Promise(r => { if (skip) return r(); const t = setTimeout(r, ms); T.push([t, r]) });
    const doSkip = () => { if (done) return; skip = true; T.splice(0).forEach(([t, r]) => { clearTimeout(t); r() }) };
    el.addEventListener('click', e => { if (e.target.closest('.acts') && e.target.closest('button,a')) { setTimeout(finaleEnd, 50); return } if (!e.target.closest('details')) doSkip() });
    const start = async () => {
      document.body.appendChild(el); finEl = el; gidAdd('mk_fin', o.gid);
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on', 'p1')));
      try { kin() } catch (e) { }
      await wait(1500); el.classList.add('p2'); await wait(350);
      const rs = [...el.querySelectorAll('.row')];
      for (const r of rs) { r.classList.add('in'); await wait(170) }
      await wait(350); rs.forEach(r => r.querySelector('.gb').classList.add('on'));
      // ゴブレット
      const me = rows.find(r => r.me); let res = null;
      if (me && !me.cpu && o.award) { try { res = await Promise.race([Promise.resolve(typeof o.award === 'function' ? o.award() : o.award), new Promise(r => setTimeout(() => r(null), 5000))]) } catch (e) { } }
      const gob = el.querySelector('.gob');
      if (res && res.counted) {
        const gain = me.gain | 0, to = res.goblets | 0, from = Math.max(0, to - gain);
        gob.hidden = false; await wait(30); gob.classList.add('on'); try { stopG = gob3d(gob.querySelector('canvas')) } catch (e) { }
        const sp = gob.querySelector('.ct span'), sm = gob.querySelector('.ct small'); sm.textContent = `所持 ${from}`;
        await wait(450);
        for (let i = 1; i <= gain; i++) { sp.textContent = '+' + i; sm.textContent = `所持 ${from + i}`; try { kin() } catch (e) { } await wait(gain > 8 ? 60 : 160) }
        sp.textContent = '+' + gain; sm.textContent = `所持 ${to}`; gob.classList.add('flash'); setTimeout(() => gob.classList.remove('flash'), 600);
        await wait(500);
      }
      done = true; el.querySelector('.skip').remove(); el.querySelector('.acts').classList.add('on'); const dt = el.querySelector('details'); if (dt) dt.hidden = false; finFlush();
    };
    // 最後の演出（カード・爆発など）が終わるのを待ってから始める
    const t0 = Date.now(), poll = () => { if (finGid !== o.gid) return; if (!o.ready || o.ready() || Date.now() - t0 > 45000) setTimeout(start, again ? 300 : 1300); else setTimeout(poll, 200) }; poll();
    if (o.alive) { const iv = setInterval(() => { if (!finEl && done) { clearInterval(iv); return } if (!o.alive()) { clearInterval(iv); if (finEl === el) finaleEnd() } }, 800) }
    const ob = setInterval(() => { if (done && !document.body.contains(el)) { stopG && stopG(); stopG = null; clearInterval(ob) } }, 2000);
  }
  function gobToast(from, to, title = 'ゴブレットを獲得しました！') {
    return new Promise(res => {
      if (!document.getElementById('gtCss')) { const st = document.createElement('style'); st.id = 'gtCss'; st.textContent = GT_CSS; document.head.appendChild(st) }
      const el = document.createElement('div'); el.className = 'gtoast'; el.setAttribute('role', 'status');
      el.innerHTML = `<canvas width="140" height="140"></canvas><div><b></b><div class="gc">${GOBLET}<span>所持</span><span class="gn"></span></div></div>`;
      el.querySelector('b').textContent = title; const gn = el.querySelector('.gn'); gn.textContent = from;
      document.body.appendChild(el); const stop = gob3d(el.querySelector('canvas'));
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
      setTimeout(() => { gn.textContent = to; gn.classList.add('up'); el.classList.add('flash'); kin(); setTimeout(() => el.classList.remove('flash'), 500) }, 1000);
      setTimeout(() => { el.classList.remove('on'); setTimeout(() => { stop(); el.remove(); res() }, 550) }, 4200);
    });
  }

  return {
    VERSION: '78', openFriend, live, pacer, cardFx, skipAhead, boxCss, openMissions, stampRoom, finale, finaleEnd, NP_CSS, plate: plateHtml, PLATES, openNews, openGifts, boxCounts, onBox, gobToast, openGacha, openAchievements, achSummary, _gob3d: gob3d, spin3d, icon, achList, ready, CSS, avatar, spin, GOBLET, award, openWardrobe, openInvite, isAdmin: () => admin, listenPending, approve, reject, listenMembers, revoke, listenFriends, listenRequests, sendRequest, acceptRequest, declineRequest, removeFriend, fmtCode, titleOf,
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

// ---------- 日本語の改行位置をそろえる ----------
// スマホやブラウザによって改行の位置がばらばらにならないよう、文を「文節」ごとに区切り、
// 区切りの位置（<wbr>）でだけ改行する。ことばの途中では改行しない
(() => {
  if (!window.Intl || !Intl.Segmenter || !window.MutationObserver) return;
  let seg; try { seg = new Intl.Segmenter('ja', { granularity: 'word' }) } catch (e) { return }
  const JA = /[぀-ヿ㐀-鿿]/, HIRA = /^[ぁ-ゟー]+$/, ENDP = /[ぁ-ゟ、。！？!?）」』…・ー]$/,
    NOSTART = /^[、。！？!?）」』…ー・\s]/, PRE = /^(この|その|あの|どの|こんな|そんな|あんな|どんな)$/;
  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'CODE', 'PRE', 'CANVAS', 'TITLE', 'NOSCRIPT']);
  const done = new WeakSet();
  const split = t => {
    const s = [...seg.segment(t)].map(x => x.segment), out = []; let cur = '';
    for (const w of s) {
      const brk = cur && ((PRE.test(w)) || (!HIRA.test(w) && !NOSTART.test(w) && ENDP.test(cur) && !(cur.length <= 2 && !/[、。！？!?]$/.test(cur)) && !(HIRA.test(cur) && cur.length <= 3) && !/^[（「『【]$/.test(cur.slice(-1))));
      if (brk) { out.push(cur); cur = w } else cur += w;
    }
    if (cur) out.push(cur); return out;
  };
  const fix = n => {
    if (done.has(n)) return; const t = n.nodeValue, p = n.parentNode;
    if (!p || !t || t.length < 6 || !JA.test(t) || SKIP.has(p.nodeName) || p.closest && p.closest('svg,[contenteditable]')) return;
    try { const ws = getComputedStyle(p).whiteSpace; if (ws === 'nowrap' || ws === 'pre') { done.add(n); return } } catch (e) { }
    const parts = split(t); done.add(n); if (parts.length < 2) { p.classList && p.classList.add('jpw'); return }
    const f = document.createDocumentFragment();
    parts.forEach((x, i) => { if (i) f.appendChild(document.createElement('wbr')); const tn = document.createTextNode(x); done.add(tn); f.appendChild(tn) });
    p.classList && p.classList.add('jpw'); p.replaceChild(f, n);
  };
  const walk = root => {
    if (root.nodeType === 3) { fix(root); return }
    if (root.nodeType !== 1 || SKIP.has(root.nodeName)) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), L = []; let x; while ((x = w.nextNode())) L.push(x); L.forEach(fix);
  };
  const st = document.createElement('style'); st.textContent = '.jpw{word-break:keep-all;overflow-wrap:anywhere;line-break:strict}'; document.head.appendChild(st);
  const go = () => { walk(document.body); new MutationObserver(ms => { for (const m of ms) { if (m.type === 'characterData') fix(m.target); else m.addedNodes.forEach(walk) } }).observe(document.body, { childList: true, subtree: true, characterData: true }) };
  if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
})();
try { (document.head ? (() => { if (!document.getElementById('npCss')) { const st = document.createElement('style'); st.id = 'npCss'; st.textContent = window.Orige.NP_CSS; document.head.appendChild(st) } })() : 0) } catch (e) { }
