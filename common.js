// オリゲ祭り 共通設定
// ▼▼▼ Firebaseの「設定（firebaseConfig）」をここにはり付け ▼▼▼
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

// 全ゲーム共通の部品：Firebase接続・匿名ログイン・名前・サーバー時刻
window.Orige = (() => {
  const store = {
    get(k, d) { try { return localStorage.getItem(k) ?? d } catch (e) { return d } },
    set(k, v) { try { localStorage.setItem(k, v) } catch (e) {} }
  };
  let offset = 0;
  const ready = new Promise((resolve, reject) => {
    if (!CFG.apiKey || CFG.apiKey.includes('ここ')) return reject({ code: 'no-config' });
    try {
      firebase.initializeApp(CFG);
      const db = firebase.database();
      db.ref('.info/serverTimeOffset').on('value', s => { offset = s.val() || 0 });
      firebase.auth().onAuthStateChanged(u => { if (u) resolve({ db, uid: u.uid }) });
      firebase.auth().signInAnonymously().catch(reject);
    } catch (e) { reject(e) }
  });
  return {
    ready,
    now: () => Date.now() + offset,
    getName: () => store.get('orige_name', ''),
    setName: n => store.set('orige_name', n),
    errorText(e) {
      if (e && e.code === 'no-config') return 'まだFirebaseの設定値が入っていません。common.js の CFG に設定をはり付けてね。';
      if (e && String(e.code).startsWith('auth/')) return 'ログインに失敗しました（' + e.code + '）。Firebaseで「匿名」ログインを有効にしてね。';
      return 'オンラインにつながりませんでした（' + ((e && (e.code || e.message)) || e) + '）';
    }
  };
})();
