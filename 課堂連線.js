/* =====================================================================
   課堂連線：學生網頁（開始這裏.html）、互動教學網頁、老師的「課堂數據.html」共用這個檔案。
   老師只需改一處：把 Firebase 專案設定貼在下面 FIREBASE_CONFIG，取代 null。
   未貼（null）＝示範模式：數據只留在這部電腦的 Chrome，可用來預習，但學生的電腦連不上老師。
   ===================================================================== */

/* ↓↓↓ 老師：在 Firebase 主控台「專案設定 → 一般 → 你的應用程式 → SDK 設定」複製 firebaseConfig，
       整段貼在等號後面（要有 databaseURL 一行），例如：
   const FIREBASE_CONFIG = {
     apiKey: "……",
     authDomain: "……",
     databaseURL: "https://……firebasedatabase.app",
     projectId: "……",
     appId: "……"
   };
*/
const FIREBASE_CONFIG = {   // 2026-12-11 設定：專案 web-nav-6c（新加坡）。改回 null 即回到示範模式
  apiKey: "AIzaSyDcU8B89hZzRSokDxfMQhpDgKhM-Dm5SwI",
  authDomain: "web-nav-6c.firebaseapp.com",
  databaseURL: "https://web-nav-6c-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "web-nav-6c",
  storageBucket: "web-nav-6c.firebasestorage.app",
  messagingSenderId: "46251915099",
  appId: "1:46251915099:web:2e5383cf23463090558c7e"
};
/* ↑↑↑ 只改上面這一段 ↑↑↑ */

const LESSON_ID = 'web-nav-6C';   // 數據放在 Realtime Database 的 lessons/web-nav-6C

const Live = (() => {
  const SDK = 'https://www.gstatic.com/firebasejs/13.4.0/';
  const KEY = 'navLive:studio3:' + LESSON_ID;
  let tree = {}, status = 'connecting', ref = null, everOnline = false, loaded = false;   // loaded：已收到第一次數據
  const watchers = new Set(), statusers = new Set();
  const emit = () => watchers.forEach(f => { try { f(tree); } catch (e) { console.error(e); } });
  const setStatus = s => { if (s === status) return; status = s; statusers.forEach(f => { try { f(s); } catch (e) { console.error(e); } }); };
  const keys = p => String(p || '').split('/').filter(Boolean);
  const getIn = (o, p) => keys(p).reduce((x, k) => (x && typeof x === 'object') ? x[k] : undefined, o);
  const copy = v => v == null ? v : JSON.parse(JSON.stringify(v));
  function setIn(o, p, v) {
    const k = keys(p);
    if (!k.length) return v == null ? {} : v;
    let x = o;
    for (let i = 0; i < k.length - 1; i++) { if (!x[k[i]] || typeof x[k[i]] !== 'object') x[k[i]] = {}; x = x[k[i]]; }
    if (v == null) delete x[k[k.length - 1]]; else x[k[k.length - 1]] = v;
    return o;
  }
  const loadScript = src => new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = src; s.onload = ok; s.onerror = () => no(new Error('載入失敗：' + src));
    document.head.appendChild(s);
  });
  function localLoad() { loaded = true; try { tree = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { /* 不能用 localStorage：只留在記憶體 */ } }
  function localSave() { try { localStorage.setItem(KEY, JSON.stringify(tree)); } catch (e) {} emit(); }
  let started = false;
  async function start() {
    if (started) return; started = true;
    if (!FIREBASE_CONFIG) {
      localLoad();
      addEventListener('storage', e => { if (e.key === KEY) { localLoad(); emit(); } });
      setStatus('local'); emit();
      return;
    }
    setTimeout(()=>{if(status==='connecting'&&!everOnline)setStatus('offline')},8000);
    try {
      if (typeof firebase === 'undefined' || !firebase.database) {
        await loadScript(SDK + 'firebase-app-compat.js');
        await loadScript(SDK + 'firebase-database-compat.js');
      }
      const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(FIREBASE_CONFIG);
      const db = firebase.database(app);
      ref = db.ref('lessons/' + LESSON_ID);
      db.ref('.info/connected').on('value', s => {
        if (s.val()) { everOnline = true; setStatus('online'); } else if (everOnline) setStatus('offline');
      });
      ref.on('value', s => { loaded = true; tree = s.val() || {}; emit(); }, err => { console.error(err); setStatus('denied'); });
    } catch (e) { console.error(e); setStatus('failed'); }
  }
  function write(p, v, merge) {
    if (ref) {
      const r = keys(p).length ? ref.child(keys(p).join('/')) : ref;
      const job = v == null ? r.remove() : merge ? r.update(v) : r.set(v);
      return job.catch(e => { console.error(e); setStatus('denied'); throw e; });
    }
    if (status === 'local') {
      if (v != null && merge) tree = setIn(tree, p, Object.assign({}, getIn(tree, p) || {}, copy(v)));
      else tree = setIn(tree, p, copy(v));
      localSave();
      return Promise.resolve();
    }
    return Promise.reject(new Error('未連線'));
  }
  return {
    start,
    set: (p, v) => write(p, v),
    update: (p, v) => write(p, v, true),
    remove: p => write(p, null),
    get: p => getIn(tree, p),
    watch(f) { watchers.add(f); f(tree); },
    onStatus(f) { statusers.add(f); f(status); },
    get status() { return status; },
    get canWrite() { return status === 'local' || status === 'online' || (status === 'offline' && everOnline); },
    get configured() { return !!FIREBASE_CONFIG; },
    get loaded() { return loaded; }
  };
})();

const sKey = n => 's' + String(n).padStart(2, '0');
const LIVE_TEXT = {
  connecting: '連線中…', online: '已連線', offline: '連線中斷，恢復後自動送出',
  failed: '未能連線', denied: '資料庫拒絕存取', local: '示範模式（只在這部電腦）'
};

/* 答案及統計（投影網頁和課堂數據頁共用） */
const KEY_ANS = {A: 'about.html', q1: 'C', q2: 'A'};
const A_OPTS = ['學校介紹', 'about', 'about.html', 'index.html'];
const LiveStat = {
  list(t, part) {
    const o = (t || {})[part] || {};
    return Object.keys(o).filter(k => /^s\d\d$/.test(k) && o[k]).sort().map(k => [+k.slice(1), o[k]]);
  },
  logged(t) { return this.list(t,'students').filter(([,x])=>!x.left).length; },
  expected(t){const n=Number(t?.now?.size);return Number.isInteger(n)&&n>=1&&n<=50?n:0},
  denominator(t,n){return Math.max(this.expected(t),this.logged(t),n)},
  verdict(t,n,k,num,den){
    const size=this.expected(t), count=this.denominator(t,n), min=Math.ceil(count*num/den);
    if (!size) return '請在教師數據頁填實到人數';
    if (count>size) return '登記或交卷超出實到，請核對學號';
    if (n<count) return '待交 '+(count-n)+' 人，暫不判定（門檻 '+min+' 人）';
    return '';
  },
  A(t) {
    const r = this.list(t, 'A'), dist = {};
    A_OPTS.forEach(v => { dist[v] = 0; });
    r.forEach(([, x]) => { if (x.v in dist) dist[x.v]++; });
    return {n: r.length, ok: dist[KEY_ANS.A], dist};
  },
  C(t) {
    const r = this.list(t, 'C').filter(([, answer]) => answer.quizVersion === 2), q1 = {A: 0, B: 0, C: 0}, q2 = {A: 0, B: 0, C: 0};
    let both = 0;
    r.forEach(([, x]) => {
      if (x.q1 in q1) q1[x.q1]++;
      if (x.q2 in q2) q2[x.q2]++;
      if (x.q1 === KEY_ANS.q1 && x.q2 === KEY_ANS.q2) both++;
    });
    return {n: r.length, both, q1, q2};
  },
  P(t) {
    const r = this.list(t, 'P');
    return {
      b: r.filter(([, x]) => x.b).length, h: r.filter(([, x]) => x.h).length, x: r.filter(([, x]) => x.x).length,
      help: r.filter(([, x]) => x.help).map(([n]) => n)
    };
  },
  passB: x => x?.kind==='compare' ? ['核對無誤','已修改再試'].includes(x.result) : !!x && ['一致','修正後一致'].includes(x.same) && ['s1','s2','s3','s4','s5','s6'].every(s => x[s] === '一次直達' || x[s] === '修正後直達'),
  B(t) {
    const r = this.list(t, 'B');
    return {n: r.length, pass: r.filter(([, x]) => this.passB(x)).length};
  }
};
