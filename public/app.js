/* ===== Exam Room — SPA ===== */
'use strict';

const $ = (s, r) => (r || document).querySelector(s);
const app = $('#app');

/* ---------- utils ---------- */
const bn = n => String(n); // English UI → western digits
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtTime = sec => {
  sec = Math.max(0, Math.round(sec));
  const m = Math.floor(sec / 60), s = sec % 60;
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
};
const ABC = ['A', 'B', 'C', 'D'];

/* ---------- math-aware voice formatting ----------
   When Math mode is ON, recognized speech is rewritten into proper
   math notation: "square root of three divided by two" → "√3 ÷ 2",
   "x squared plus y squared equals" → "x² + y² =", "30 degrees" → "30°",
   "বর্গমূল ষোলো ভাগে চার" → "√16 ÷ 4", "সাইন" → "sin", "থিটা" → "θ" etc. */
const EN_NUM = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const BN_NUM = [
  ['দুইশ', 200], ['তিনশ', 300], ['চারশ', 400], ['পাঁচশ', 500], ['একশ', 100], ['হাজার', 1000],
  ['শূন্য', 0], ['এগারো', 11], ['চৌদ্দ', 14], ['পনেরো', 15], ['আঠারো', 18], ['সতেরো', 17], ['ষোলো', 16], ['তেরো', 13], ['বারো', 12], ['ঊনিশ', 19],
  ['পঞ্চাশ', 50], ['চল্লিশ', 40], ['সত্তর', 70], ['নব্বই', 90], ['এক', 1], ['দুই', 2], ['তিন', 3], ['চার', 4], ['পাঁচ', 5], ['ছয়', 6], ['সাত', 7], ['আট', 8], ['নয়', 9], ['দশ', 10], ['বিশ', 20], ['ত্রিশ', 30], ['ষাট', 60], ['আশি', 80]
];
const isBnCh = ch => !!ch && ch.charCodeAt(0) >= 0x0980 && ch.charCodeAt(0) <= 0x09FF;
/* replace a Bangla word only when it stands alone (not inside a bigger Bangla word) */
function bnReplace(s, word, repl) {
  let out = '', i = 0;
  while (true) {
    const j = s.indexOf(word, i);
    if (j < 0) { out += s.slice(i); return out; }
    const before = j > 0 ? s[j - 1] : '';
    const after = s[j + word.length] || '';
    out += s.slice(i, j);
    if (isBnCh(before) || isBnCh(after)) out += word;
    else out += repl;
    i = j + word.length;
  }
}
function formatMath(text) {
  let s = String(text || '');
  const SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
  const sup = n => { const t = String(n); return t.length === 1 ? (SUP[t] || '^' + t) : '^' + t; };
  // wrap a base expression in parens when it's multi-part ("x + y" → "(x + y)²")
  const wrapBase = b => {
    b = String(b || '').trim().replace(/\s+/g, ' ')
      .replace(/^(?:ok|so|pro|well|the\s+answer\s+is|answer\s+is|it\s+is|that\s+is|there\s+is)\s+/i, '');
    if (!b) return '';
    if (/^\([^()]*\)$/.test(b)) return b;
    return /[\s+×÷=<>^/|-]/.test(b) ? '(' + b + ')' : b;
  };
  // 1) English number phrases → digits ("twenty one" → 21, "one hundred" → 100)
  const ENW = 'zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety';
  s = s.replace(new RegExp('\\b(' + ENW + ')([\\s-]+(?:' + ENW + '|hundred|thousand))*\\b', 'gi'), m => {
    const parts = m.toLowerCase().split(/[\s-]+/);
    let total = 0, cur = 0;
    for (const w of parts) {
      if (w === 'hundred') cur = (cur || 1) * 100;
      else if (w === 'thousand') { total = (total + cur) * 1000; cur = 0; }
      else cur += EN_NUM[w] || 0;
    }
    return String(total + cur);
  });
  // 2) decimals: "three point five" → 3.5
  s = s.replace(/\b(\d+)\s+point\s+(\d+)\b/gi, '$1.$2');
  // 3) speech punctuation & line breaks
  s = s.replace(/\b(?:new|next)\s*line\b/gi, '\n');
  s = s.replace(/\bcomma\b/gi, ',');
  s = s.replace(/\bfull\s+stop\b/gi, '.');
  s = s.replace(/\bquestion\s+mark\b/gi, '?');
  s = s.replace(/কমা/g, ',');
  // 4) spoken brackets
  s = s.replace(/\b(?:open|left)\s+(?:bracket|parenthesis|parentheses)\b/gi, '(');
  s = s.replace(/\b(?:close|closing|right)\s+(?:bracket|parenthesis|parentheses)\b/gi, ')');
  // 5) English phrases / words (longest & most specific first)
  const EN = [
    [/\bcube\s+root\s+(?:of\s+)?/gi, '∛'],
    [/\b(?:greater|more)\s+than\s+or\s+equal\s+to\b/gi, '≥'],
    [/\b(?:less|smaller)\s+than\s+or\s+equal\s+to\b/gi, '≤'],
    [/\bnot\s+equal\s+to\b/gi, '≠'],
    [/\bplus\s+minus\b/gi, '±'],
    [/\bnatural\s+log(?:arithm)?\b/gi, 'ln'],
    [/\b(?:is\s+)?(?:equal\s+to|equals)\b/gi, '='],
    [/\bdivided\s+by\b/gi, '÷'],
    [/\bmultiplied\s+by\b/gi, '×'],
    [/\bto\s+the\s+power(?:\s+of)?\b/gi, '^'],
    [/\bpower(?:\s+of)?\s+(\d+)\b/gi, '^$1'],
    [/\bsquare\s+root\s+(?:of\s+)?/gi, '√'],
    [/\broot\s+(?:of\s+)?/gi, '√'],
    [/\b(?:greater|more)\s+than\b/gi, '>'],
    [/\b(?:less|smaller)\s+than\b/gi, '<'],
    [/\bpercent(?:age)?\b/gi, '%'],
    [/\bdegrees?\b/gi, '°'],
    [/\bapproximately\b|\bapprox\b/gi, '≈'],
    [/\bplus\b/gi, '+'],
    [/\bminus\b/gi, '-'],
    [/\btimes\b/gi, '×'],
    [/\b(\d+|[a-z])\s+factorial\b/gi, '$1!'],
    [/\bfactorial\b/gi, '!'],
    [/\b(\d+|\))\s+into\s+(\d+|\()/g, '$1 × $2'],
    [/\b([a-z0-9)])\s+upon\s+([a-z0-9(])/gi, '$1 / $2'],
    [/\blog(?:arithm)?\b/gi, 'log'],
    [/\bsine\b/gi, 'sin'], [/\bcosine\b/gi, 'cos'], [/\btangent\b/gi, 'tan'],
    [/\bcosecant\b/gi, 'cosec'], [/\bsecant\b/gi, 'sec'], [/\bcotangent\b/gi, 'cot'],
    [/\btheta\b/gi, 'θ'], [/\balpha\b/gi, 'α'], [/\bbeta\b/gi, 'β'], [/\bgamma\b/gi, 'γ'],
    [/\bphi\b/gi, 'φ'], [/\bpi\b/gi, 'π'], [/\bomega\b/gi, 'ω'], [/\bdelta\b/gi, 'δ'],
    [/\binfinity\b/gi, '∞'],
    [/\bsquared\b/gi, '²'], [/\bcubed\b/gi, '³']
  ];
  for (const [re, r] of EN) s = s.replace(re, r);
  // 6) square / cube of an expression — whole square wraps the base in parens
  s = s.replace(/(.+?)\s+(?:whole\s+square(?:ed)?|হোল\s*স্কয়ার|সম্পূর্ণ\s*বর্গ)/gi, (m, base) => wrapBase(base) + '²');
  s = s.replace(/\bsquare\s+of\s+(.+?)(?=\s+=\s|\s+(?:equals|and|but|then|is|to)\b|[,.!?;]|$)/gi, (m, base) => wrapBase(base) + '²');
  // Bangla genitive: "চারের বর্গ" / "দুইয়ের ঘন" → 4² / 2³ (ঘনমূল untouched)
  s = s.replace(/(\S+?)(?:য়|য়)?(?:ের|এর)\s+বর্গ/g, (m, base) => wrapBase(base) + '²');
  s = s.replace(/(\S+?)(?:য়|য়)?(?:ের|এর)\s+ঘন(?!মূল)/g, (m, base) => wrapBase(base) + '³');
  s = s.replace(/\bsquare(?:s)?\b/gi, '²');
  // 7) Bangla phrases (boundary-checked so বিভাগ / কসাইন etc. stay intact)
  const BN = [
    ['বড় সমান', '≥'], ['ছোট সমান', '≤'], ['বড় বা সমান', '≥'], ['ছোট বা সমান', '≤'],
    ['সমান নয়', '≠'], ['বর্গমূল', '√'], ['ঘনমূল', '∛'], ['স্কয়ার রুট', '√'], ['শতাংশ', '%'], ['শতকরা', '%'],
    ['ডিগ্রি', '°'], ['কোট্যানজেন্ট', 'cot'], ['ট্যানজেন্ট', 'tan'], ['কসাইন', 'cos'], ['সাইন', 'sin'],
    ['সেক্যান্ট', 'sec'], ['লগারিদম', 'log'], ['ওমেগা', 'ω'], ['থিটা', 'θ'], ['আলফা', 'α'], ['বিটা', 'β'], ['পাই', 'π'], ['ফাই', 'φ'],
    ['ভাগে', '÷'], ['ভাগ', '÷'], ['গুণে', '×'], ['গুণ', '×'], ['প্লাস', '+'], ['মাইনাস', '-'], ['বিয়োগ', '-'],
    ['সমান', '='], ['ঘাত', '^'], ['এর বর্গ', '²'], ['এর ঘন', '³'], ['বর্গ', '²']
  ];
  for (const [w, r] of BN) s = bnReplace(s, w, r);
  // 8) Bangla number words → digits (longest first)
  for (const [w, n] of BN_NUM) s = bnReplace(s, w, String(n));
  // 9) powers: base^N → superscript (x ^5 → x⁵, up to ⁹, larger → ^10)
  s = s.replace(/([\w)])\s*\^\s*(\d+)/g, (m, b, n) => b + sup(n));
  // 10) cleanup → tidy math notation (keeps line breaks)
  s = s.replace(/[^\S\n]*([+×÷=≥≤≠<>^/])[^\S\n]*/g, ' $1 ');
  s = s.replace(/[^\S\n]+([°²³⁴⁵⁶⁷⁸⁹⁰¹%∛≈!,.])/g, '$1');
  s = s.replace(/√[^\S\n]*/g, '√');
  s = s.replace(/\(\s+/g, '(').replace(/\s+\)/g, ')');
  s = s.split('\n').map(l => l.replace(/[ \t]+/g, ' ').trim()).join('\n').trim();
  return s;
}

function toast(msg, type, ms) {
  const wrap = $('#toast-wrap');
  const el = document.createElement('div');
  el.className = 'toast' + (type ? ' ' + type : '');
  el.textContent = msg;
  wrap.appendChild(el);
  const T = ms || 2600;
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; }, T - 400);
  setTimeout(() => el.remove(), T);
}

async function api(path, opts) {
  opts = Object.assign({}, opts || {});
  const headers = { 'Content-Type': 'application/json' };
  if (opts.t) { const tk = (typeof getTTok === 'function') ? getTTok() : ''; if (tk) headers['x-token'] = tk; }
  delete opts.t;
  const res = await fetch(path, Object.assign({ headers }, opts));
  let data;
  try { data = await res.json(); } catch (e) { data = { ok: false, message: 'Server not responding' }; }
  if (!res.ok || data.ok === false) throw Object.assign(new Error(data.message || 'Error'), { data, status: res.status });
  return data;
}

function copyText(t, msg) {
  const done = () => toast(msg || 'Copied ✓', 'ok');
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(t).then(done).catch(() => fallback());
  } else fallback();
  function fallback() {
    const ta = document.createElement('textarea');
    ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { toast('Could not copy', 'err'); }
    ta.remove();
  }
}

/* student session per room */
const sidKey = code => 'er_sid_' + code;
const getSid = code => sessionStorage.getItem(sidKey(code)) || '';
const setSid = (code, sid) => sessionStorage.setItem(sidKey(code), sid);

/* ---------- global state / cleanup ---------- */
const S = {
  timer: null, poll: null, saveIv: null,
  exam: null, // {code, questions, endAt, startedAt, answers, cur, dirty, submitting}
  result: null,
  author: [], // teacher's draft questions for current room
  voiceLang: (function () { try { return localStorage.getItem('er_vlang') || 'bn-BD'; } catch (e) { return 'bn-BD'; } })(),
  mathMode: (function () { try { return localStorage.getItem('er_vmath') === '1'; } catch (e) { return false; } })()
};
function clearTimers() {
  ['timer', 'poll', 'saveIv'].forEach(k => { if (S[k]) { clearInterval(S[k]); S[k] = null; } });
  window.onbeforeunload = null;
}

/* ---------- router ---------- */
function route() {
  clearTimers();
  const h = (location.hash || '#/').replace(/^#/, '');
  const p = h.split('/').filter(Boolean); // ['exam','CODE'] etc.
  app.className = '';
  window.scrollTo(0, 0);
  try {
    if (p.length === 0) {
      // logged in → straight into your own screen, never the landing page
      const role = lsGet('er_role', '');
      if (getToken() && !(role === 't' && getTTok())) return location.replace('#/student');
      if (getTTok()) return location.replace('#/teacher');
      viewHome();
      tryResume().then(r => {
        if (!r || (location.hash || '#/').replace(/^#\/?/, '') !== '') return;
        if (r.student) location.replace('#/student');
        else if (r.teacher) location.replace('#/teacher');
      });
      return;
    }
    if (p[0] === 'teacher') return viewTeacher(p[1] ? p[1].toLowerCase() : '');
    if (p[0] === 'r' && p[1]) return viewRoom(p[1].toUpperCase(), p[2]);
    if (p[0] === 'student') return viewStudentHub(undefined, ({ badges: 'badges', me: 'account', alerts: 'alerts' })[p[1]] || 'home');
    if (p[0] === 'join') return viewStudentJoin(p[1] ? p[1].toUpperCase() : '');
    if (p[0] === 'exam' && p[1]) return viewExam(p[1].toUpperCase());
    if (p[0] === 'board' && p[1]) return viewBoard(p[1].toUpperCase());
    return viewHome();
  } catch (e) {
    console.error(e);
    viewHome();
    toast(e.message || 'Something went wrong', 'err');
  }
}
window.addEventListener('hashchange', route);

function go(hash) { location.hash = hash; }

/* =========================================================
   HOME
========================================================= */
function viewHome() {
  app.innerHTML = `
  <div class="hero center">
    <div class="blob b1"></div><div class="blob b2"></div>
    <div class="brand-mark">📚</div>
    <div class="eyebrow">✨ Live MCQ exams</div>
    <h2>Exam <span class="grad">Room</span></h2>
    <p>One permanent room for every teacher — exams, class progress board and live results on any phone or computer.</p>
  </div>
  <div class="roles">
    <button class="role-card t" onclick="go('#/teacher')">
      <span class="tag">Teacher</span>
      <span class="emoji">👨‍🏫</span>
      <h3>Teacher</h3>
      <p>Your own permanent room — 5 exams, live leaderboard, class progress</p>
      <span class="go">Open panel →</span>
    </button>
    <button class="role-card s" onclick="go('#/student')">
      <span class="tag">Student</span>
      <span class="emoji">🎓</span>
      <h3>Students</h3>
      <p>Join up to 5 teachers, take exams, earn XP &amp; badges</p>
      <span class="go">Start now →</span>
    </button>
  </div>
  <div class="features">
    <div class="feat"><div class="fi">⚡</div><b>Live results</b><span>Leaderboard updates instantly</span></div>
    <div class="feat"><div class="fi">🎤</div><b>Voice typing</b><span>Speak questions in বাংলা or English</span></div>
    <div class="feat"><div class="fi fi-bdg">${tierBadge('gold', 30)}</div><b>Ranks &amp; badges</b><span>Podium, medals and tiers</span></div>
  </div>
  <div class="steps">
    <h4>🚀 How it works</h4>
    <div class="step"><span class="sn">1</span><p><b>Teacher</b> creates a room and adds questions — import a link, type or speak them.</p></div>
    <div class="step"><span class="sn">2</span><p>Copy the room code and send it to your students.</p></div>
    <div class="step"><span class="sn">3</span><p>Students answer, submit and instantly see their score, rank and solutions.</p></div>
  </div>
  <button class="install-btn" id="install-btn">📲 Install app — use it like a real app</button>
  <div class="landing-foot">Works on mobile &amp; computer · Android &amp; iOS ✓</div>
  `;
  const ib = $('#install-btn');
  if (ib) {
    const standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone;
    if (standalone) { ib.textContent = '✅ App already installed'; ib.disabled = true; ib.style.opacity = '.7'; ib.style.cursor = 'default'; }
    else ib.onclick = () => {
      if (deferredInstall) { const d = deferredInstall; deferredInstall = null; d.prompt(); }
      else toast('📲 Install: iPhone → Share → "Add to Home Screen" · Android → menu → Install app', 'ok', 6500);
    };
  }
}

/* =========================================================
   TEACHER — account (log in once, stays logged in until "Log out")
========================================================= */
const getTTok = () => { try { return localStorage.getItem('er_ttok') || ''; } catch (e) { return ''; } };
const setTTok = t => { try { t ? localStorage.setItem('er_ttok', t) : localStorage.removeItem('er_ttok'); } catch (e) {} };
const getTProf = () => { try { return JSON.parse(localStorage.getItem('er_tprof') || 'null'); } catch (e) { return null; } };
const setTProf = p => { try { p ? localStorage.setItem('er_tprof', JSON.stringify(p)) : localStorage.removeItem('er_tprof'); } catch (e) {} };
const tApi = (path, body) => api(path, { t: 1, method: 'POST', body: JSON.stringify(body || {}) });
const avaImg = (src, init) => `<img src="${esc(src)}" alt="" loading="lazy" onerror="this.parentNode.textContent='${init}'">`;

async function viewTeacher(mode) {
  if (!getTTok()) {
    const myHash = location.hash;
    app.innerHTML = '<div class="sx-splash"><div class="brand-mark">📚</div><div class="sx-spin"></div></div>';
    await tryResume();
    if (location.hash !== myHash) return;
  }
  if (getTTok()) { setRole('t'); return viewTeacherRoom('', mode); }
  renderTeacherAuth(mode === 'signup' ? 'signup' : 'login');
}

function renderTeacherAuth(mode) {
  const reg = mode === 'signup';
  app.className = '';
  app.innerHTML = `
  <div class="join-hero t-hero">
    <div class="blob b1"></div><div class="blob b2"></div>
    <button class="hero-back" onclick="setRole('');go('#/')" title="Home">←</button>
    <span class="em">👨‍🏫</span>
    <h2>${reg ? 'Create your teacher account' : 'Teacher log in'}</h2>
    <p>${reg ? 'You get one permanent room — up to 5 exams at a time' : 'Log in once — you stay logged in until you log out'}</p>
  </div>
  <div class="join-form">
    <div class="card sh-auth">
      <div class="sh-tabs">
        <button class="vbtn ${reg ? '' : 'on'}" id="ta-to-login">Log in</button>
        <button class="vbtn ${reg ? 'on' : ''}" id="ta-to-reg">Sign up</button>
      </div>
      ${reg ? `<div class="field"><label>Your name</label>
        <input class="input" id="ta-name" maxlength="40" placeholder="e.g. Rahim Sir" autocomplete="name"></div>` : ''}
      <div class="field"><label>Email address</label>
        <input class="input" id="ta-email" type="email" placeholder="you@gmail.com" autocomplete="email"></div>
      <div class="field"><label>Password</label>
        <div class="pw-wrap"><input class="input" id="ta-pass" type="password" placeholder="At least 6 characters" autocomplete="${reg ? 'new-password' : 'current-password'}"><button type="button" class="pw-eye" id="ta-eye" title="Show password">👁</button></div></div>
      ${reg ? `<div class="field"><label>Teacher code</label>
        <input class="input code" id="ta-code" maxlength="40" placeholder="Code from the app owner" autocomplete="off">
        <div class="hint">Only teachers with this code can open a room — students can't sign up here.</div></div>` : ''}
      <button class="btn btn-primary" id="ta-go">${reg ? '🏫 Create my room' : '🔓 Log in'}</button>
      <div class="hint center mt-s">${reg ? 'Already a teacher here? Switch to “Log in”.' : 'First time? Switch to “Sign up”.'}</div>
    </div>
    <div class="t-perks">
      <div><span>🏫</span><b>1 permanent room</b><small>Same code forever</small></div>
      <div><span>📝</span><b>5 exams at once</b><small>Auto-deleted after 24 h</small></div>
      <div><span>🏆</span><b>Class progress</b><small>XP, badges &amp; top student</small></div>
    </div>
  </div>
  <div class="gap-m"></div>`;
  $('#ta-to-login').onclick = () => renderTeacherAuth('login');
  $('#ta-to-reg').onclick = () => renderTeacherAuth('signup');
  $('#ta-eye').onclick = () => { const p = $('#ta-pass'); p.type = p.type === 'password' ? 'text' : 'password'; };
  const go2 = async () => {
    const email = $('#ta-email').value.trim().toLowerCase();
    const password = $('#ta-pass').value;
    const name = reg ? $('#ta-name').value.trim() : '';
    const teacherCode = reg ? $('#ta-code').value.trim() : '';
    if (reg && name.length < 2) return toast('Enter your name', 'err');
    if (!/^\S+@\S+\.\S+$/.test(email)) return toast('Enter a valid email address', 'err');
    if (password.length < 6) return toast('Password must be at least 6 characters', 'err');
    if (reg && !teacherCode) return toast('Enter the teacher code', 'err');
    const btn = $('#ta-go');
    btn.disabled = true; btn.textContent = reg ? 'Creating your room…' : 'Logging in…';
    try {
      const r = await api('/api/teacher', { method: 'POST', body: JSON.stringify({ action: reg ? 'register' : 'login', email, password, name, teacherCode }) });
      setTTok(r.token); setTProf(r.teacher); setRole('t');
      try { localStorage.setItem('er_tname', r.teacher.name); } catch (e) {}
      toast(reg ? 'Your room ' + r.teacher.room + ' is ready ✓' : 'Welcome back, ' + r.teacher.name + '!', 'ok');
      go(reg ? '#/teacher/new' : '#/teacher');
    } catch (e) {
      toast(e.message, 'err');
      btn.disabled = false; btn.textContent = reg ? '🏫 Create my room' : '🔓 Log in';
    }
  };
  $('#ta-go').onclick = go2;
  app.querySelectorAll('.input').forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') go2(); }));
}

/* =========================================================
   TEACHER — permanent room (bottom tabs: Exams · Code · Progress · Live · Account)
========================================================= */
const TC_TABS = ['edit', 'code', 'chat', 'live', 'account'];
const TC_ICONS = {
  edit: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M5 2.8h9.2L19 7.6V20a1.6 1.6 0 0 1-1.6 1.6H5A1.6 1.6 0 0 1 3.4 20V4.4A1.6 1.6 0 0 1 5 2.8z" fill="currentColor" opacity=".38"/><path d="M14.2 2.8V6a1.6 1.6 0 0 0 1.6 1.6H19z" fill="currentColor" opacity=".6"/><path d="M6.6 11.2h7M6.6 14.6h4.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M19.9 10.6l2 2-7.4 7.4-2.9.9.9-2.9z" fill="currentColor"/></svg>',
  code: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><rect x="8" y="8" width="13.4" height="13.4" rx="3.2" fill="currentColor"/><path d="M5.6 15.6H5A2.4 2.4 0 0 1 2.6 13.2V5A2.4 2.4 0 0 1 5 2.6h8.2A2.4 2.4 0 0 1 15.6 5v.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity=".55"/><path d="M12.6 12.4l-1.2 5.4M15.9 12.4l-1.2 5.4M10.9 13.9h5.9M10.5 16.3h5.9" stroke="#fff" stroke-opacity=".92" stroke-width="1.35" stroke-linecap="round" class="tc-ink"/></svg>',
  chat: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><rect x="8.6" y="9.4" width="6.8" height="12" rx="1.6" fill="currentColor"/><rect x="1.8" y="13.4" width="6.4" height="8" rx="1.6" fill="currentColor" opacity=".55"/><rect x="15.8" y="15.6" width="6.4" height="5.8" rx="1.6" fill="currentColor" opacity=".4"/><path d="M12 1.8l1.25 2.55 2.8.4-2.03 1.98.48 2.8L12 8.2l-2.5 1.33.48-2.8L7.95 4.75l2.8-.4z" fill="currentColor"/><path d="M11.1 13.4l1.4-.9v5.6" stroke="#fff" stroke-opacity=".92" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none" class="tc-ink"/></svg>',
  live: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M7 3.2h10v4.6a5 5 0 0 1-10 0z" fill="currentColor"/><path d="M7 4.6H4.2v1.6A3.4 3.4 0 0 0 7.4 9.6M17 4.6h2.8v1.6a3.4 3.4 0 0 1-3.2 3.4" fill="none" stroke="currentColor" stroke-width="1.7" opacity=".6"/><path d="M10.6 12.4h2.8v3.2h-2.8z" fill="currentColor" opacity=".7"/><rect x="7.2" y="15.6" width="9.6" height="4.6" rx="1.6" fill="currentColor"/><circle cx="19.6" cy="17.4" r="3" fill="#22c55e" stroke="#1d1050" stroke-width="1.6" class="tc-dot"/></svg>',
  account: ''
};
const TC_LABEL = { edit: 'Exams', code: 'Code', chat: 'Progress', live: 'Live', account: 'Account' };
const tName = () => { const p = getTProf(); if (p && p.name) return p.name; try { return localStorage.getItem('er_tname') || ''; } catch (e) { return ''; } };
const draftKey = code => 'er_draft_' + code;
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
function leftTxt(ms) {
  if (ms <= 0) return 'removing now';
  const h = Math.floor(ms / 3600000), m = Math.floor(ms % 3600000 / 60000);
  return h ? h + 'h ' + String(m).padStart(2, '0') + 'm' : Math.max(1, m) + ' min';
}

function tcTabbar(tab) {
  return `<nav class="st-tabbar tc-tabbar" role="tablist" id="tc-tabbar">
    ${TC_TABS.map((k, i) => `
    <button class="tb-item ${tab === k ? 'on' : ''}" id="ttab-${k}" data-tab="${k}" style="--i:${i}" aria-label="${TC_LABEL[k]}">
      <span class="tb-ic">${k === 'account' ? TAB_ICONS.account : TC_ICONS[k]}${k === 'live' ? '<i class="tb-count" id="tc-live-count" hidden></i>' : ''}${k === 'chat' ? '<i class="tb-dot" id="tc-chat-dot" hidden></i>' : ''}</span><span class="tb-lb">${TC_LABEL[k]}</span>
    </button>`).join('')}
  </nav>
  <div class="tc-coach" id="tc-coach" hidden></div>`;
}

async function viewTeacherRoom(_legacyCode, tabArg) {
  if (!getTTok()) return renderTeacherAuth('login');
  const isNew = tabArg === 'new';
  let tab = TC_TABS.includes(tabArg) ? tabArg : (isNew ? 'edit' : '');
  const prof = getTProf() || {};
  let code = prof.room || '';
  app.className = 'wide has-tabbar';
  app.innerHTML = `
  <div class="topbar">
    <div class="logo">🏫</div>
    <div class="tb-head"><h1>Room <span class="code-txt" id="tc-code-h">${esc(code || '……')}</span></h1><div class="sub" id="tc-sub">${esc(tName() || 'Teacher')} · permanent room</div></div>
  </div>

  <!-- ============ TAB 1 · EXAMS ============ -->
  <section class="tc-panel" id="tp-edit" hidden>
    <div class="pad">
      <div class="tc-steps" id="tc-steps">
        <div class="tcs on" data-s="1"><span>1</span><b>Questions</b></div>
        <i></i>
        <div class="tcs" data-s="2"><span>2</span><b>Save</b></div>
        <i></i>
        <div class="tcs" data-s="3"><span>3</span><b>Copy code</b></div>
      </div>

      <div class="slots-card" id="slots-card">
        <div class="sl-top">
          <div><small>Exams in your room</small><b id="sl-n">… / 5</b></div>
          <div class="sl-dots" id="sl-dots">${[0, 1, 2, 3, 4].map(() => '<i></i>').join('')}</div>
        </div>
        <div class="sl-note">Each exam is removed automatically <b>24 hours</b> after you add it.</div>
      </div>
      <div id="ex-list" class="ex-list"><div class="empty flat">Loading…</div></div>
      <button class="btn btn-primary mt-s" id="ex-new">➕ New exam</button>

      <div class="card mt-m" id="exam-card" hidden>
        <div class="ct"><div class="ic grad">✍️</div><div class="ct-main"><div class="tt" id="ed-title">New exam</div><div class="ts" id="ed-sub">Type or speak — then press Save exam</div></div><button class="ed-x" id="ed-cancel" title="Close editor">✕</button></div>
        <div id="author" class="author-box">
          <div class="scan-cta" id="scan-cta">
            <div class="sc-head">
              <div class="sc-ic"><svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M3 8V5.5A2.5 2.5 0 0 1 5.5 3H8M16 3h2.5A2.5 2.5 0 0 1 21 5.5V8M21 16v2.5a2.5 2.5 0 0 1-2.5 2.5H16M8 21H5.5A2.5 2.5 0 0 1 3 18.5V16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M7 9h10M7 12.5h7M7 16h9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" opacity=".75"/></svg></div>
              <div class="sc-main"><b>Scan MCQs with the camera <i class="sc-new">AI</i></b><small>Photo of any book, guide or khata page → questions typed for you. You can fix anything before adding.</small></div>
            </div>
            <div class="sc-btns">
              <button class="btn sc-cam" id="scan-cam">📷 Take photo</button>
              <button class="btn sc-gal" id="scan-gal">🖼️ From gallery</button>
            </div>
            <input type="file" accept="image/*" capture="environment" id="scan-in-cam" hidden>
            <input type="file" accept="image/*" multiple id="scan-in-gal" hidden>
          </div>
          <div class="or-line"><span>or type / speak the questions</span></div>
          <div class="voice-bar">
            <span class="vb-label">🎤 Voice typing</span>
            <button class="vbtn" id="lang-btn">বাংলা</button>
            <button class="vbtn" id="math-btn">∑ Math: OFF</button>
            <span class="hint vb-hint">Speak any subject — turn Math ON to write formulas (√ ÷ ° θ x²) automatically.</span>
          </div>
          <div class="field">
            <label>Exam title</label>
            <div class="link-box">
              <input class="input" id="q-title" maxlength="120" placeholder="e.g. Chapter 10 — Height & Distance">
              <button class="mic-btn" id="t-mic" title="Speak the title">🎤</button>
            </div>
          </div>
          <div class="field">
            <label>Duration</label>
            <select class="input" id="q-dur">
              <option value="600">10 minutes</option>
              <option value="900">15 minutes</option>
              <option value="1200">20 minutes</option>
              <option value="1800" selected>30 minutes</option>
              <option value="2700">45 minutes</option>
              <option value="3600">60 minutes</option>
              <option value="5400">90 minutes</option>
            </select>
          </div>
          <div class="q-compose">
            <div class="field">
              <label>Question <span class="q-idx" id="q-idx">#1</span></label>
              <div class="ta-wrap">
                <textarea class="input" id="q-text" rows="3" maxlength="2000" placeholder="Type the question — or tap 🎤 and speak it"></textarea>
                <button class="mic-btn" id="q-mic" title="Speak the question">🎤</button>
              </div>
              <div class="hint">⌨ Math keypad — symbols your keyboard doesn't have. Tap to insert.</div>
              <div class="sym-row" id="sym-row">
                ${['×', '÷', '√', '∛', '±', '°', 'π', 'θ', '∞', '≈',
                   '≠', '≤', '≥', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'].map(s => `<button class="sym-btn" data-s="${s}" title="Insert ${s}">${s}</button>`).join('')}
                <button class="sym-btn" data-act="back" title="Backspace">⌫</button>
              </div>
              <div class="q-figbox" id="q-figbox"></div>
            </div>
            ${[0, 1, 2, 3].map(i => `
            <div class="field">
              <label>Option ${ABC[i]}</label>
              <div class="link-box">
                <input class="input" id="q-o${i}" maxlength="500" placeholder="Option ${ABC[i]}">
                <button class="mic-btn" id="om${i}" title="Speak option ${ABC[i]}">🎤</button>
              </div>
            </div>`).join('')}
            <div class="field">
              <label>Correct answer</label>
              <select class="input" id="q-ans">${ABC.map((L, i) => `<option value="${i}">${L}</option>`).join('')}</select>
            </div>
            <div class="field">
              <label>Solution / explanation (optional)</label>
              <div class="link-box">
                <input class="input" id="q-exp" maxlength="2000" placeholder="Why is it correct?">
                <button class="mic-btn" id="q-em" title="Speak the explanation">🎤</button>
              </div>
            </div>
            <button class="btn btn-primary" id="q-add">➕ Add question</button>
          </div>
          <div class="draft-head"><b>Draft</b><span class="muted" id="q-count">0 questions in draft</span></div>
          <div id="qlist"></div>
          <button class="btn btn-gold mt-s" id="q-save">💾 Save exam</button>
          <div class="hint center">Saving adds the exam to your room and tells students in the chat.</div>
        </div>

        <div class="imp-box">
          <div class="ct"><div class="ic sky">📥</div><div><div class="tt">Or import from a link</div><div class="ts">A chapter-exam page or JSON link</div></div></div>
          <div class="link-box">
            <input class="input" id="imp-url" placeholder="https://… paste an exam page link">
            <button class="btn btn-primary btn-sm" id="imp-btn">Import</button>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- ============ TAB 2 · CODE ============ -->
  <section class="tc-panel" id="tp-code" hidden>
    <div class="pad">
      <div class="room-hero code-hero" id="code-hero">
        <div class="rh-top">
          <div class="rh-lbl">Your permanent room code</div>
          <span class="chip live"><span class="live-dot"></span> Live</span>
        </div>
        <div class="code-tiles" id="code-tiles"></div>
        <button class="btn code-copy" id="copy-code">${TC_ICONS.code}<span>Copy room code</span></button>
        <div class="ch-ready" id="ch-ready">…</div>
      </div>

      <div class="card mt-m">
        <div class="ct"><div class="ic green">🎓</div><div><div class="tt">How students join</div><div class="ts">The code never changes — share it once</div></div></div>
        <div class="join-steps">
          <div><span>1</span><p>Open <b>Exam Room</b>, tap <b>Student</b> and log in</p></div>
          <div><span>2</span><p>Tap <b>＋ Join</b> and enter room code <b class="mono" id="js-code">${esc(code)}</b></p></div>
          <div><span>3</span><p>They get a <b>notification</b> for every exam you add</p></div>
        </div>
        <div class="tc-members" id="tc-members" hidden></div>
      </div>
      <div class="btn-row mt-m">
        <button class="btn btn-dark" id="code-to-chat">🏆 Class progress</button>
        <button class="btn btn-dark" id="code-to-live">📡 Live results</button>
      </div>
    </div>
  </section>

  <!-- ============ TAB 3 · CHAT ============ -->
  <section class="tc-panel" id="tp-chat" hidden>
    <div class="pad"><div id="tc-chat-box"></div></div>
  </section>

  <!-- ============ TAB 4 · LIVE ============ -->
  <section class="tc-panel" id="tp-live" hidden>
    <div class="pad">
      <div class="live-head">
        <div><h2>Live results</h2><small>Updates every 5 seconds</small></div>
        <span class="chip live"><span class="live-dot"></span> live</span>
      </div>
      <div class="ex-chips" id="ex-chips"></div>
      <div class="stat-grid">
        <div class="stat s-sky"><div class="n" id="st-join">–</div><div class="l">Joined</div></div>
        <div class="stat s-ok"><div class="n" id="st-sub">–</div><div class="l">Submitted</div></div>
        <div class="stat s-amber"><div class="n" id="st-dur">–</div><div class="l">Min · Questions</div></div>
      </div>
    </div>
    <div class="sec-head"><h3>👥 Joined now</h3><span class="muted" id="live-n"></span></div>
    <div class="pad"><div class="card live-card" id="live-list"><div class="empty flat">Pick an exam above.</div></div></div>
    <div class="sec-head"><h3>🏆 Leaderboard</h3></div>
    <div class="lb-wrap">
      <div class="card lb-card" id="lb-card"><div class="empty flat">—</div></div>
      <div class="lb-note">⏱️ Time = how long they took · ✅ Correct = right answers</div>
    </div>
  </section>

  <!-- ============ TAB 5 · ACCOUNT ============ -->
  <section class="tc-panel" id="tp-account" hidden>
    <div class="pad">
      <div class="t-prof">
        <div class="tp-av" id="tp-av">${tName() ? esc(tName().trim().charAt(0).toUpperCase()) : '👨‍🏫'}</div>
        <div class="tp-main">
          <small>Teacher</small>
          <b id="tp-name">${esc(tName() || 'Sir')}</b>
          <span class="tp-mail" id="tp-mail">${esc(prof.email || '')}</span>
        </div>
        <button class="tp-edit" id="tn-edit" title="Edit name">✎</button>
        <div class="tp-stats">
          <div><b id="tp-ex">…</b><span>Exams live</span></div>
          <div><b id="tp-qs">…</b><span>Questions</span></div>
          <div><b id="tp-stu">…</b><span>Students</span></div>
        </div>
      </div>

      <div class="card mt-m">
        <div class="ct"><div class="ic">🏫</div><div><div class="tt">Your room</div><div class="ts">Permanent — it stays with your account</div></div></div>
        <div class="kv"><span>Room code</span><b class="mono" id="kv-code">${esc(code)}</b></div>
        <div class="kv"><span>Exams</span><b>Up to 5 at a time</b></div>
        <div class="kv"><span>Auto-delete</span><b>24 hours after adding</b></div>
        <div class="kv"><span>Teacher since</span><b id="kv-created">…</b></div>
      </div>

      <div class="card mt-m">
        <div class="ct"><div class="ic sky">🔐</div><div><div class="tt">Login</div><div class="ts">You stay logged in on this device until you log out</div></div></div>
        <button class="btn btn-danger" id="t-logout">🚪 Log out</button>
      </div>
    </div>
  </section>
  <div class="gap-l"></div>
  ${tcTabbar(tab)}
  `;

  /* ---------- state ---------- */
  let me = null;             // last /api/teacher {action:'me'} payload
  let editing = null;        // exam key being edited (null = new exam)
  let editorOpen = false;
  let liveKey = '';          // exam selected in the Live tab
  let savedOnce = false;
  let chat = null;

  /* ---------- tabs + "teleport" ---------- */
  let coachT = null;
  const showTab = (t, opts) => {
    opts = opts || {};
    tab = t;
    TC_TABS.forEach(k => {
      const p = $('#tp-' + k); if (p) { p.hidden = k !== t; p.classList.toggle('tc-in', k === t); }
      const b = $('#ttab-' + k); if (b) { b.classList.toggle('on', k === t); b.setAttribute('aria-selected', k === t ? 'true' : 'false'); }
    });
    try { history.replaceState(null, '', '#/teacher/' + t); } catch (e) {}
    window.scrollTo({ top: 0, behavior: opts.instant ? 'auto' : 'smooth' });
    if (opts.glow) {
      const b = $('#ttab-' + t);
      if (b) { b.classList.remove('tc-glow'); void b.offsetWidth; b.classList.add('tc-glow'); setTimeout(() => b.classList.remove('tc-glow'), 2600); }
    }
    const coach = $('#tc-coach');
    if (coach) {
      clearTimeout(coachT);
      if (opts.coach) {
        coach.innerHTML = opts.coach;
        coach.style.setProperty('--x', (TC_TABS.indexOf(t) * (100 / TC_TABS.length) + 50 / TC_TABS.length) + '%');
        coach.hidden = false; coach.classList.remove('show'); void coach.offsetWidth; coach.classList.add('show');
        coachT = setTimeout(() => { coach.classList.remove('show'); setTimeout(() => { coach.hidden = true; }, 300); }, opts.coachMs || 4200);
      } else { coach.hidden = true; coach.classList.remove('show'); }
    }
    if (t === 'code') { const h = $('#code-hero'); if (h && opts.glow) { h.classList.remove('pop'); void h.offsetWidth; h.classList.add('pop'); } }
    if (chat) chat.setActive(t === 'chat');
    if (t === 'chat') { const d = $('#tc-chat-dot'); if (d) d.hidden = true; }
    if (t === 'live') refreshLive();
    paintSteps();
  };
  document.querySelectorAll('#tc-tabbar .tb-item').forEach(b => {
    b.onclick = () => { if (b.dataset.tab === tab) window.scrollTo({ top: 0, behavior: 'smooth' }); else showTab(b.dataset.tab); };
  });
  $('#code-to-live').onclick = () => showTab('live');
  $('#code-to-chat').onclick = () => showTab('chat');

  const paintCode = c => {
    code = c;
    $('#tc-code-h').textContent = c;
    $('#code-tiles').innerHTML = esc(c).split('').map((ch, i) => `<span style="--i:${i}">${ch}</span>`).join('');
    $('#code-tiles').setAttribute('aria-label', 'Room code ' + c);
    $('#js-code').textContent = c;
    $('#kv-code').textContent = c;
  };
  if (code) paintCode(code);

  /* ---------- Code tab ---------- */
  $('#copy-code').onclick = () => {
    if (!code) return;
    copyText(code, 'Room code copied ✓');
    const b = $('#copy-code');
    b.classList.add('done'); b.querySelector('span').textContent = 'Copied ' + code + ' ✓';
    setTimeout(() => { if (b.isConnected) { b.classList.remove('done'); b.querySelector('span').textContent = 'Copy room code'; } }, 2200);
  };

  /* ---------- Account tab ---------- */
  $('#tn-edit').onclick = () => {
    showModal('Your name', `<div class="field"><input class="input" id="tn-in" maxlength="40" placeholder="e.g. Rahim Sir" value="${esc(tName())}"></div><div class="hint">Students see this name in the room and in the chat.</div>`, 'Save', async () => {
      const v = (($('#tn-in') || {}).value || '').trim().slice(0, 40);
      if (v.length < 2) return toast('Enter your name (2+ characters)', 'err');
      try {
        const r = await tApi('/api/teacher', { action: 'rename', name: v });
        const p = Object.assign({}, getTProf() || {}, { name: r.name });
        setTProf(p);
        $('#tp-name').textContent = r.name;
        $('#tp-av').textContent = r.name.charAt(0).toUpperCase();
        $('#tc-sub').textContent = r.name + ' · permanent room';
        toast('Name saved ✓', 'ok');
      } catch (e) { toast(e.message, 'err'); }
    });
    setTimeout(() => { const i = $('#tn-in'); if (i) i.focus(); }, 60);
  };
  $('#t-logout').onclick = () => {
    showModal('Log out?', 'You will need your email and password to log in again. Your room and exams stay safe.', 'Log out', async () => {
      try { await tApi('/api/teacher', { action: 'logout' }); } catch (e) {}
      setTTok(''); setTProf(null); setRole('');
      toast('Logged out', 'ok');
      go('#/teacher');
    });
  };

  /* ---------- editor (new exam / edit) ---------- */
  const dKey = () => draftKey((code || 'room') + (editing ? '_' + editing : ''));
  S.author = [];
  const loadDraft = () => {
    S.author = []; $('#q-title').value = ''; $('#q-dur').value = '1800';
    try {
      const d = JSON.parse(localStorage.getItem(dKey()) || 'null');
      if (d && Array.isArray(d.qs)) { S.author = d.qs.slice(0, 60); if (d.title) $('#q-title').value = d.title; if (d.dur) $('#q-dur').value = String(d.dur); }
    } catch (e) {}
  };
  const saveDraft = () => {
    try {
      if (!S.author.length && !$('#q-title').value.trim()) localStorage.removeItem(dKey());
      else {
        const d = { title: $('#q-title').value.trim(), dur: +$('#q-dur').value, qs: S.author };
        try { localStorage.setItem(dKey(), JSON.stringify(d)); }
        catch (e2) { // phone storage full (pictures) → keep the text at least; pictures stay in memory until Save
          localStorage.setItem(dKey(), JSON.stringify(Object.assign({}, d, { qs: S.author.map(q => { const c = Object.assign({}, q); if (c.img && c.img.startsWith('data:')) delete c.img; return c; }) })));
        }
      }
    } catch (e) {}
  };
  $('#q-title').addEventListener('input', saveDraft);
  $('#q-dur').addEventListener('change', saveDraft);

  const openEditor = async (key, opts) => {
    opts = opts || {};
    const full = (me && me.room.exams.length) || 0;
    if (!key && me && full >= (me.maxExams || 5)) return toast('Your room already has 5 exams — delete one first', 'err');
    editing = key || null;
    editorOpen = true;
    $('#exam-card').hidden = false;
    $('#ex-new').hidden = true;
    $('#ed-title').textContent = key ? 'Edit exam' : 'New exam';
    $('#ed-sub').textContent = key ? 'Change the questions, then Save' : 'Type or speak — then press Save exam';
    $('#imp-btn').textContent = key ? 'Replace' : 'Import';
    loadDraft();
    if (key && !S.author.length) {
      try {
        const r = await tApi('/api/teacher', { action: 'examFull', key });
        if (r.locked) { toast('Students already started this exam — it can\'t be changed', 'err'); return closeEditor(); }
        S.author = (r.exam && r.exam.questions || []).map(q => Object.assign({ id: q.id, q: q.q, options: q.options.slice(), answer: q.answer, explanation: q.explanation || '' }, q.img ? { img: q.img } : {}));
        $('#q-title').value = (r.exam && r.exam.title) || '';
        const dsel = $('#q-dur'); const want = String((r.exam && r.exam.durationSec) || 1800);
        if (![...dsel.options].some(o => o.value === want)) dsel.insertAdjacentHTML('beforeend', `<option value="${want}">${Math.round(want / 60)} minutes</option>`);
        dsel.value = want;
      } catch (e) { toast(e.message, 'err'); return closeEditor(); }
    }
    renderAuthor();
    if (!opts.noScroll) { const c = $('#exam-card'); if (c && c.scrollIntoView) setTimeout(() => c.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); }
  };
  const closeEditor = () => {
    editorOpen = false; editing = null;
    $('#exam-card').hidden = true;
    $('#ex-new').hidden = false;
    paintSteps();
  };
  $('#ex-new').onclick = () => openEditor(null);
  $('#ed-cancel').onclick = () => { saveDraft(); closeEditor(); };

  /* ---- import from link ---- */
  $('#imp-btn').onclick = async () => {
    const url = $('#imp-url').value.trim();
    if (!/^https?:\/\//i.test(url)) return toast('Enter a valid http(s) link', 'err');
    const btn = $('#imp-btn');
    const label = btn.textContent;
    btn.disabled = true; btn.textContent = 'Importing…';
    try {
      const r = editing
        ? await tApi('/api/rooms/' + editing + '/import', { url })
        : await tApi('/api/rooms', { url });
      toast(`Imported ${r.totalQ} questions ✓`, 'ok');
      $('#imp-url').value = '';
      afterSaved();
    } catch (e) { toast(e.message, 'err'); }
    finally { btn.disabled = false; btn.textContent = label; }
  };

  /* voice language + math-mode toggles */
  const syncVoiceBar = () => {
    const lb = $('#lang-btn');
    if (lb) lb.textContent = S.voiceLang === 'bn-BD' ? 'বাংলা' : 'English';
    const mb = $('#math-btn');
    if (mb) { mb.textContent = '∑ Math: ' + (S.mathMode ? 'ON' : 'OFF'); mb.classList.toggle('on', S.mathMode); }
  };
  syncVoiceBar();
  $('#lang-btn').onclick = () => {
    S.voiceLang = S.voiceLang === 'bn-BD' ? 'en-US' : 'bn-BD';
    try { localStorage.setItem('er_vlang', S.voiceLang); } catch (e) {}
    syncVoiceBar();
    toast('Voice language: ' + (S.voiceLang === 'bn-BD' ? 'বাংলা' : 'English'), 'ok');
  };
  $('#math-btn').onclick = () => {
    S.mathMode = !S.mathMode;
    try { localStorage.setItem('er_vmath', S.mathMode ? '1' : ''); } catch (e) {}
    syncVoiceBar();
    toast(S.mathMode ? 'Math mode ON — formulas will be typed for you' : 'Math mode OFF', 'ok');
  };
  const palField = () => {
    const t = document.activeElement;
    const ok = t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT') &&
      (t.id === 'q-text' || /^q-o[0-3]$/.test(t.id) || t.id === 'q-exp' || t.id === 'q-title');
    return ok ? t : $('#q-text');
  };
  $('#sym-row').querySelectorAll('.sym-btn').forEach(b => {
    b.onclick = () => {
      const f = palField();
      if (!f) return;
      let start = f.selectionStart != null ? f.selectionStart : f.value.length;
      let end = f.selectionEnd != null ? f.selectionEnd : start;
      let ins = b.dataset.s;
      if (b.dataset.act === 'back') {
        if (start === end && start > 0) start = start - 1;
        if (start === end) return;
        ins = '';
      }
      f.value = f.value.slice(0, start) + ins + f.value.slice(end);
      f.focus();
      f.selectionStart = f.selectionEnd = start + ins.length;
      f.dispatchEvent(new Event('input', { bubbles: true }));
    };
  });
  attachMic($('#t-mic'), $('#q-title'));
  [0, 1, 2, 3].forEach(i => attachMic($('#om' + i), $('#q-o' + i)));
  attachMic($('#q-mic'), $('#q-text'));
  attachMic($('#q-em'), $('#q-exp'));

  /* 📷 camera scanner → review → draft */
  const scanOpen = files => {
    if (!files || !files.length) return;
    if (S.author.length >= 60) return toast('This exam already has 60 questions', 'err');
    openScanner(files, {
      used: () => S.author.length,
      onAdd: qs => {
        qs.forEach(q => S.author.push(Object.assign({ id: S.author.length + 1 }, q)));
        renderAuthor(); saveDraft();
        toast(plural(qs.length, 'question') + ' added from the scan ✓', 'ok');
        setTimeout(() => { const d = $('#qlist'); if (d && d.scrollIntoView) d.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 300);
      }
    });
  };
  $('#scan-cam').onclick = () => $('#scan-in-cam').click();
  $('#scan-gal').onclick = () => $('#scan-in-gal').click();
  $('#scan-in-cam').onchange = e => { const f = [...e.target.files]; e.target.value = ''; scanOpen(f); };
  $('#scan-in-gal').onchange = e => { const f = [...e.target.files]; e.target.value = ''; scanOpen(f); };

  const renderAuthor = () => {
    $('#q-count').textContent = plural(S.author.length, 'question') + ' in draft';
    $('#q-idx').textContent = '#' + (S.author.length + 1);
    $('#qlist').innerHTML = S.author.length ? S.author.map((q, i) => `
      <div class="q-draft">
        <span class="qn">${i + 1}</span>
        <div class="qb">${esc(q.q.slice(0, 110))}${q.q.length > 110 ? '…' : ''}
          ${q.img && qImgSrc(q.img, editing) ? `<div class="qd-fig"><img src="${esc(qImgSrc(q.img, editing))}" alt="Figure" data-figzoom></div>` : ''}
          <div class="qa">✓ ${ABC[q.answer]} — ${esc(q.options[q.answer])}</div></div>
        <button class="rm" data-rm="${i}" title="Remove">✕</button>
      </div>`).join('') : '<div class="draft-empty">No questions yet — add your first one above.</div>';
    $('#qlist').querySelectorAll('[data-rm]').forEach(b => {
      b.onclick = () => { S.author.splice(+b.dataset.rm, 1); renderAuthor(); saveDraft(); };
    });
    const sv = $('#q-save');
    if (sv && !sv.disabled) sv.textContent = S.author.length ? `💾 Save exam · ${S.author.length} Q${S.author.length === 1 ? '' : 's'}` : '💾 Save exam';
    paintSteps();
  };

  /* 🖼️ optional picture for the question being typed */
  let qFig = '';
  const paintQFig = () => {
    const b = $('#q-figbox'); if (!b) return;
    b.innerHTML = qFig
      ? `<div class="qf-prev"><img src="${esc(qFig)}" alt="Figure" data-figzoom><div class="qf-b"><button type="button" class="btn btn-sm" id="qf-new">🔄 Change</button><button type="button" class="btn btn-sm btn-ghost" id="qf-del">🗑️ Remove</button></div></div>`
      : `<button type="button" class="qf-add" id="qf-add">🖼️ Add picture <small>(optional — figure, graph, diagram)</small></button>`;
    const pick = () => pickFigure(f => { qFig = f.img; paintQFig(); });
    const a1 = $('#qf-add'); if (a1) a1.onclick = pick;
    const a2 = $('#qf-new'); if (a2) a2.onclick = pick;
    const a3 = $('#qf-del'); if (a3) a3.onclick = () => { qFig = ''; paintQFig(); };
  };
  paintQFig();

  $('#q-add').onclick = () => {
    const q = $('#q-text').value.trim();
    const options = [0, 1, 2, 3].map(i => $('#q-o' + i).value.trim());
    const answer = +$('#q-ans').value;
    const explanation = $('#q-exp').value.trim();
    if (!q) return toast('Write or speak the question first', 'err');
    if (options.some(o => !o)) return toast('All 4 options are required', 'err');
    if (S.author.length >= 60) return toast('Maximum 60 questions', 'err');
    S.author.push(Object.assign({ id: S.author.length + 1, q, options, answer, explanation }, qFig ? { img: qFig } : {}));
    qFig = ''; paintQFig();
    $('#q-text').value = ''; [0, 1, 2, 3].forEach(i => $('#q-o' + i).value = ''); $('#q-exp').value = ''; $('#q-ans').value = '0';
    renderAuthor(); saveDraft();
    toast('Question ' + S.author.length + ' added ✓', 'ok');
    const qt = $('#q-text'); if (qt && qt.scrollIntoView) qt.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const afterSaved = async () => {
    try { localStorage.removeItem(dKey()); } catch (e) {}
    S.author = []; $('#q-title').value = '';
    savedOnce = true;
    closeEditor();
    renderAuthor();
    await refreshMe();
    showTab('code', { glow: true, coach: '✅ Exam saved! <b>Copy the code</b> and send it to students' });
  };

  $('#q-save').onclick = async () => {
    if (!S.author.length) return toast('Add at least one question first', 'err');
    const picBytes = S.author.reduce((n, q) => n + (q.img && q.img.startsWith('data:') ? q.img.length : 0), 0);
    if (picBytes > 2900000) return toast('Too many big pictures in one exam — remove a few pictures, then save', 'err');
    const btn = $('#q-save');
    btn.disabled = true; btn.textContent = 'Saving…';
    const exam = {
      title: $('#q-title').value.trim() || 'My Exam',
      durationSec: +$('#q-dur').value,
      questions: S.author.map((q, i) => Object.assign({}, q, { id: i + 1 }))
    };
    try {
      const r = editing
        ? await tApi('/api/rooms/' + editing + '/exam', { exam })
        : await tApi('/api/rooms', { exam });
      toast(`Exam saved — ${r.totalQ} questions ✓`, 'ok');
      btn.disabled = false;
      await afterSaved();
    } catch (e) { toast(e.message, 'err'); }
    finally { btn.disabled = false; if (btn.textContent === 'Saving…') renderAuthor(); }
  };

  /* ---------- painting ---------- */
  function paintSteps() {
    const st = document.querySelectorAll('#tc-steps .tcs');
    if (!st.length) return;
    const has = !!(me && me.room.exams.some(e => e.totalQ > 0));
    const stage = editorOpen ? (S.author.length ? 2 : 1) : ((has || savedOnce) ? 3 : 1);
    st.forEach(s => { const n = +s.dataset.s; s.classList.toggle('done', n < stage); s.classList.toggle('on', n === stage); });
  }
  function paintExams() {
    const exams = (me && me.room.exams) || [];
    const max = (me && me.maxExams) || 5;
    const now = Date.now() + ((me && me._off) || 0);
    $('#sl-n').textContent = exams.length + ' / ' + max;
    $('#sl-dots').querySelectorAll('i').forEach((d, i) => d.classList.toggle('on', i < exams.length));
    $('#slots-card').classList.toggle('full', exams.length >= max);
    const nb = $('#ex-new');
    nb.disabled = exams.length >= max;
    nb.textContent = exams.length >= max ? '🔒 Room full — delete an exam to add one' : `➕ New exam · ${max - exams.length} slot${max - exams.length === 1 ? '' : 's'} left`;
    const box = $('#ex-list');
    if (!exams.length) {
      box.innerHTML = `<div class="ex-empty"><span class="big">📝</span><b>No exams yet</b><p>Tap <b>New exam</b> to write questions or import a link.</p></div>`;
    } else {
      box.innerHTML = exams.map((e, i) => {
        const left = e.expAt - now;
        const pct = Math.max(0, Math.min(100, left / (e.expAt - e.createdAt) * 100));
        return `<div class="ex-card ${e.totalQ ? '' : 'empty-ex'} ${editing === e.key ? 'editing' : ''}" style="--i:${i}">
          <div class="ex-top">
            <span class="ex-n">${i + 1}</span>
            <div class="ex-main">
              <b>${esc(e.title || 'Untitled exam')}</b>
              <small>${e.totalQ ? `${plural(e.totalQ, 'question')} · ${Math.round(e.durationSec / 60)} min` : 'No questions yet'}</small>
            </div>
            ${e.locked ? '<span class="ex-lock" title="Students started — locked">🔒</span>' : ''}
          </div>
          <div class="ex-meta">
            <span class="mini-chip c-sky">👤 ${bn(e.counts.joined)} joined</span>
            <span class="mini-chip c-ok">✅ ${bn(e.counts.submitted)} done</span>
          </div>
          <div class="ex-exp"><div class="ex-bar"><i style="width:${pct.toFixed(1)}%"></i></div><span>⏳ Auto-deletes in <b>${leftTxt(left)}</b></span></div>
          <div class="ex-acts">
            <button class="btn btn-sm ex-live" data-live="${e.key}">📡 Live</button>
            <button class="btn btn-sm ex-edit" data-edit="${e.key}" ${e.locked ? 'disabled' : ''}>✏️ Edit</button>
            <button class="btn btn-sm ex-del" data-del="${e.key}" title="Delete">🗑️</button>
          </div>
        </div>`;
      }).join('');
      box.querySelectorAll('[data-live]').forEach(b => { b.onclick = () => { liveKey = b.dataset.live; showTab('live'); }; });
      box.querySelectorAll('[data-edit]').forEach(b => { b.onclick = () => openEditor(b.dataset.edit); });
      box.querySelectorAll('[data-del]').forEach(b => {
        b.onclick = () => {
          const ex = exams.find(x => x.key === b.dataset.del);
          showModal('Delete this exam?', `<b>${esc((ex && ex.title) || 'This exam')}</b> and all its results will be removed now. Students will see a notice in the chat.`, 'Yes, delete', async () => {
            try {
              await api('/api/rooms/' + b.dataset.del, { t: 1, method: 'DELETE' });
              try { localStorage.removeItem(draftKey(code + '_' + b.dataset.del)); } catch (e2) {}
              if (liveKey === b.dataset.del) liveKey = '';
              toast('Exam deleted', 'ok');
              refreshMe();
            } catch (e2) { toast(e2.message, 'err'); }
          });
        };
      });
    }
    // code tab + account stats
    const ready = exams.filter(e => e.totalQ > 0);
    const rd = $('#ch-ready');
    if (rd) rd.innerHTML = ready.length
      ? `✅ <b>${plural(ready.length, 'exam')}</b> ready for students${ready.length === 1 ? ' · ' + esc(ready[0].title) : ''}`
      : `⚠️ No exams yet — <button class="link-btn" id="ch-add">add your first exam</button>`;
    const ca = $('#ch-add'); if (ca) ca.onclick = () => { showTab('edit', { glow: true }); openEditor(null); };
    $('#tp-ex').textContent = bn(ready.length);
    $('#tp-qs').textContent = bn(exams.reduce((t, e) => t + (e.totalQ || 0), 0));
    $('#tp-stu').textContent = bn(exams.reduce((t, e) => t + (e.counts.joined || 0), 0));
    const totalJoined = exams.reduce((t, e) => t + (e.counts.joined || 0), 0);
    const cnt = $('#tc-live-count');
    if (cnt) { cnt.hidden = !totalJoined; cnt.textContent = totalJoined > 99 ? '99+' : String(totalJoined); }
    paintChips();
    paintSteps();
  }
  function paintChips() {
    const exams = ((me && me.room.exams) || []).filter(e => e.totalQ > 0);
    if (!exams.some(e => e.key === liveKey)) liveKey = exams.length ? exams[exams.length - 1].key : '';
    const box = $('#ex-chips');
    if (!box) return;
    box.innerHTML = exams.length ? exams.map(e => `<button class="ex-chip ${e.key === liveKey ? 'on' : ''}" data-k="${e.key}"><b>${esc(e.title)}</b><span>${bn(e.counts.submitted)}/${bn(e.counts.joined)}</span></button>`).join('')
      : '<div class="ex-chips-empty">No exams yet — add one in <b>Exams</b>.</div>';
    box.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => { liveKey = b.dataset.k; paintChips(); refreshLive(); }; });
  }
  function paintLive(list, total) {
    const box = $('#live-list');
    if (!box) return;
    list = list || [];
    const n = $('#live-n'); if (n) n.textContent = list.length ? plural(list.length, 'student') : '';
    const writing = list.filter(s => s.status === 'writing').length;
    if (!list.length) { box.innerHTML = `<div class="empty flat"><span class="big">📡</span>No one has joined this exam yet.<br>Share the code from the <b>Code</b> tab.</div>`; return; }
    box.innerHTML = (writing ? `<div class="live-sum"><span class="live-dot"></span>${bn(writing)} writing now</div>` : '') + list.map(s => {
      const init = esc(String(s.name || '?').trim().charAt(0).toUpperCase() || '?');
      const av = s.pfp ? avaImg(s.pfp, init) : init;
      const chip = s.status === 'done'
        ? `<span class="ls-chip ok">✓ ${bn(s.correct || 0)}/${bn(total)}</span>`
        : s.status === 'writing'
          ? `<span class="ls-chip wr"><i class="live-dot"></i>${bn(s.answered || 0)}/${bn(total)}</span>`
          : `<span class="ls-chip jn">Joined</span>`;
      const pct = s.status === 'done' ? 100 : (total ? Math.round((s.answered || 0) / total * 100) : 0);
      return `<div class="ls-row ${s.status}">
        <span class="ls-av">${av}</span>
        <div class="ls-main"><b>${esc(s.name || 'Student')}</b><div class="ls-bar"><i style="width:${pct}%"></i></div></div>
        ${chip}
      </div>`;
    }).join('');
  }

  /* ---------- data ---------- */
  const alive = () => document.body.contains($('#tc-tabbar'));
  const refreshMe = async () => {
    if (!alive()) return null;
    try {
      const d = await tApi('/api/teacher', { action: 'me' });
      if (!alive()) return null;
      d._off = (d.now || Date.now()) - Date.now();
      me = d;
      setTProf(d.teacher);
      if (d.room.code !== code) paintCode(d.room.code);
      $('#tp-name').textContent = d.teacher.name;
      $('#tp-mail').textContent = d.teacher.email;
      $('#tp-av').textContent = d.teacher.name.charAt(0).toUpperCase();
      $('#tc-sub').textContent = d.teacher.name + ' · permanent room';
      const kc = $('#kv-created'); if (kc && d.teacher.createdAt) kc.textContent = new Date(d.teacher.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
      if (chat) chat.setCode(d.room.code); else startChat(d.room.code);
      const mb = $('#tc-members');
      if (mb) { const n = d.room.members || 0; mb.hidden = false; mb.innerHTML = n ? `<span>👥</span><b>${n}</b> ${n === 1 ? 'student has' : 'students have'} added your room` : '<span>👥</span>No student has added your room yet — share the code!'; }
      if (chat && tab !== 'chat' && d.chatLast > chat.seen()) { const dot = $('#tc-chat-dot'); if (dot) dot.hidden = false; }
      paintExams();
      return d;
    } catch (e) {
      if (e && e.status === 401) { setTTok(''); setTProf(null); toast('Please log in again', 'err'); renderTeacherAuth('login'); }
      return null;
    }
  };
  const refreshLive = async () => {
    if (!alive() || tab !== 'live') return;
    if (!liveKey) { paintLive([], 0); $('#lb-card').innerHTML = '<div class="empty flat"><span class="big">🏁</span>No exam selected</div>'; ['#st-join', '#st-sub', '#st-dur'].forEach(s => $(s).textContent = '–'); return; }
    const k = liveKey;
    try {
      const d = await api('/api/rooms/' + k + '/panel', { t: 1 });
      if (!alive() || k !== liveKey) return;
      $('#st-join').textContent = bn(d.room.counts.joined);
      $('#st-sub').textContent = bn(d.room.counts.submitted);
      $('#st-dur').textContent = Math.round((d.room.durationSec || 1800) / 60) + ' · ' + (d.room.totalQ || 0);
      paintLive(d.live, d.room.totalQ || 0);
      $('#lb-card').innerHTML = lbTable(d.leaderboard, null, 'No submissions yet');
    } catch (e) {
      if (e && e.status === 404) { liveKey = ''; refreshMe(); }
    }
  };
  function startChat(c) {
    chat = chatBox($('#tc-chat-box'), { code: c, teacher: true, name: () => tName() || 'Sir', onNew: () => { if (tab !== 'chat') { const d = $('#tc-chat-dot'); if (d) d.hidden = false; } } });
    chat.setActive(tab === 'chat');
  }

  renderAuthor();

  const startNew = () => {
    // icons arrive one by one, then teleport to Exams with the editor open
    const bar = $('#tc-tabbar');
    bar.classList.add('reveal');
    showTab('edit', { instant: true });
    setTimeout(() => {
      if (!bar.isConnected) return;
      bar.classList.remove('reveal');
      showTab('edit', { glow: true, coach: '✍️ Step 1: write the <b>exam title &amp; questions</b>, then Save' });
      openEditor(null, { noScroll: true });
    }, 1000);
  };
  if (isNew) startNew(); else if (tab) showTab(tab, { instant: true });

  const hadTab = !!tab;
  const first = await refreshMe();
  if (!alive()) return;
  if (!hadTab) {
    const anyReady = first && first.room.exams.some(e => e.totalQ > 0);
    showTab(anyReady ? 'live' : 'edit', { instant: true });
    if (first && !first.room.exams.length) openEditor(null, { noScroll: true });
  } else if (isNew && first && first.room.exams.length >= (first.maxExams || 5)) closeEditor();

  let ticks = 0;
  S.poll = setInterval(() => {
    if (!alive()) { clearTimers(); return; }
    if (document.hidden) return;
    ticks++;
    if (tab === 'live') refreshLive();
    if (ticks % 3 === 0) refreshMe(); // every 15 s: counts, expiry, chat badge
    else if (tab === 'edit') paintExams(); // keep countdowns fresh
  }, 5000);
}

function forgetSessionRoom(code) {
  sessionStorage.removeItem(sidKey(code));
}

/* ---------- voice input (Web Speech API) ---------- */
function attachMic(btn, field) {
  if (!btn || !field) return;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { btn.style.opacity = '.4'; btn.title = 'Voice input not supported in this browser'; }
  let rec = null, listening = false;
  btn.onclick = () => {
    if (!SR) return toast('Voice input is not supported in this browser', 'err');
    if (listening && rec) { rec.stop(); return; }
    rec = new SR();
    rec.lang = S.voiceLang || 'bn-BD';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = ev => {
      let t = ev.results[0][0].transcript;
      if (S.mathMode) t = formatMath(t);
      field.value = (field.value ? field.value.replace(/\s+$/, '') + ' ' : '') + t;
      field.dispatchEvent(new Event('input', { bubbles: true }));
    };
    rec.onerror = ev => { toast(ev.error === 'not-allowed' ? 'Microphone permission denied' : 'Voice input failed', 'err'); };
    rec.onend = () => { listening = false; btn.classList.remove('rec'); };
    try {
      rec.start();
      listening = true;
      btn.classList.add('rec');
      const langTag = (S.voiceLang === 'bn-BD' ? 'বাংলা' : 'English') + (S.mathMode ? ' · Math' : '');
      toast('Listening (' + langTag + ')… speak now', 'ok');
    }
    catch (e) { toast('Voice input failed', 'err'); }
  };
}

/* ---------- leaderboard table ---------- */
function lbTable(rows, meName, emptyMsg) {
  if (!rows || !rows.length) {
    return `<div class="empty flat"><span class="big">🏁</span>${emptyMsg || 'No submissions yet'}</div>`;
  }
  const initial = r => ([...(r.name || '?')][0] || '?').toUpperCase();
  const podium = rows.length >= 3 ? `<div class="podium">${[1, 0, 2].map(k => {
    const r = rows[k];
    return `<div class="pd p${k + 1}">
      ${k === 0 ? `<span class="crown">${crownSvg(34)}</span>` : ''}
      <div class="pd-ava">${r.pfp ? `<img src="${esc(r.pfp)}" alt="">` : esc(initial(r))}</div>
      <div class="pd-name">${esc(r.name)}</div>
      <div class="pd-score">${bn(r.correct)} ✓ · ${fmtTime(r.timeTaken)}</div>
      <div class="pd-base">${k + 1}</div>
    </div>`;
  }).join('')}</div>` : '';
  return `${podium}<table class="lb-table">
    <thead><tr><th style="width:44px">Rank</th><th>Name</th><th>✅</th><th>❌</th><th>⏱️</th></tr></thead>
    <tbody>${rows.map((r, i) => {
      const medal = i < 3 ? rankMedal(i + 1, 30) : '';
      const cls = [i < 3 ? 'top' + (i + 1) : '', meName && r.name === meName ? 'me' : ''].filter(Boolean).join(' ');
      const me = cls ? ` class="${cls}"` : '';
      const ini = initial(r);
      const ava = r.pfp
        ? `<span class="lb-ava"><img src="${esc(r.pfp)}" alt=""></span>`
        : `<span class="lb-ava">${esc(ini)}</span>`;
      return `<tr${me}>
        <td>${medal ? `<span class="medal">${medal}</span>` : `<span class="rank">${bn(i + 1)}</span>`}</td>
        <td class="name" title="${esc(r.name)}"><div class="lb-who">${ava}<span class="lb-name">${esc(r.name)}${r.auto ? ' ⏰' : ''}</span>${r.lvl > 0 ? `<span class="lb-lvl" title="Level ${r.lvl}">${levelBadge(r.lvl, 20)}</span>` : ''}</div></td>
        <td class="ok-n">${bn(r.correct)}</td>
        <td class="bad-n">${bn(r.wrong)}</td>
        <td>${fmtTime(r.timeTaken)}</td>
      </tr>`;
    }).join('')}</tbody>
  </table>`;
}

/* =========================================================
   STUDENT — join
========================================================= */

/* ---------- student accounts (login + personal dashboard) ---------- */
const getToken = () => { try { return localStorage.getItem('er_stoken') || ''; } catch (e) { return ''; } };
const setToken = t => { try { t ? localStorage.setItem('er_stoken', t) : localStorage.removeItem('er_stoken'); } catch (e) {} };
const getProf = () => { try { return JSON.parse(localStorage.getItem('er_sprof') || 'null'); } catch (e) { return null; } };
const setProf = p => { try { p ? localStorage.setItem('er_sprof', JSON.stringify(p)) : localStorage.removeItem('er_sprof'); } catch (e) {} };

/* gallery/camera photo -> small square JPEG data URL for the profile picture.
   Resolves to a data URL, or null when the photo cannot be read
   (unsupported format like HEIC, corrupt file, out of memory, ...). */
function processPFP(file) {
  return new Promise(resolve => {
    const done = url => resolve(url || null);
    const draw = (img, w, h) => {
      try {
        const S = 192, c = document.createElement('canvas');
        c.width = c.height = S;
        const ctx = c.getContext('2d');
        if (!ctx) return done(null);
        const m = Math.min(w, h);
        ctx.drawImage(img, (w - m) / 2, (h - m) / 2, m, m, 0, 0, S, S);
        done(c.toDataURL('image/jpeg', 0.75));
      } catch (e) { done(null); }
    };
    const viaImg = () => {
      if (window.URL && URL.createObjectURL) {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => { draw(img, img.naturalWidth, img.naturalHeight); URL.revokeObjectURL(url); };
        img.onerror = () => { URL.revokeObjectURL(url); done(null); };
        img.src = url;
      } else {
        const fr = new FileReader();
        fr.onload = () => {
          const img = new Image();
          img.onload = () => draw(img, img.naturalWidth, img.naturalHeight);
          img.onerror = () => done(null);
          img.src = fr.result;
        };
        fr.onerror = () => done(null);
        fr.readAsDataURL(file);
      }
    };
    try {
      if (window.createImageBitmap) {
        createImageBitmap(file, { imageOrientation: 'from-image' })
          .then(bmp => { draw(bmp, bmp.width, bmp.height); if (bmp.close) bmp.close(); })
          .catch(() => viaImg());
      } else viaImg();
    } catch (e) { viaImg(); }
  });
}

async function viewStudentHub(mode, tab) {
  if (mode === undefined && !getToken()) {
    // storage was wiped (app reinstalled, Safari cleanup…) — the login cookie brings the account back
    app.className = '';
    app.innerHTML = '<div class="sx-splash"><div class="brand-mark">📚</div><div class="sx-spin"></div></div>';
    const myHash = location.hash;
    await tryResume();
    if (location.hash !== myHash) return;
  }
  const wantLogin = mode !== undefined ? mode === 'login' || mode === 'register' : !getToken();
  if (!wantLogin) {
    setRole('s');
    if (tab === 'home' || tab === 'alerts') {
      const cp = getProf();
      if (cp && cp.email) {
        renderStudentHome(cp, tab);
        api('/api/students/me', { method: 'POST', body: JSON.stringify({ token: getToken() }) }).then(r => {
          setProf(Object.assign({}, r.profile));
          const q = pendingCelebrations(r.profile.email, r.profile.game);
          if (q.length && !document.querySelector('.cele-mask')) setTimeout(() => celebrate(q, () => setSeen(r.profile.email, r.profile.game)), 600);
        }).catch(e => { if (e && e.status === 401) { setToken(''); setProf(null); renderStudentLogin('login'); } });
        return;
      }
      try {
        app.innerHTML = '<div class="sx-splash"><div class="brand-mark">📚</div><div class="sx-spin"></div></div>';
        const hashAtMe = location.hash;
        const r = await api('/api/students/me', { method: 'POST', body: JSON.stringify({ token: getToken() }) });
        setProf(r.profile);
        if (location.hash !== hashAtMe) return;
        return renderStudentHome(r.profile, tab);
      } catch (e) {
        if (e && e.status === 401) { setToken(''); setProf(null); return renderStudentLogin('login'); }
        app.innerHTML = `<div class="join-hero"><span class="em">📡</span><h2>You’re offline</h2><p>${esc(e.message || '')}</p></div>`;
        return;
      }
    }
    const myHash = location.hash;
    const cached = getProf();
    // instant paint from the cached profile, then refresh from the server
    if (cached && cached.email) renderStudentDash(cached, tab, true);
    else app.innerHTML = '<div class="join-hero"><span class="em">⏳</span><h2>Loading…</h2></div>';
    try {
      const r = await api('/api/students/me', { method: 'POST', body: JSON.stringify({ token: getToken() }) });
      setProf(r.profile);
      if (location.hash !== myHash) return;
      const y = window.scrollY;
      renderStudentDash(r.profile, tab);
      window.scrollTo(0, y);
      return;
    } catch (e) {
      if (location.hash !== myHash) return;
      setToken(''); setProf(null);
      return renderStudentLogin('login');
    }
  }
  if (mode === 'register') return renderStudentLogin('register');
  return renderStudentLogin('login');
}

function renderStudentLogin(mode) {
  const reg = mode === 'register';
  app.innerHTML = `
  <div class="join-hero">
    <div class="blob b1"></div><div class="blob b2"></div>
    <button class="hero-back" onclick="setRole('');go('#/')" title="Home">←</button>
    <span class="em">🎓</span>
    <h2>${reg ? 'Create your account' : 'Welcome back'}</h2>
    <p>${reg ? 'Join up to 5 teachers’ rooms — get notified of every new exam' : 'Log in once — you stay logged in on this phone'}</p>
  </div>
  <div class="join-form">
    <div class="card sh-auth">
      <div class="sh-tabs">
        <button class="vbtn ${reg ? '' : 'on'}" id="lg-to-login">Log in</button>
        <button class="vbtn ${reg ? 'on' : ''}" id="lg-to-reg">Create account</button>
      </div>
      <div class="field"><label>Email address</label>
        <input class="input" id="lg-email" type="email" placeholder="you@gmail.com" autocomplete="email"></div>
      <div class="field"><label>Password</label>
        <input class="input" id="lg-pass" type="password" placeholder="At least 6 characters" autocomplete="${reg ? 'new-password' : 'current-password'}"></div>
      ${reg ? `<div class="field"><label>Your name</label>
        <input class="input" id="lg-name" maxlength="40" placeholder="Full name (shown on leaderboards)" autocomplete="name"></div>` : ''}
      <button class="btn btn-primary" id="lg-go">${reg ? '✨ Create account' : '🔓 Log in'}</button>
      <div class="hint center mt-s">${reg ? 'Already have an account? Switch to “Log in” above.' : 'New here? Switch to “Create account” above.'}</div>
    </div>
    <div class="t-perks s-perks">
      <div><span>🏫</span><b>5 rooms</b><small>All your teachers</small></div>
      <div><span>🔔</span><b>Alerts</b><small>Every new exam</small></div>
      <div><span>🏆</span><b>Badges</b><small>Ranks &amp; XP</small></div>
    </div>
    <button class="guest-link" onclick="go('#/join')">Only have a room code? <b>Join as a guest →</b></button>
  </div>
  <div class="gap-m"></div>`;
  $('#lg-to-login').onclick = () => viewStudentHub('login');
  $('#lg-to-reg').onclick = () => viewStudentHub('register');
  $('#lg-go').onclick = async () => {
    const email = $('#lg-email').value.trim().toLowerCase();
    const password = $('#lg-pass').value;
    const name = reg ? $('#lg-name').value.trim() : '';
    if (!email) return toast('Enter your email', 'err');
    if (!/^\S+@\S+\.\S+$/.test(email)) return toast('Enter a valid email address', 'err');
    if (password.length < 6) return toast('Password must be at least 6 characters', 'err');
    if (reg && name.length < 2) return toast('Enter your name', 'err');
    try {
      const r = await api('/api/students/' + (reg ? 'register' : 'login'), {
        method: 'POST', body: JSON.stringify({ email, password, name })
      });
      setToken(r.token); setProf(r.profile); setRole('s');
      toast(reg ? 'Account created ✓ Welcome!' : 'Welcome back, ' + r.profile.name + '!', 'ok');
      if (location.hash === '#/student') route(); else go('#/student');
    } catch (e) { toast(e.message, 'err'); }
  };
}

/* =========================================================
   BADGES — hand-drawn SVG (no emoji). Every tier has its own
   silhouette + emblem that matches its name.
========================================================= */
let _bdgN = 0;
const TIERS = [
  { key: 'new',  cls: 't-new',  name: 'New learner', title: 'Sprout',          min: null, req: 'Join your first exam' },
  { key: 'brz',  cls: 't-brz',  name: 'Bronze',      title: 'Bronze Shield',   min: 0,    req: 'Finish 1 exam' },
  { key: 'silv', cls: 't-silv', name: 'Silver',      title: 'Silver Star',     min: 40,   req: 'Average 40%+' },
  { key: 'gold', cls: 't-gold', name: 'Gold',        title: 'Gold Laurel',     min: 60,   req: 'Average 60%+' },
  { key: 'plat', cls: 't-plat', name: 'Platinum',    title: 'Platinum Wings',  min: 75,   req: 'Average 75%+' },
  { key: 'dia',  cls: 't-dia',  name: 'Diamond',     title: 'Diamond Crown',   min: 90,   req: 'Average 90%+' }
];
const BDG_PAL = {
  new:  ['#d1fae5', '#34d399', '#047857', '#064e3b', '#ecfdf5'],
  brz:  ['#ffe0c2', '#d98a4e', '#8a4519', '#4a210a', '#fff1e3'],
  silv: ['#ffffff', '#cdd5e0', '#7d8a9c', '#334155', '#ffffff'],
  gold: ['#fff4b0', '#f7bd22', '#b9740f', '#6b3d02', '#fffbe6'],
  plat: ['#ffffff', '#d4d2fb', '#7c7fd6', '#2e2a7a', '#f5f3ff'],
  dia:  ['#e6fdff', '#5fe2f5', '#7c4dff', '#2a1a6e', '#ffffff']
};

/* shared gradient + gloss defs; returns { d, u } where u(name) => url(#..) */
function _bdgDefs(pal, clipPath) {
  const id = 'bg' + (++_bdgN);
  const [c1, c2, c3, ink] = pal;
  return {
    id,
    u: n => `url(#${id}-${n})`,
    d: `<defs>
      <linearGradient id="${id}-m" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset=".45" stop-color="${c2}"/><stop offset="1" stop-color="${c3}"/></linearGradient>
      <linearGradient id="${id}-r" x1="0" y1="1" x2="0.3" y2="0"><stop offset="0" stop-color="${c1}"/><stop offset=".5" stop-color="${c2}"/><stop offset="1" stop-color="${c3}"/></linearGradient>
      <linearGradient id="${id}-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <linearGradient id="${id}-e" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="${c1}"/></linearGradient>
      <linearGradient id="${id}-sh" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <clipPath id="${id}-c"><path d="${clipPath}"/></clipPath>
    </defs>`,
    shine: `<g clip-path="url(#${id}-c)"><g class="bdg-shine"><rect x="-60" y="-10" width="34" height="150" fill="url(#${id}-sh)" transform="rotate(20 60 60)"/></g></g>`,
    ink
  };
}
function _star(cx, cy, R, r, n = 5, rot = -90) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (rot + i * 180 / n) * Math.PI / 180, rr = i % 2 ? r : R;
    pts.push((cx + rr * Math.cos(a)).toFixed(1) + ',' + (cy + rr * Math.sin(a)).toFixed(1));
  }
  return pts.join(' ');
}

/* =========================================================
   GAME LAYER — levels, XP, streaks, achievements (all SVG)
========================================================= */
const RARITY = {
  C: { name: 'Common', xp: 25, pal: ['#d5f5ef', '#2fc4ad', '#0d6b62', '#063a35', '#fff'] },
  R: { name: 'Rare', xp: 60, pal: ['#dcebff', '#4f9bff', '#1d4ed8', '#14215a', '#fff'] },
  E: { name: 'Epic', xp: 120, pal: ['#f4e6ff', '#c27bff', '#7e22ce', '#36075e', '#fff'] },
  L: { name: 'Legendary', xp: 250, pal: ['#fff6c2', '#fbbf24', '#d9590b', '#5a2303', '#fff'] }
};
const ACH_DEF = [
  { id: 'first', r: 'C', name: 'First Step', desc: 'Finish your very first exam' },
  { id: 'exams5', r: 'C', name: 'Dedicated', desc: 'Finish 5 different exams' },
  { id: 'early', r: 'C', name: 'Early Bird', desc: 'Submit an exam between 5 and 8 AM' },
  { id: 'night', r: 'C', name: 'Night Owl', desc: 'Submit an exam after 10 PM' },
  { id: 'perfect', r: 'R', name: 'Perfect Score', desc: 'Get every answer right in an exam' },
  { id: 'podium', r: 'R', name: 'On the Podium', desc: 'Finish in the top 3 of a room' },
  { id: 'streak3', r: 'R', name: 'On Fire', desc: 'Take exams 3 days in a row' },
  { id: 'consistent', r: 'R', name: 'Consistent', desc: 'Score 80%+ in 3 exams' },
  { id: 'comeback', r: 'R', name: 'Comeback', desc: 'Beat your previous score by 30%+' },
  { id: 'century', r: 'R', name: 'Century', desc: 'Answer 100 questions correctly in total' },
  { id: 'speed', r: 'E', name: 'Speedster', desc: 'Score 80%+ using less than half the time' },
  { id: 'champion', r: 'E', name: 'Champion', desc: 'Finish 1st in a room' },
  { id: 'streak7', r: 'E', name: 'Unstoppable', desc: 'Take exams 7 days in a row' },
  { id: 'exams20', r: 'E', name: 'Marathon', desc: 'Finish 20 different exams' },
  { id: 'scholar', r: 'E', name: 'True Scholar', desc: 'Reach Level 10' },
  { id: 'hattrick', r: 'L', name: 'Hat-trick', desc: 'Finish in the top 3 three times' }
];
const ACH_BY = Object.fromEntries(ACH_DEF.map(a => [a.id, a]));

/* ---------- levels ---------- */
const LVL_BANDS = [
  { from: 1, title: 'Beginner', key: 'teal', pal: ['#ccfbf1', '#2dd4bf', '#0f766e', '#042f2e', '#fff'] },
  { from: 5, title: 'Explorer', key: 'sky', pal: ['#e0f2fe', '#38bdf8', '#0369a1', '#082f49', '#fff'] },
  { from: 10, title: 'Scholar', key: 'indigo', pal: ['#e0e7ff', '#818cf8', '#4338ca', '#1e1b4b', '#fff'] },
  { from: 15, title: 'Achiever', key: 'purple', pal: ['#f3e8ff', '#c084fc', '#7e22ce', '#3b0764', '#fff'] },
  { from: 20, title: 'Master', key: 'rose', pal: ['#ffe4e6', '#fb7185', '#be123c', '#4c0519', '#fff'] },
  { from: 30, title: 'Grandmaster', key: 'ember', pal: ['#ffedd5', '#fb923c', '#c2410c', '#431407', '#fff'] },
  { from: 40, title: 'Legend', key: 'gold', pal: ['#fff4b0', '#f7bd22', '#b9740f', '#6b3d02', '#fff'] }
];
const xpForLevel = L => 40 * (L - 1) * L;
function lvlFromXp(xp) { let L = 1; while (L < 50 && xp >= 40 * L * (L + 1)) L++; return L; }
function lvlBand(L) { let b = LVL_BANDS[0]; for (const x of LVL_BANDS) if (L >= x.from) b = x; return b; }
function lvlInfo(xp) {
  xp = Math.max(0, xp || 0);
  const L = lvlFromXp(xp), cur = xpForLevel(L), next = xpForLevel(L + 1);
  const max = L >= 50;
  return { L, xp, cur, next, into: xp - cur, need: next - cur, pct: max ? 100 : Math.round(((xp - cur) / (next - cur)) * 100), band: lvlBand(L), max };
}
const fmtN = n => Number(n || 0).toLocaleString('en-US');

function _poly(n, R, rot = -90, cx = 60, cy = 60) {
  const p = [];
  for (let i = 0; i < n; i++) { const a = (rot + i * 360 / n) * Math.PI / 180; p.push((cx + R * Math.cos(a)).toFixed(1) + ',' + (cy + R * Math.sin(a)).toFixed(1)); }
  return p.join(' ');
}

/* level emblem: faceted hexagon with the level number (star from 20, crown from 40) */
function levelBadge(L, size = 40, extra = '') {
  const b = lvlBand(L), P = b.pal;
  const D = _bdgDefs(P, 'M60 6L107 33V87L60 114 13 87V33z');
  const fs = L >= 10 ? 44 : 52;
  const top = L >= 40
    ? `<path d="M38 22l5-16 9 9 8-13 8 13 9-9 5 16z" fill="url(#${D.id}-e)" stroke="${D.ink}" stroke-width="3" stroke-linejoin="round"/>`
    : L >= 20 ? `<polygon points="${_star(60, 12, 13, 5.5)}" fill="url(#${D.id}-e)" stroke="${D.ink}" stroke-width="2.5" stroke-linejoin="round"/>` : '';
  return `<svg class="lvl-svg ${extra}" width="${size}" height="${size}" viewBox="0 0 120 120" role="img" aria-label="Level ${L}">${D.d}
    <polygon points="${_poly(6, 56)}" fill="${D.ink}"/>
    <polygon points="${_poly(6, 51)}" fill="${D.u('m')}"/>
    <polygon points="${_poly(6, 41)}" fill="${D.u('r')}" stroke="${D.ink}" stroke-opacity=".35" stroke-width="2"/>
    <polygon points="${_poly(6, 51).split(' ').slice(0, 2).join(' ')} 60,60 ${_poly(6, 51).split(' ')[5]}" fill="#fff" opacity=".18"/>
    <text x="60" y="${60 + fs * 0.36}" text-anchor="middle" font-family="Plus Jakarta Sans,system-ui,sans-serif" font-size="${fs}" font-weight="900" fill="${D.ink}" opacity=".35" transform="translate(0 3)">${L}</text>
    <text x="60" y="${60 + fs * 0.36}" text-anchor="middle" font-family="Plus Jakarta Sans,system-ui,sans-serif" font-size="${fs}" font-weight="900" fill="#fff">${L}</text>
    ${top}${D.shine}</svg>`;
}

/* glyphs drawn in a 24×24 box (white on the medallion) */
function _glyph(id, ink) {
  const F = 'fill="#fff"';
  switch (id) {
    case 'first': return `<path d="M6 21V3.5"/><path d="M6 4h11.5l-2.6 4 2.6 4H6z" ${F}/>`;
    case 'exams5': return `<path d="M4 19.5V5a2 2 0 0 1 2-2h14v14H6a2 2 0 0 0-2 2.5z"/><path d="M4 19.5A2 2 0 0 0 6 21h14v-4"/><path d="M8.5 7.5h7M8.5 11h5"/>`;
    case 'early': return `<circle cx="12" cy="12" r="4.3" ${F}/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>`;
    case 'night': return `<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" ${F}/><path d="M17.5 2.5l.8 1.8 1.8.8-1.8.8-.8 1.8-.8-1.8-1.8-.8 1.8-.8z" ${F} stroke-width="1"/>`;
    case 'perfect': return `<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.2"/><circle cx="12" cy="12" r="1.9" ${F}/>`;
    case 'podium': return `<path d="M2.5 21h19"/><path d="M4 21v-6h5v6zM9.5 21V8.5h5V21zM15 21v-4h5v4z" ${F}/>`;
    case 'streak3': return `<path d="M12 22c4 0 7-2.8 7-6.8 0-3.7-2.6-5.6-3.7-9.2-1.8 1.6-2.6 3.4-2.6 5.2-1-.9-1.8-2.4-1.8-4.2C8.7 9 5 11.8 5 15.2 5 19.2 8 22 12 22z" ${F}/>`;
    case 'streak7': return `<path d="M12 22c4 0 7-2.8 7-6.8 0-3.7-2.6-5.6-3.7-9.2-1.8 1.6-2.6 3.4-2.6 5.2-1-.9-1.8-2.4-1.8-4.2C8.7 9 5 11.8 5 15.2 5 19.2 8 22 12 22z" ${F}/><path d="M12.8 11.5l-3.3 4.6h2.7l-.6 3.4 3.3-4.6h-2.7z" fill="${ink}" stroke="none"/>`;
    case 'consistent': return `<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>`;
    case 'comeback': return `<path d="M4.5 19.5c.8-2.6 2.2-4.2 4-5"/><path d="M9.3 14.7l-2-2C8.8 7.2 13 3.6 20.5 3.5c-.1 7.5-3.7 11.7-9.2 13.2z" ${F}/><circle cx="15" cy="9" r="1.8" fill="${ink}" stroke="none"/>`;
    case 'century': return `<text x="12" y="15.6" text-anchor="middle" font-size="10" font-weight="900" fill="#fff" stroke="none" font-family="Plus Jakarta Sans,system-ui,sans-serif">100</text><path d="M4 19.5h16M4 4.5h16"/>`;
    case 'speed': return `<path d="M13 2L4 14h7l-1 8 9-12h-7z" ${F}/>`;
    case 'champion': return `<path d="M8 3.5h8V9a4 4 0 0 1-8 0z" ${F}/><path d="M8 5.5H5.5a2.6 2.6 0 0 0 2.8 4.2M16 5.5h2.5a2.6 2.6 0 0 1-2.8 4.2"/><path d="M12 13v4"/><path d="M8.5 20.5h7"/><path d="M10 17h4v3.5h-4z" ${F}/>`;
    case 'exams20': return `<path d="M2.5 20.5l7-11 4 6 2.5-3.5 5.5 8.5z" ${F}/><path d="M9.5 9.5V2.8l4.6 2.1-4.6 2.1"/>`;
    case 'scholar': return `<path d="M1.5 9.5L12 4.5l10.5 5L12 14.5z" ${F}/><path d="M6 12v4.5c3.5 2.3 8.5 2.3 12 0V12"/><path d="M22.5 9.5v6"/>`;
    case 'hattrick': return `<polygon points="${_star(5.5, 15.5, 4.6, 2, 5)}" ${F} stroke-width="1.2"/><polygon points="${_star(12, 8.5, 5.8, 2.5, 5)}" ${F} stroke-width="1.2"/><polygon points="${_star(18.5, 15.5, 4.6, 2, 5)}" ${F} stroke-width="1.2"/>`;
    default: return `<circle cx="12" cy="12" r="6" ${F}/>`;
  }
}

/* achievement medallion — silhouette depends on rarity */
function achIcon(id, size = 52, extra = '') {
  const def = ACH_BY[id] || { r: 'C' };
  const P = RARITY[def.r].pal;
  let outer, inner;
  if (def.r === 'C') { outer = `<circle cx="60" cy="60" r="54"/>`; inner = `<circle cx="60" cy="60" r="49"/>`; }
  else if (def.r === 'R') { outer = `<polygon points="${_poly(6, 57)}"/>`; inner = `<polygon points="${_poly(6, 51.5)}"/>`; }
  else if (def.r === 'E') { outer = `<polygon points="${_poly(8, 57, -67.5)}"/>`; inner = `<polygon points="${_poly(8, 51.5, -67.5)}"/>`; }
  else { outer = `<polygon points="${_star(60, 60, 58, 47, 12)}"/>`; inner = `<polygon points="${_star(60, 60, 53, 43, 12)}"/>`; }
  const D = _bdgDefs(P, 'M60 4a56 56 0 1 1 0 112a56 56 0 1 1 0-112z');
  const tint = s => s.replace('/>', ` fill="${D.ink}"/>`);
  const metal = s => s.replace('/>', ` fill="${D.u('m')}"/>`);
  return `<svg class="ach-svg r-${def.r} ${extra}" width="${size}" height="${size}" viewBox="0 0 120 120" role="img" aria-label="${def.name || ''}">${D.d}
    ${tint(outer)}${metal(inner)}
    <circle cx="60" cy="60" r="37" fill="${D.u('r')}" stroke="${D.ink}" stroke-opacity=".4" stroke-width="2"/>
    <g transform="translate(60 62.5) scale(2.05) translate(-12 -12)" fill="none" stroke="${D.ink}" stroke-opacity=".45" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" opacity=".55">${_glyph(id, D.ink).replace(/fill="#fff"/g, `fill="${D.ink}"`)}</g>
    <g transform="translate(60 60) scale(2.05) translate(-12 -12)" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${_glyph(id, D.ink)}</g>
    <ellipse cx="60" cy="34" rx="30" ry="12" fill="${D.u('g')}"/>${D.shine}</svg>`;
}

/* streak flame */
function flameSvg(size = 18, on = true) {
  const id = 'fl' + (++_bdgN);
  const c = on ? ['#fde047', '#fb923c', '#e11d48'] : ['#e5e7eb', '#cbd5e1', '#94a3b8'];
  return `<svg class="flame-svg ${on ? 'on' : ''}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">
    <defs><linearGradient id="${id}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${c[2]}"/><stop offset=".55" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[0]}"/></linearGradient></defs>
    <path d="M12 23c4.4 0 7.6-3.1 7.6-7.4 0-4-2.8-6.2-4-10.1-2 1.8-2.8 3.7-2.8 5.7-1.1-1-2-2.6-2-4.6C8.3 8.8 4.4 12 4.4 15.6 4.4 19.9 7.6 23 12 23z" fill="url(#${id})"/>
    <path d="M12 21c2 0 3.5-1.4 3.5-3.4 0-1.9-1.3-2.9-1.9-4.8-1 .9-1.4 1.8-1.4 2.8-.5-.5-1-1.3-1-2.3-1.2 1-2.8 2.6-2.8 4.3 0 2 1.6 3.4 3.6 3.4z" fill="#fff" opacity="${on ? '.55' : '.4'}"/></svg>`;
}

/* ---------- little sound + haptics (no files) ---------- */
let _actx = null;
function sfx(kind) {
  try {
    if (localStorage.getItem('er_mute') === '1') return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    _actx = _actx || new AC();
    const ctx = _actx, t0 = ctx.currentTime + 0.02;
    const notes = kind === 'level' ? [523, 659, 784, 1047, 1319] : kind === 'tick' ? [880] : [659, 880, 1175];
    notes.forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = kind === 'tick' ? 'sine' : 'triangle';
      o.frequency.value = f;
      const s = t0 + i * (kind === 'level' ? 0.09 : 0.08);
      g.gain.setValueAtTime(0, s);
      g.gain.linearRampToValueAtTime(kind === 'tick' ? 0.05 : 0.16, s + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0008, s + 0.45);
      o.connect(g); g.connect(ctx.destination);
      o.start(s); o.stop(s + 0.5);
    });
    if (navigator.vibrate && kind !== 'tick') navigator.vibrate(kind === 'level' ? [40, 60, 40, 60, 90] : [30, 50, 60]);
  } catch (e) {}
}

/* ---------- seen-state (which unlocks were already celebrated) ---------- */
const seenKey = em => 'er_seen_' + (em || '').toLowerCase();
function getSeen(em) { try { return JSON.parse(localStorage.getItem(seenKey(em)) || 'null'); } catch (e) { return null; } }
function setSeen(em, game) { try { localStorage.setItem(seenKey(em), JSON.stringify({ ach: Object.keys((game && game.ach) || {}), lvl: (game && game.level) || 1 })); } catch (e) {} }
/* returns celebration queue for anything new since last visit (first visit: silent) */
function pendingCelebrations(em, game) {
  if (!em || !game) return [];
  const seen = getSeen(em);
  if (!seen) { setSeen(em, game); return []; }
  const q = Object.keys(game.ach || {}).filter(id => !seen.ach.includes(id) && ACH_BY[id])
    .sort((a, b) => 'CREL'.indexOf(ACH_BY[a].r) - 'CREL'.indexOf(ACH_BY[b].r)).map(id => ({ type: 'ach', id }));
  if ((game.level || 1) > (seen.lvl || 1)) q.push({ type: 'level', level: game.level });
  return q;
}

/* ---------- full-screen celebration / detail overlay ---------- */
function celebrate(queue, onDone) {
  queue = (queue || []).slice();
  if (!queue.length) { if (onDone) onDone(); return; }
  const item = queue.shift();
  const old = document.querySelector('.cele-mask'); if (old) old.remove();
  const mask = document.createElement('div');
  mask.className = 'cele-mask';
  let art, kick, title, sub, rar = '', xp = '', cls = '', btn;
  const more = queue.length ? ` <small>(${queue.length} more)</small>` : '';
  if (item.type === 'level') {
    const b = lvlBand(item.level);
    cls = 'lvl b-' + b.key;
    kick = 'Level up!';
    art = levelBadge(item.level, 150, 'live');
    title = 'Level ' + item.level;
    sub = item.level === b.from ? `New rank unlocked: <b>${b.title}</b>` : `You are now a Level ${item.level} <b>${b.title}</b>`;
    btn = "Let's go!" + more;
  } else {
    const d = ACH_BY[item.id], R = RARITY[d.r];
    const locked = item.view && !item.at;
    cls = 'r-' + d.r + (locked ? ' locked' : '');
    kick = item.view ? (locked ? 'Locked achievement' : 'Achievement') : 'Achievement unlocked!';
    art = achIcon(d.id, 150, locked ? '' : 'live');
    title = d.name;
    sub = d.desc;
    rar = `<span class="cele-rar r-${d.r}">${R.name}</span>`;
    xp = locked ? `<div class="cele-xp dim">Reward: +${R.xp} XP</div>`
      : `<div class="cele-xp">+${R.xp} XP</div>${item.at ? `<div class="cele-when">Unlocked ${new Date(item.at).toLocaleDateString()}</div>` : ''}`;
    btn = item.view ? 'Close' : 'Awesome!' + more;
  }
  mask.innerHTML = `
    <div class="cele-rays"></div>
    <div class="cele-card ${cls}" role="dialog" aria-label="${esc(title)}">
      <div class="cele-kick">${kick}</div>
      <div class="cele-art">${art}</div>
      ${rar}
      <h3>${esc(title)}</h3>
      <p>${sub}</p>
      ${xp}
      <button class="cele-btn">${btn}</button>
    </div>`;
  document.body.appendChild(mask);
  requestAnimationFrame(() => mask.classList.add('in'));
  if (!item.view) {
    sfx(item.type === 'level' ? 'level' : 'ach');
    const r = item.type === 'level' ? 'E' : ACH_BY[item.id].r;
    if (r === 'E' || r === 'L' || item.type === 'level') try { fireConfetti(); } catch (e) {}
  }
  const close = () => {
    mask.classList.remove('in'); mask.classList.add('out');
    setTimeout(() => { mask.remove(); celebrate(queue, onDone); }, 220);
  };
  mask.querySelector('.cele-btn').onclick = close;
  mask.onclick = e => { if (e.target === mask) close(); };
}

/* dashboard: player card (level + XP + streak) */
function playerCard(game) {
  const g = game || { xp: 0, level: 1, streak: 0, best: 0, ach: {} };
  const li = lvlInfo(g.xp);
  const got = Object.keys(g.ach || {}).length;
  return `
  <div class="player-card b-${li.band.key}" id="st-level">
    <div class="pc-row">
      <div class="pc-lvl">${levelBadge(li.L, 76, 'live')}</div>
      <div class="pc-main">
        <div class="pc-kick">Player level</div>
        <div class="pc-title">Level ${li.L} <span class="pc-band">${li.band.title}</span></div>
        <div class="pc-bar"><i style="width:${li.pct}%"></i></div>
        <div class="pc-xp">${li.max ? '<b>Max level</b>' : `<b>${fmtN(li.into)}</b> / ${fmtN(li.need)} XP · ${fmtN(li.need - li.into)} to Level ${li.L + 1}`}</div>
      </div>
    </div>
    <div class="pc-chips">
      <div class="pc-chip ${g.streak ? 'hot' : ''}">${flameSvg(20, !!g.streak)}<div><b>${g.streak || 0}</b><span>Day streak</span></div></div>
      <div class="pc-chip">${achIcon('champion', 22)}<div><b>${got}/${ACH_DEF.length}</b><span>Achievements</span></div></div>
      <div class="pc-chip"><span class="pc-xpic">XP</span><div><b>${fmtN(g.xp)}</b><span>Total XP</span></div></div>
    </div>
  </div>`;
}

/* dashboard: achievements grid */
function achievementsCard(game) {
  const ach = (game && game.ach) || {};
  const got = Object.keys(ach).length;
  return `
  <div class="card sh-card">
    <div class="sh-card-t"><span class="ic">${achIcon('podium', 22)}</span>Achievements<span class="bc-count">${got}/${ACH_DEF.length}</span></div>
    <div class="ach-grid">${ACH_DEF.map(d => `
      <button class="ach-cell ${ach[d.id] ? 'got' : 'locked'}" data-ach="${d.id}" title="${esc(d.name)} — ${esc(d.desc)}">
        <span class="ac-art">${achIcon(d.id, 50)}${ach[d.id] ? '' : '<span class="bc-lock"><svg viewBox="0 0 24 24" width="11" height="11"><path d="M7 10V8a5 5 0 0 1 10 0v2h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zm2 0h6V8a3 3 0 0 0-6 0z" fill="currentColor"/></svg></span>'}</span>
        <b>${esc(d.name)}</b><i class="ac-r r-${d.r}">${RARITY[d.r].name}</i>
      </button>`).join('')}</div>
    <div class="hint">Tap any badge to see how to unlock it.</div>
  </div>`;
}
function wireAchievements(game) {
  const ach = (game && game.ach) || {};
  document.querySelectorAll('.ach-cell').forEach(b => {
    b.onclick = () => celebrate([{ type: 'ach', id: b.dataset.ach, view: true, at: ach[b.dataset.ach] || 0 }]);
  });
}

/* result page: XP earned panel (+ animation) */
function xpCardHtml(res) {
  if (!getToken()) {
    return `<div class="xp-cta">
      <div class="xc-cta-art">${levelBadge(1, 46)}${achIcon('first', 40)}${achIcon('champion', 40)}</div>
      <div><b>Earn XP, level up &amp; unlock achievements</b><span>Log in or create a free account before your next exam.</span></div>
      <button class="btn btn-primary btn-sm" onclick="go('#/student')">Log in</button>
    </div>`;
  }
  const g = res.game;
  if (!g) return '';
  if (g.repeat) {
    return `<div class="xp-card repeat" id="xp-card"><div class="xc-head"><div class="xc-lvl">${levelBadge(lvlFromXp(g.after.xp), 52)}</div>
      <div><div class="xc-k">XP</div><div class="xc-big small">No new XP</div><div class="xc-note">XP is given only for your first attempt in a room.</div></div></div></div>`;
  }
  const b = lvlInfo(g.before);
  const achRows = (g.newAch || []).filter(id => ACH_BY[id]).sort((x, y) => 'CREL'.indexOf(ACH_BY[x].r) - 'CREL'.indexOf(ACH_BY[y].r)).map(id => `<div class="xc-row ach"><span>${achIcon(id, 20)} ${esc(ACH_BY[id] ? ACH_BY[id].name : id)}</span><b>+${RARITY[ACH_BY[id] ? ACH_BY[id].r : 'C'].xp}</b></div>`).join('');
  return `<div class="xp-card b-${b.band.key}" id="xp-card">
    <div class="xc-head">
      <div class="xc-lvl" id="xc-lvl">${levelBadge(b.L, 56, 'live')}</div>
      <div class="xc-hd">
        <div class="xc-k">XP earned</div>
        <div class="xc-big">+<span id="xc-num">0</span> <small>XP</small></div>
      </div>
      ${g.after.streak ? `<div class="xc-streak">${flameSvg(18, true)}<b>${g.after.streak}</b></div>` : ''}
    </div>
    <div class="xc-rows">
      ${g.parts.map(p => `<div class="xc-row"><span>${esc(p.k)}</span><b>+${p.v}</b></div>`).join('')}
      ${achRows}
    </div>
    <div class="xc-bar"><i id="xc-fill" style="width:${b.pct}%"></i></div>
    <div class="xc-lvltxt" id="xc-lvltxt">Level ${b.L} · ${fmtN(b.into)} / ${fmtN(b.need)} XP</div>
  </div>`;
}
function animateXp(res) {
  const g = res.game;
  if (!g || g.repeat || !$('#xp-card')) return;
  const b = lvlInfo(g.before), a = lvlInfo(g.after.xp);
  const num = $('#xc-num'), fill = $('#xc-fill'), txt = $('#xc-lvltxt');
  const t0 = performance.now(), dur = Math.min(1600, 500 + g.earned * 4);
  let lastTick = 0;
  (function step(t) {
    if (!document.body.contains(num)) return;
    const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
    num.textContent = fmtN(Math.round(g.earned * e));
    if (t - lastTick > 90 && k < 1) { sfx('tick'); lastTick = t; }
    if (k < 1) requestAnimationFrame(step);
  })(t0);
  setTimeout(() => {
    if (!fill) return;
    fill.style.transition = 'width .9s cubic-bezier(.2,.8,.3,1)';
    if (a.L > b.L) {
      fill.style.width = '100%';
      setTimeout(() => {
        fill.style.transition = 'none'; fill.style.width = '0%';
        const lv = $('#xc-lvl'); if (lv) { lv.innerHTML = levelBadge(a.L, 56, 'live'); lv.classList.add('pop'); }
        requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.transition = 'width .8s cubic-bezier(.2,.8,.3,1)'; fill.style.width = a.pct + '%'; }));
        if (txt) txt.innerHTML = `<b>Level up!</b> Level ${a.L} · ${fmtN(a.into)} / ${fmtN(a.need)} XP`;
      }, 950);
    } else {
      fill.style.width = a.pct + '%';
      if (txt) txt.textContent = `Level ${a.L} · ${fmtN(a.into)} / ${fmtN(a.need)} XP`;
    }
  }, 350);
  // celebrations after the counter settles
  const prof = getProf();
  const queue = (g.newAch || []).filter(id => ACH_BY[id]).sort((x, y) => 'CREL'.indexOf(ACH_BY[x].r) - 'CREL'.indexOf(ACH_BY[y].r)).map(id => ({ type: 'ach', id }));
  if (a.L > b.L) queue.push({ type: 'level', level: a.L });
  if (queue.length) setTimeout(() => celebrate(queue, () => { if (prof) setSeen(prof.email, g.after); }), dur + 700);
  else if (prof) setSeen(prof.email, g.after);
}
function xpStatic(res) {
  const g = res.game;
  if (!g || g.repeat || !$('#xp-card')) return;
  const a = lvlInfo(g.after.xp);
  const num = $('#xc-num'), fill = $('#xc-fill'), txt = $('#xc-lvltxt'), lv = $('#xc-lvl');
  if (num) num.textContent = fmtN(g.earned);
  if (fill) fill.style.width = a.pct + '%';
  if (lv) lv.innerHTML = levelBadge(a.L, 56, 'live');
  if (txt) txt.textContent = `Level ${a.L} · ${fmtN(a.into)} / ${fmtN(a.need)} XP`;
}


/* the six tier badges (viewBox 120×120) */
const BDG_DRAW = {
  /* Sprout — round seedling medallion */
  new(P) {
    const out = 'M60 8a52 52 0 1 1 0 104a52 52 0 1 1 0-104z';
    const D = _bdgDefs(P, out);
    return D.d + `
      <circle cx="60" cy="60" r="52" fill="${D.ink}"/>
      <circle cx="60" cy="60" r="48" fill="${D.u('m')}"/>
      <circle cx="60" cy="60" r="38" fill="${D.u('r')}" stroke="${D.ink}" stroke-opacity=".35" stroke-width="1.5"/>
      <path d="M60 90V60" stroke="${D.ink}" stroke-width="7" stroke-linecap="round" opacity=".35" transform="translate(0 2)"/>
      <path d="M60 90V60" stroke="url(#${D.id}-e)" stroke-width="6" stroke-linecap="round"/>
      <path d="M60 66C43 66 35 54 37 41c14 0 23 9 23 25z" fill="url(#${D.id}-e)" stroke="${D.ink}" stroke-opacity=".25" stroke-width="1.5"/>
      <path d="M60 58c1-17 13-27 27-25 0 15-11 25-27 25z" fill="url(#${D.id}-e)" stroke="${D.ink}" stroke-opacity=".25" stroke-width="1.5"/>
      <path d="M44 48c5 3 10 8 13 14M78 40c-5 4-10 9-14 15" stroke="${P[2]}" stroke-width="1.6" fill="none" opacity=".55"/>
      <ellipse cx="60" cy="32" rx="30" ry="14" fill="${D.u('g')}"/>` + D.shine;
  },
  /* Bronze Shield — heater shield with one chevron and rivets */
  brz(P) {
    const out = 'M60 6L104 20V56c0 28-18 46-44 58C34 102 16 84 16 56V20z';
    const D = _bdgDefs(P, out);
    return D.d + `
      <path d="${out}" fill="${D.ink}"/>
      <path d="M60 11L99 23.5V56c0 25-16 41-39 52C37 97 21 81 21 56V23.5z" fill="${D.u('m')}"/>
      <path d="M60 20L91 30V56c0 20-13 34-31 43C42 90 29 76 29 56V30z" fill="${D.u('r')}" stroke="${D.ink}" stroke-opacity=".3" stroke-width="1.5"/>
      <path d="M38 52l22 15 22-15" fill="none" stroke="${D.ink}" stroke-opacity=".35" stroke-width="11" stroke-linejoin="round" stroke-linecap="round" transform="translate(0 2.5)"/>
      <path d="M38 52l22 15 22-15" fill="none" stroke="url(#${D.id}-e)" stroke-width="10" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="60" cy="38" r="5" fill="url(#${D.id}-e)" stroke="${D.ink}" stroke-opacity=".3"/>
      <g fill="${P[4]}" stroke="${D.ink}" stroke-opacity=".4"><circle cx="30" cy="27" r="2.6"/><circle cx="90" cy="27" r="2.6"/><circle cx="60" cy="102" r="2.6"/></g>
      <path d="M60 11L99 23.5V40C80 30 40 30 21 40V23.5z" fill="${D.u('g')}"/>` + D.shine;
  },
  /* Silver Star — 16-point rosette seal with a raised star */
  silv(P) {
    const ros = _star(60, 60, 54, 44, 16, -90);
    const D = _bdgDefs(P, 'M60 6a54 54 0 1 1 0 108a54 54 0 1 1 0-108z');
    return D.d + `
      <polygon points="${ros}" fill="${D.ink}"/>
      <polygon points="${_star(60, 60, 50, 41, 16, -90)}" fill="${D.u('m')}"/>
      <circle cx="60" cy="60" r="35" fill="${D.u('r')}" stroke="${D.ink}" stroke-opacity=".35" stroke-width="1.5"/>
      <circle cx="60" cy="60" r="29" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.2" stroke-dasharray="2 3"/>
      <polygon points="${_star(60, 62, 22, 9.5)}" fill="${D.ink}" opacity=".3"/>
      <polygon points="${_star(60, 60, 22, 9.5)}" fill="url(#${D.id}-e)" stroke="${D.ink}" stroke-opacity=".35" stroke-width="1.2"/>
      <ellipse cx="60" cy="30" rx="34" ry="15" fill="${D.u('g')}"/>` + D.shine;
  },
  /* Gold Laurel — medallion inside a laurel wreath with ribbon tails */
  gold(P) {
    const D = _bdgDefs(P, 'M60 12a42 42 0 1 1 0 84a42 42 0 1 1 0-84z');
    let leaves = '';
    for (let i = 0; i < 7; i++) {
      const deg = 112 + i * 20;                                   // left arc, bottom → top
      for (const d of [deg, 180 - deg]) {                         // mirror to the right arc
        const r = d * Math.PI / 180, x = (60 + 47 * Math.cos(r)).toFixed(1), y = (55 + 47 * Math.sin(r)).toFixed(1);
        leaves += `<ellipse cx="${x}" cy="${y}" rx="5.2" ry="10.5" transform="rotate(${d} ${x} ${y})"/>`;
      }
    }
    return D.d + `
      <path d="M42 86L32 116l12-6 8 10 8-26zM78 86l10 30-12-6-8 10-8-26z" fill="${P[2]}" stroke="${D.ink}" stroke-width="2" stroke-linejoin="round"/>
      <g fill="${D.u('m')}" stroke="${D.ink}" stroke-width="1.6">${leaves}</g>
      <circle cx="60" cy="54" r="42" fill="${D.ink}"/>
      <circle cx="60" cy="54" r="38.5" fill="${D.u('m')}"/>
      <circle cx="60" cy="54" r="30" fill="${D.u('r')}" stroke="${D.ink}" stroke-opacity=".35" stroke-width="1.5"/>
      <polygon points="${_star(60, 56, 19, 8)}" fill="${D.ink}" opacity=".3"/>
      <polygon points="${_star(60, 54, 19, 8)}" fill="url(#${D.id}-e)" stroke="${D.ink}" stroke-opacity=".35" stroke-width="1.2"/>
      <ellipse cx="60" cy="28" rx="28" ry="12" fill="${D.u('g')}"/>` + D.shine;
  },
  /* Platinum Wings — hexagon gem with feathered wings */
  plat(P) {
    const hex = '60,14 96,35 96,79 60,100 24,79 24,35';
    const D = _bdgDefs(P, 'M60 14L96 35V79L60 100 24 79V35z');
    const wing = `<path d="M34 42C26 28 12 20 1 20c2 9 6 15 12 19-7 1-11 4-13 9 7 3 13 4 19 3-6 4-10 8-12 14 7 1 14-1 20-4-4 4-6 9-6 14 6-1 11-4 15-9z"/>`;
    return D.d + `
      <g fill="${D.u('m')}" stroke="${D.ink}" stroke-width="2.2" stroke-linejoin="round">
        ${wing}<g transform="translate(120 0) scale(-1 1)">${wing}</g>
      </g>
      <g stroke="#fff" stroke-opacity=".8" stroke-width="1.4" fill="none" stroke-linecap="round"><path d="M8 26c8 3 15 8 20 14M5 47c7 1 14 1 21-1M10 64c6-1 12-3 17-7"/><path d="M112 26c-8 3-15 8-20 14M115 47c-7 1-14 1-21-1M110 64c-6-1-12-3-17-7"/></g>
      <g transform="translate(60 57) scale(.86) translate(-60 -57)">
      <polygon points="60,8 101,32 101,82 60,106 19,82 19,32" fill="${D.ink}"/>
      <polygon points="${hex}" fill="${D.u('m')}"/>
      <polygon points="60,24 87,40 87,74 60,90 33,74 33,40" fill="${D.u('r')}" stroke="${D.ink}" stroke-opacity=".35" stroke-width="1.5"/>
      <path d="M60 24V90M33 40l54 34M87 40L33 74" stroke="#fff" stroke-opacity=".25" stroke-width="1"/>
      <polygon points="${_star(60, 59, 17, 7, 4, -90)}" fill="${D.ink}" opacity=".3"/>
      <polygon points="${_star(60, 57, 17, 7, 4, -90)}" fill="url(#${D.id}-e)" stroke="${D.ink}" stroke-opacity=".35" stroke-width="1.2"/>
      <polygon points="60,14 96,35 96,50 24,50 24,35" fill="${D.u('g')}"/></g>` + D.shine;
  },
  /* Diamond Crown — brilliant-cut gem topped with a crown */
  dia(P) {
    const gem = 'M30 46H90L110 64 60 116 10 64z';
    const D = _bdgDefs(P, 'M30 46H90L110 64 60 116 10 64z M34 40L40 12 52 26 60 4 68 26 80 12 86 40z');
    return D.d + `
      <path d="M34 42L39 12 52 26 60 4 68 26 81 12 86 42z" fill="url(#${D.id}-e)" stroke="${D.ink}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M34 42L39 12 52 26 60 4 68 26 81 12 86 42z" fill="${P[1]}" opacity=".35"/>
      <g fill="${P[2]}" stroke="${D.ink}" stroke-width="1.2"><circle cx="60" cy="6" r="3.4"/><circle cx="39" cy="13" r="2.8"/><circle cx="81" cy="13" r="2.8"/></g>
      <path d="${gem}" fill="${D.ink}" transform="translate(0 0)" stroke="${D.ink}" stroke-width="5" stroke-linejoin="round"/>
      <path d="${gem}" fill="${D.u('m')}"/>
      <path d="M10 64H110M30 46l14 18 16 52M90 46L76 64 60 116M44 64l16-18 16 18" stroke="#fff" stroke-opacity=".75" stroke-width="1.4" fill="none"/>
      <path d="M44 64l16-18 16 18z" fill="#fff" opacity=".55"/>
      <path d="M10 64L30 46 44 64z M110 64L90 46 76 64z" fill="#fff" opacity=".28"/>
      <path d="M44 64h32L60 116z" fill="${P[2]}" opacity=".35"/>
      <path d="M98 22l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#fff" class="bdg-twinkle"/>` + D.shine;
  }
};

/* public: tier badge SVG */
function tierBadge(key, size = 56, extraCls = '') {
  const draw = BDG_DRAW[key] || BDG_DRAW.new;
  return `<svg class="bdg bdg-${key} ${extraCls}" width="${size}" height="${size}" viewBox="0 0 120 120" role="img" aria-label="${(TIERS.find(t => t.key === key) || TIERS[0]).name} badge">${draw(BDG_PAL[key] || BDG_PAL.new)}</svg>`;
}

/* rank medal: 1 gold, 2 silver, 3 bronze, others violet hex */
function rankMedal(n, size = 30) {
  const pal = n === 1 ? BDG_PAL.gold : n === 2 ? BDG_PAL.silv : n === 3 ? BDG_PAL.brz : ['#ede9fe', '#a78bfa', '#6d28d9', '#2e1065', '#fff'];
  const D = _bdgDefs(pal, 'M32 22a24 24 0 1 1 0 48a24 24 0 1 1 0-48z');
  const rib = n === 1 ? ['#7c3aed', '#a855f7'] : n === 2 ? ['#0369a1', '#38bdf8'] : n === 3 ? ['#be123c', '#fb7185'] : ['#4c1d95', '#8b5cf6'];
  const h = Math.round(size * 76 / 64);
  if (n > 3) {
    return `<svg class="medal-svg" width="${size}" height="${size}" viewBox="0 0 64 64" role="img" aria-label="Rank ${n}">${D.d}
      <polygon points="32,3 57,17.5 57,46.5 32,61 7,46.5 7,17.5" fill="${D.ink}"/>
      <polygon points="32,7 53.5,19.5 53.5,44.5 32,57 10.5,44.5 10.5,19.5" fill="${D.u('m')}"/>
      <text x="32" y="40" text-anchor="middle" font-family="Plus Jakarta Sans,system-ui,sans-serif" font-size="${n > 99 ? 15 : 20}" font-weight="900" fill="#fff">${n}</text></svg>`;
  }
  return `<svg class="medal-svg" width="${size}" height="${h}" viewBox="0 0 64 76" role="img" aria-label="Rank ${n}">${D.d}
    <path d="M16 0h13l9 30H25z" fill="${rib[0]}"/><path d="M48 0H35l-9 30h13z" fill="${rib[1]}"/>
    <path d="M22 0h4l8 28h-4z" fill="#fff" opacity=".35"/>
    <circle cx="32" cy="48" r="25" fill="${D.ink}"/>
    <circle cx="32" cy="48" r="22.5" fill="${D.u('m')}"/>
    <circle cx="32" cy="48" r="17" fill="${D.u('r')}" stroke="${D.ink}" stroke-opacity=".35"/>
    <text x="32" y="55.5" text-anchor="middle" font-family="Plus Jakarta Sans,system-ui,sans-serif" font-size="21" font-weight="900" fill="${D.ink}" fill-opacity=".85">${n}</text>
    <ellipse cx="32" cy="36" rx="15" ry="7" fill="${D.u('g')}"/></svg>`;
}

/* podium crown */
function crownSvg(size = 34) {
  const D = _bdgDefs(BDG_PAL.gold, 'M6 40L2 12 18 24 32 4 46 24 62 12 58 40z');
  return `<svg class="crown-svg" width="${size}" height="${Math.round(size * 46 / 64)}" viewBox="0 0 64 46" aria-hidden="true">${D.d}
    <path d="M6 40L2 12 18 24 32 4 46 24 62 12 58 40z" fill="${D.u('m')}" stroke="${D.ink}" stroke-width="2.2" stroke-linejoin="round"/>
    <rect x="6" y="36" width="52" height="8" rx="3" fill="${D.u('r')}" stroke="${D.ink}" stroke-width="2"/>
    <circle cx="32" cy="27" r="4" fill="#ec4899" stroke="${D.ink}" stroke-width="1.4"/>
    <circle cx="18" cy="30" r="3" fill="#38bdf8" stroke="${D.ink}" stroke-width="1.2"/><circle cx="46" cy="30" r="3" fill="#38bdf8" stroke="${D.ink}" stroke-width="1.2"/>
    <path d="M6 40L2 12 18 24 32 4 46 24 62 12 60 22C44 18 20 18 4 22z" fill="${D.u('g')}"/></svg>`;
}

/* tier from exams taken + average % */
function stTier(taken, avg) {
  let k = 'new';
  if (taken) k = avg >= 90 ? 'dia' : avg >= 75 ? 'plat' : avg >= 60 ? 'gold' : avg >= 40 ? 'silv' : 'brz';
  const i = TIERS.findIndex(t => t.key === k);
  const t = TIERS[i], next = TIERS[i + 1];
  let prog = 100, nextTxt = 'Top tier reached — you are a legend!';
  if (!taken) { prog = 0; nextTxt = 'Finish your first exam to unlock Bronze'; }
  else if (next) {
    const lo = t.min || 0, hi = next.min;
    prog = Math.max(4, Math.min(100, Math.round(((avg - lo) / (hi - lo)) * 100)));
    nextTxt = `${hi - avg}% more average to unlock ${next.name}`;
  }
  return Object.assign({}, t, { idx: i, prog, nextTxt, next });
}

/* ---------- student dashboard: two tabs (Account / Badges) + bottom tab bar ---------- */
const TAB_ICONS = {
  account: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="12" cy="8" r="4.2" fill="currentColor" opacity=".9"/><path d="M3.8 20.5c.9-4.1 4.2-6.6 8.2-6.6s7.3 2.5 8.2 6.6a.9.9 0 0 1-.9 1.1H4.7a.9.9 0 0 1-.9-1.1z" fill="currentColor"/></svg>',
  badges: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M7.2 1.8h3.4l1.9 5.1-3.3 1.6zM16.8 1.8h-3.4l-1.9 5.1 3.3 1.6z" fill="currentColor" opacity=".55"/><circle cx="12" cy="14.6" r="7.4" fill="currentColor"/><path d="M12 10.2l1.35 2.75 3.03.44-2.19 2.13.52 3.02L12 17.12l-2.71 1.42.52-3.02-2.19-2.13 3.03-.44z" class="tb-star"/></svg>'
};
function stStats(p) {
  const results = (p && p.results) || [];
  const taken = results.length;
  let avg = 0, best = 0;
  if (taken) {
    const pcts = results.map(r => r.total ? (r.correct / r.total) * 100 : 0);
    avg = Math.round(pcts.reduce((a, b) => a + b, 0) / taken);
    best = Math.round(Math.max.apply(null, pcts));
  }
  const ranks = results.map(r => r.rank).filter(n => n > 0);
  const bestRank = ranks.length ? Math.min.apply(null, ranks) : 0;
  return { results, taken, avg, best, bestRank, tier: stTier(taken, avg) };
}
function renderStudentDash(p, tab, fromCache) {
  tab = tab === 'badges' ? 'badges' : 'account';
  const st = stStats(p);
  const ROOMS_N = ((p && p.rooms) || []).length;
  const { results, taken, avg, best, bestRank, tier } = st;
  const g = (p && p.game) || { xp: 0, level: 1, streak: 0, best: 0, ach: {} };
  const li = lvlInfo(g.xp);
  app.className = 'has-tabbar';
  let body;
  if (tab === 'account') {
    body = `
    <div class="sh-cover"></div>
    <div class="sh-head">
      <div class="sh-avatar sh-avatar-xl">${p && p.pfp ? `<img src="${p.pfp}" alt="">` : '🎓'}</div>
      <h2 class="sh-name">${esc(p ? p.name : 'Student')}</h2>
      <p class="sh-email">${esc(p ? p.email : '')}</p>
      <button class="id-strip ${tier.cls}" id="st-tier" onclick="go('#/student/badges')" title="Open my badges">
        <span class="ids-badge">${tierBadge(tier.key, 44, 'live')}</span>
        <span class="ids-main"><b>${tier.name}</b><small>${tier.title}</small></span>
        <span class="ids-lvl">${levelBadge(li.L, 30)}<span><b>Lv ${li.L}</b><small>${li.band.title}</small></span></span>
        <span class="ids-go" aria-hidden="true">›</span>
      </button>
      <div class="sh-actions"><button class="btn btn-ghost btn-sm" id="st-set">✏️ Edit profile</button></div>
    </div>
    <div class="sh-stats">
      <div class="sh-stat"><div class="n">${bn(taken)}</div><div class="l">Exams taken</div></div>
      <div class="sh-stat"><div class="n">${bn(avg)}%</div><div class="l">Average score</div></div>
      <div class="sh-stat"><div class="n">${bn(best)}%</div><div class="l">Best score</div></div>
      <div class="sh-stat"><div class="n">${bestRank ? `<span class="br-medal">${rankMedal(bestRank, 26)}</span>` : '—'}</div><div class="l">Best rank</div></div>
    </div>
    <button class="card sh-card sx-myrooms" id="st-rooms" onclick="go('#/student')">
      <span class="ic">🏫</span><span class="sx-mr-main"><b>My rooms</b><small>${ROOMS_N ? ROOMS_N + ' of 5 teachers joined' : 'Join your teacher’s room with a code'}</small></span><span class="ids-go">›</span>
    </button>
    <div class="card sh-card">
      <div class="sh-card-t"><span class="ic amber">📊</span>My results</div>
      ${results.length ? `<div class="sh-results">${results.map(r => {
        const pct = r.total ? Math.round((r.correct / r.total) * 100) : 0;
        const good = pct >= 50;
        return `<div class="sh-result">
          <div class="sh-r-ic ${good ? 'good' : 'bad'}">${good ? '✓' : '✗'}</div>
          <div class="sh-r-main">
            <div class="sh-r-title">${esc(r.title || 'Exam')}</div>
            <div class="sh-r-date">${r.at ? new Date(r.at).toLocaleDateString() : ''}</div>
          </div>
          <div class="sh-r-side">
            <div class="sh-r-score ${good ? 'good' : 'bad'}">${bn(r.correct)}/${bn(r.total)}</div>
            ${r.rank ? `<div class="sh-rank ${r.rank <= 3 ? 'r' + r.rank : ''}">${rankMedal(r.rank, 15)} #${bn(r.rank)}</div>` : ''}
          </div>
        </div>`;
      }).join('')}</div>` : `<div class="sh-empty"><span class="big">📝</span>No exams yet.<br>Join with a room code — your results will appear here.</div>`}
    </div>
    <button class="btn btn-ghost sh-logout" id="st-logout">↩ Log out</button>`;
  } else {
    const got = Object.keys(g.ach || {}).length;
    body = `
    <div class="bd-cover">
      <div class="bd-title">
        <h2>My Badges</h2>
        <p>${got} of ${ACH_DEF.length} achievements · ${tier.idx + 1} of ${TIERS.length} tiers</p>
      </div>
    </div>
    <div class="bd-body">
      ${playerCard(g)}
      <div class="tier-hero ${tier.cls}" id="st-tier-full" title="Badge based on your average score">
        <div class="th-badge">${tierBadge(tier.key, 84, 'live')}</div>
        <div class="th-info">
          <div class="th-kicker">Current badge</div>
          <div class="th-name">${tier.name}</div>
          <div class="th-sub">${tier.title}</div>
          <div class="th-bar"><i style="width:${tier.prog}%"></i></div>
          <div class="th-next">${tier.nextTxt}</div>
        </div>
      </div>
      <div class="card sh-card">
        <div class="sh-card-t"><span class="ic">${tierBadge('gold', 22)}</span>Badge collection<span class="bc-count">${tier.idx + 1}/${TIERS.length}</span></div>
        <div class="bdg-grid">${TIERS.map((t, i) => `
          <div class="bdg-cell ${i <= tier.idx ? 'got' : 'locked'} ${i === tier.idx ? 'cur' : ''}" title="${t.title} — ${t.req}">
            <div class="bc-art">${tierBadge(t.key, 52)}${i > tier.idx ? '<span class="bc-lock"><svg viewBox="0 0 24 24" width="13" height="13"><path d="M7 10V8a5 5 0 0 1 10 0v2h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zm2 0h6V8a3 3 0 0 0-6 0z" fill="currentColor"/></svg></span>' : ''}</div>
            <b>${t.name}</b><small>${i <= tier.idx ? (i === tier.idx ? 'Current' : 'Unlocked') : t.req}</small>
          </div>`).join('')}</div>
      </div>
      ${achievementsCard(g)}
      <div class="card sh-card">
        <div class="sh-card-t"><span class="ic"><span class="pc-xpic">XP</span></span>How to earn XP</div>
        <div class="xp-guide">
          <div><span>Finish an exam</span><b>+20</b></div>
          <div><span>Each correct answer</span><b>+10</b></div>
          <div><span>Perfect score</span><b>+50</b></div>
          <div><span>80%+ in under half the time</span><b>+30</b></div>
          <div><span>Unlock an achievement</span><b>+25 – 250</b></div>
        </div>
        <div class="hint">XP counts once per room — retakes of the same room don't add XP.</div>
      </div>
    </div>`;
  }
  app.innerHTML = `<div class="sh-wrap tab-${tab}">${body}<div class="gap-m"></div></div>${stTabbar(tab, p)}`;
  wireTabbar();
  if (tab === 'account') {
    $('#st-logout').onclick = () => {
      showModal('Log out?', 'This phone stops getting exam notifications. Your rooms, results and badges stay in your account.', 'Log out', async () => {
        const tok = getToken();
        const endpoint = await dropPush();
        try { await api('/api/students/logout', { method: 'POST', body: JSON.stringify({ token: tok, endpoint }) }); } catch (e) {}
        if (p && p.email) { lsSet(homeKey(p.email), null); }
        setToken(''); setProf(null); setRole('');
        toast('Logged out', 'ok');
        go('#/student');
        return true;
      }, 'Cancel');
    };
    $('#st-set').onclick = () => openSettings(p);
  } else {
    wireAchievements(g);
  }
  if (!fromCache && p && p.game && !document.querySelector('.cele-mask')) {
    const q = pendingCelebrations(p.email, p.game);
    if (q.length) setTimeout(() => celebrate(q, () => setSeen(p.email, p.game)), 600);
  }
}

function openSettings(p) {
  let picked = null;        // processed photo data URL (once ready)
  let pickedErr = false;    // a photo was picked but could not be read
  let pickedPromise = null; // pending photo processing
  let busy = false;
  showModal('Profile settings',
    `<div class="field">
       <label>Profile photo</label>
       <div class="sh-pfp-row">
         <div id="pfp-box" class="sh-avatar sh-avatar-lg">${p && p.pfp ? `<img src="${p.pfp}" alt="">` : '📷'}</div>
         <div>
           <button type="button" class="sh-pick" id="pfp-pick">🖼 Change photo</button>
           <input type="file" id="set-pfp" accept="image/*" hidden>
           <div class="hint">Pick any photo from your gallery.<br>It is cropped to a circle automatically.</div>
         </div>
       </div>
     </div>
     <div class="field"><label>Your name</label>
       <input class="input" id="set-name" maxlength="40" value="${esc((p && p.name) || '')}"></div>`,
    'Save changes', async () => {
      if (busy) return false;
      const name = $('#set-name').value.trim();
      if (name.length < 2) { toast('Name must be at least 2 characters', 'err'); return false; }
      if (pickedPromise) { const d = await pickedPromise; pickedPromise = null; if (d) picked = d; }
      if (pickedErr) { toast('Could not read that photo — try a JPG or PNG', 'err'); return false; }
      busy = true;
      const saveBtn = document.querySelector('.modal .btn-primary');
      if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = 'Saving…'; }
      try {
        const pfp = picked || (p && p.pfp) || '';
        const r = await api('/api/students/update', { method: 'POST', body: JSON.stringify({ token: getToken(), name, pfp }) });
        setProf(r.profile);
        toast('Profile updated ✓', 'ok');
        viewStudentHub();
        return true;
      } catch (e) {
        toast(e.message, 'err');
        busy = false;
        if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = 'Save changes'; }
        return false;
      }
    }, 'Cancel');
  const fi = $('#set-pfp');
  const pickBtn = $('#pfp-pick');
  if (pickBtn && fi) pickBtn.onclick = () => fi.click();
  if (fi) fi.onchange = () => {
    const file = fi.files && fi.files[0];
    if (!file) return;
    picked = null; pickedErr = false;
    // instant preview straight from the picked file (no waiting for processing)
    try {
      const b = $('#pfp-box');
      if (b && window.URL && URL.createObjectURL) b.innerHTML = `<img src="${URL.createObjectURL(file)}" alt="">`;
    } catch (e) {}
    pickedPromise = processPFP(file).then(d => {
      if (d) {
        picked = d;
        const b = $('#pfp-box');
        if (b) b.innerHTML = `<img src="${d}" alt="">`;
      } else pickedErr = true;
      return d;
    });
  };
}

/* =========================================================
   STUDENT — app shell: Home (rooms + live exams) · Alerts · Badges · Profile
   - stays logged in (token in storage + 400-day cookie, see tryResume)
   - up to 5 teacher rooms, saved in the account
   - phone notifications (Web Push) when a teacher adds an exam
========================================================= */
const ST_TABS = ['home', 'alerts', 'badges', 'account'];
const ST_LABEL = { home: 'Home', alerts: 'Alerts', badges: 'Badges', account: 'Profile' };
const ST_HASH = { home: '#/student', alerts: '#/student/alerts', badges: '#/student/badges', account: '#/student/me' };
const BELL_SVG = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M12 2.6a6.4 6.4 0 0 0-6.4 6.4v3.4c0 .9-.3 1.7-.8 2.4l-1 1.4a1.2 1.2 0 0 0 1 1.9h14.4a1.2 1.2 0 0 0 1-1.9l-1-1.4a4 4 0 0 1-.8-2.4V9A6.4 6.4 0 0 0 12 2.6z" fill="currentColor"/><path d="M9.2 19.6a2.9 2.9 0 0 0 5.6 0" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" opacity=".6"/><circle cx="18.4" cy="5" r="2.6" fill="#f43f5e" class="tc-dot-b"/></svg>';
const ST_ICONS = {
  home: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M3.2 10.4 11 3.6a1.5 1.5 0 0 1 2 0l7.8 6.8a1 1 0 0 1-.66 1.75H19v7.6a1.6 1.6 0 0 1-1.6 1.6h-3.2v-5.4a2.2 2.2 0 0 0-4.4 0v5.4H6.6A1.6 1.6 0 0 1 5 19.75v-7.6h-1.14a1 1 0 0 1-.66-1.75z" fill="currentColor"/></svg>',
  alerts: BELL_SVG.replace('<circle cx="18.4" cy="5" r="2.6" fill="#f43f5e" class="tc-dot-b"/>', ''),
  badges: TAB_ICONS.badges,
  account: TAB_ICONS.account
};
const homeKey = em => 'er_home_' + String(em || '').toLowerCase();
const nSeenKey = em => 'er_nseen_' + String(em || '').toLowerCase();
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
const lsSet = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
const getHome = em => { try { return JSON.parse(lsGet(homeKey(em), 'null')); } catch (e) { return null; } };
const setHome = (em, d) => lsSet(homeKey(em), JSON.stringify(d));
const myRooms = () => ((getProf() || {}).rooms) || [];
const setRole = r => lsSet('er_role', r);
function hueOf(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; }
const iniOf = s => esc(String(s || '?').trim().charAt(0).toUpperCase() || '?');
function ago(t) {
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 60) return 'now';
  if (s < 3600) return Math.floor(s / 60) + 'm';
  if (s < 86400) return Math.floor(s / 3600) + 'h';
  return Math.floor(s / 86400) + 'd';
}
function greet() { const h = new Date().getHours(); return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }
const noteIcon = m => /^📢/.test(m) ? '📢' : /^✏️/.test(m) ? '✏️' : /^🗑/.test(m) ? '🗑️' : '🔔';
const noteText = m => String(m).replace(/^(📢|✏️|🗑️|🗑|🏫)\s*/u, '');

/* ---------- log back in after the app's storage was wiped (cookie) ---------- */
let _resume = null;
function tryResume() {
  if (!_resume) _resume = api('/api/resume', { method: 'POST', body: '{}' }).then(r => {
    if (r.student && !getToken()) { setToken(r.student.token); setProf(r.student.profile); }
    if (r.teacher && !getTTok()) { setTTok(r.teacher.token); setTProf(r.teacher.teacher); }
    return r;
  }).catch(() => null);
  return _resume;
}

/* ---------- notifications (Web Push) ---------- */
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && window.isSecureContext;
function swReg() {
  if (!('serviceWorker' in navigator)) return Promise.resolve(null);
  return navigator.serviceWorker.register('sw.js').catch(() => null);
}
function b64ToU8(s) {
  const b = atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(b, c => c.charCodeAt(0));
}
async function pushState() {
  if (!pushSupported()) return isIOS() && !isStandalone() ? 'ios-install' : 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission !== 'granted') return 'off';
  try {
    const reg = await swReg();
    const sub = reg && await reg.pushManager.getSubscription();
    return sub ? 'on' : 'off';
  } catch (e) { return 'off'; }
}
async function enablePush() {
  const st = await pushState();
  if (st === 'ios-install') { showIosHelp(); return false; }
  if (st === 'unsupported') { toast('This browser can’t show notifications — try Chrome', 'err', 4200); return false; }
  if (st === 'denied') { toast('Notifications are blocked — allow them in your browser’s site settings', 'err', 5200); return false; }
  try {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast('Notifications were not allowed', 'err'); return false; }
    const reg = await swReg();
    if (!reg) throw new Error('Could not start notifications on this phone');
    await navigator.serviceWorker.ready;
    const { key } = await api('/api/students/vapid');
    let sub = await reg.pushManager.getSubscription();
    if (sub && sub.options && sub.options.applicationServerKey) {
      const cur = btoa(String.fromCharCode.apply(null, new Uint8Array(sub.options.applicationServerKey))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      if (cur !== key) { await sub.unsubscribe(); sub = null; }
    }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(key) });
    await api('/api/students/push', { method: 'POST', body: JSON.stringify({ token: getToken(), sub: sub.toJSON(), test: 1 }) });
    try { sessionStorage.setItem('er_push_sync', '1'); } catch (e) {}
    toast('🔔 Notifications are on!', 'ok');
    return true;
  } catch (e) { toast(e.message || 'Could not turn on notifications', 'err'); return false; }
}
/* the phone already allowed notifications — make sure the server knows this device (after a re-login) */
async function syncPush() {
  try {
    if (sessionStorage.getItem('er_push_sync')) return;
    if (!pushSupported() || Notification.permission !== 'granted') return;
    const reg = await swReg();
    const sub = reg && await reg.pushManager.getSubscription();
    if (!sub) return;
    await api('/api/students/push', { method: 'POST', body: JSON.stringify({ token: getToken(), sub: sub.toJSON() }) });
    sessionStorage.setItem('er_push_sync', '1');
  } catch (e) {}
}
async function dropPush() {
  let endpoint = '';
  try {
    if (pushSupported()) {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = reg && await reg.pushManager.getSubscription();
      if (sub) { endpoint = sub.endpoint; await sub.unsubscribe(); }
    }
  } catch (e) {}
  try { sessionStorage.removeItem('er_push_sync'); } catch (e) {}
  return endpoint;
}
function showIosHelp() {
  showModal('Get notifications on iPhone',
    `<div class="ios-steps">
      <div><span>1</span><p>Tap the <b>Share</b> button <b class="ios-ic">⬆︎</b> at the bottom of Safari</p></div>
      <div><span>2</span><p>Choose <b>Add to Home Screen</b></p></div>
      <div><span>3</span><p>Open <b>Exam Room</b> from your home screen and tap <b>Turn on</b> again</p></div>
    </div><div class="hint">Apple only allows notifications for apps on the home screen (iOS 16.4+).</div>`,
    'Got it', () => true);
}

/* ---------- joining an exam from anywhere (home, alerts, room) ---------- */
async function joinExam(key) {
  const name = getStuName();
  if (getSid(key)) return go('#/exam/' + key);
  const r = await api('/api/rooms/' + key + '/join', { method: 'POST', body: JSON.stringify({ name: name || 'Student', sessionId: getToken() }) });
  setSid(key, r.studentId);
  go('#/exam/' + key);
}

/* ---------- join-room sheet ---------- */
function openJoinRoom(prefill, onDone) {
  const left = 5 - myRooms().length;
  if (left <= 0) return toast('You are already in 5 rooms — leave one first (open the room → ⋯)', 'err', 4200);
  showModal('Join a room',
    `<div class="jr-sub">Enter the code your teacher shared. You can be in <b>5 rooms</b> — ${left} left.</div>
     <div class="field"><input class="input code" id="jr-code" maxlength="10" placeholder="ROOM CODE" autocomplete="off" value="${esc(prefill || '')}"></div>
     <div class="room-peek" id="jr-peek"></div>`,
    'Join room', async () => {
      const c = ($('#jr-code').value || '').trim().toUpperCase();
      if (!/^[A-Z0-9]{3,10}$/.test(c)) { toast('Enter a valid room code', 'err'); return false; }
      const b = document.querySelector('.modal .btn-primary');
      if (b) { b.disabled = true; b.textContent = 'Joining…'; }
      try {
        const r = await api('/api/students/join', { method: 'POST', body: JSON.stringify({ token: getToken(), code: c }) });
        applyHome(r);
        toast('✓ Joined ' + r.teacher + '’s room', 'ok');
        if (onDone) onDone(r);
        return true;
      } catch (e) {
        toast(e.message, 'err');
        if (b) { b.disabled = false; b.textContent = 'Join room'; }
        return false;
      }
    }, 'Cancel');
  const inp = $('#jr-code');
  let t = null;
  const peek = async v => {
    const box = $('#jr-peek'); if (!box) return;
    try {
      const d = await api('/api/rooms/' + v);
      if (d.examKey) return peek(d.parent);
      const n = d.room.exams.length;
      box.innerHTML = `<div class="exam-tag">👨‍🏫 ${esc(d.room.teacher)} · ${n ? plural(n, 'exam') + ' open' : 'no exam yet'}</div>`;
    } catch (e) { box.innerHTML = e && e.status === 404 ? '<div class="exam-tag wait">Room not found — check the code</div>' : ''; }
  };
  if (inp) {
    inp.addEventListener('input', () => {
      inp.value = inp.value.toUpperCase();
      clearTimeout(t);
      const v = inp.value.trim();
      if (!/^[A-Z0-9]{3,10}$/.test(v)) { $('#jr-peek').innerHTML = ''; return; }
      t = setTimeout(() => peek(v), 300);
    });
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { const b = document.querySelector('.modal .btn-primary'); if (b) b.click(); } });
    if (prefill) peek(prefill);
    setTimeout(() => inp.focus(), 80);
  }
}
/* store a /home response: cache + keep profile.rooms in sync */
function applyHome(d) {
  const p = getProf();
  if (!p) return;
  p.rooms = (d.rooms || []).map(r => r.code);
  setProf(p);
  setHome(p.email, d);
}
function allNotes(h) {
  const out = [];
  for (const r of (h && h.rooms) || []) {
    for (const n of r.notes || []) {
      if (/^🏫/.test(n.m)) continue;
      const ex = n.k ? (r.exams || []).find(e => e.key === n.k) : null;
      out.push(Object.assign({ teacher: r.teacher, code: r.code, exam: ex || null }, n));
    }
  }
  return out.sort((a, b) => b.id - a.id);
}
function unreadNotes(p, h) {
  const seen = Number(lsGet(nSeenKey(p.email), '0')) || 0;
  return allNotes(h).filter(n => n.id > seen && (n.exam || Date.now() - n.t < 86400000)).length;
}
function liveExams(h) {
  const out = [];
  for (const r of (h && h.rooms) || []) for (const e of r.exams || []) out.push(Object.assign({ teacher: r.teacher, room: r.code }, e));
  const now = Date.now();
  return out.filter(e => e.expAt > now).sort((a, b) => (!!a.mine - !!b.mine) || (b.createdAt - a.createdAt));
}

function stTabbar(tab, p) {
  const got = Object.keys((p && p.game && p.game.ach) || {}).length;
  const unread = p ? unreadNotes(p, getHome(p.email)) : 0;
  return `<nav class="st-tabbar tc-tabbar sx-tabbar" role="tablist" id="st-tabbar">
    ${ST_TABS.map((k, i) => `
    <button class="tb-item ${tab === k ? 'on' : ''}" id="tab-${k}" data-tab="${k}" style="--i:${i}" aria-label="${ST_LABEL[k]}" ${tab === k ? 'aria-current="page"' : ''}>
      <span class="tb-ic">${ST_ICONS[k]}${k === 'alerts' ? `<i class="tb-count sx-n" id="tb-alerts-n" ${unread ? '' : 'hidden'}>${unread > 9 ? '9+' : unread}</i>` : ''}${k === 'badges' && got ? `<i class="tb-count">${got}</i>` : ''}</span><span class="tb-lb">${ST_LABEL[k]}</span>
    </button>`).join('')}
  </nav>`;
}
function wireTabbar() {
  document.querySelectorAll('#st-tabbar .tb-item').forEach(b => {
    b.onclick = () => {
      const h = ST_HASH[b.dataset.tab] || '#/student';
      if (location.hash !== h && !(h === '#/student' && (location.hash === '' || location.hash === '#/student/home'))) go(h);
      else window.scrollTo({ top: 0, behavior: 'smooth' });
    };
  });
}

function sxHeader(p, tab) {
  const first = String((p && p.name) || 'Student').split(' ')[0];
  if (tab === 'alerts') return `
  <header class="sx-top sx-top-sm">
    <div class="blob b1"></div><div class="blob b2"></div>
    <div class="sx-ttl"><span class="sx-ttl-ic">${BELL_SVG}</span><div><h2>Notifications</h2><p>New exams from your teachers</p></div></div>
  </header>`;
  return `
  <header class="sx-top">
    <div class="blob b1"></div><div class="blob b2"></div>
    <div class="sx-hello">
      <button class="sx-av" id="sx-av" title="My profile">${p && p.pfp ? `<img src="${esc(p.pfp)}" alt="">` : iniOf(first)}</button>
      <div class="sx-hi"><small>${greet()}</small><b>${esc(first)} 👋</b></div>
      <button class="sx-bell" id="sx-bell" aria-label="Notifications">${ST_ICONS.alerts}<i id="sx-bell-n" hidden></i></button>
    </div>
    <div class="sx-stats">
      <div><b id="sx-s-rooms">–</b><small>Rooms</small></div>
      <div><b id="sx-s-live">–</b><small>Live exams</small></div>
      <div><b id="sx-s-done">–</b><small>Done</small></div>
    </div>
  </header>`;
}

async function renderStudentHome(p, tab) {
  tab = tab === 'alerts' ? 'alerts' : 'home';
  app.className = 'has-tabbar';
  app.innerHTML = `<div class="sx-wrap tab-${tab}">${sxHeader(p, tab)}
    <div class="sx-body" id="sx-body"><div class="sx-skel"></div><div class="sx-skel"></div></div>
    <div class="gap-m"></div></div>${stTabbar(tab, p)}`;
  wireTabbar();
  const myHash = location.hash;
  const alive = () => document.body.contains($('#sx-body')) && location.hash === myHash;
  let lastHtml = '', lastTab = '';
  const setBody = (el, html) => {
    if (html === lastHtml && el.dataset.painted === '1') return false;
    const calm = el.dataset.painted === '1' && lastTab === tab;
    const ae = document.activeElement, keepVal = ae && ae.id === 'sx-f-code' ? ae.value : null;
    el.classList.toggle('sx-calm', calm);
    el.innerHTML = html; el.dataset.painted = '1';
    lastHtml = html; lastTab = tab;
    if (keepVal !== null && $('#sx-f-code')) { const f = $('#sx-f-code'); f.value = keepVal; f.focus(); }
    return true;
  };
  if (tab === 'home') {
    $('#sx-av').onclick = () => go('#/student/me');
    $('#sx-bell').onclick = () => go('#/student/alerts');
  }
  let h = getHome(p.email);
  let pst = 'off';
  let lastTop = h ? (allNotes(h)[0] || {}).id || 0 : -1;

  const paintCounts = () => {
    const un = unreadNotes(p, h);
    const b = $('#tb-alerts-n');
    if (b) { b.hidden = !un; b.textContent = un > 9 ? '9+' : String(un); }
    const bn2 = $('#sx-bell-n');
    if (bn2) { bn2.hidden = !un; bn2.textContent = un > 9 ? '9+' : String(un); }
  };

  function pushCard(compact) {
    if (pst === 'on') return compact ? '' : `<div class="sx-push on"><span class="sx-p-ic">🔔</span><div><b>Notifications are on</b><small>We’ll tell you the moment a teacher adds an exam</small></div><span class="sx-p-ok">✓</span></div>`;
    if (pst === 'unsupported') return compact ? '' : `<div class="sx-push off"><span class="sx-p-ic">🔕</span><div><b>No phone notifications here</b><small>This browser can’t show them — new exams still appear below</small></div></div>`;
    if (pst === 'denied') return compact ? '' : `<div class="sx-push off"><span class="sx-p-ic">🔕</span><div><b>Notifications are blocked</b><small>Allow them in your browser’s site settings for this app</small></div></div>`;
    if (pst === 'ios-install') return `<div class="sx-push"><span class="sx-p-ic">📲</span><div><b>Get exam notifications</b><small>Add Exam Room to your Home Screen first</small></div><button class="btn btn-sm sx-p-btn" id="sx-push-on">How?</button></div>`;
    return `<div class="sx-push"><span class="sx-p-ic sx-ring">🔔</span><div><b>Turn on notifications</b><small>Get an alert as soon as sir adds an exam</small></div><button class="btn btn-sm sx-p-btn" id="sx-push-on">Turn on</button></div>`;
  }
  function examCard(e, i) {
    const now = Date.now();
    const left = e.expAt - now, span = Math.max(1, e.expAt - e.createdAt);
    const pct = Math.max(3, Math.min(100, Math.round(left / span * 100)));
    let done = e.mine || null;
    if (!done) { try { done = JSON.parse(localStorage.getItem(doneKey(e.key)) || 'null'); } catch (x) {} }
    const started = !done && !!getSid(e.key);
    const pill = done ? `<span class="rv-pill done">✓ ${bn(done.correct)}/${bn(done.total)}</span>` : started ? '<span class="rv-pill run">In progress</span>' : (now - e.createdAt < 3 * 3600000 ? '<span class="rv-pill new">New</span>' : '');
    return `<div class="sx-ex ${done ? 'is-done' : ''} ${left < 3 * 3600000 ? 'is-late' : ''}" style="--h:${hueOf(e.room)};--i:${i}">
      <div class="sx-ex-top"><span class="sx-t-av">${iniOf(e.teacher)}</span><span class="sx-t-name">${esc(e.teacher)}</span>${pill}</div>
      <b class="sx-ex-title">${esc(e.title)}</b>
      <div class="sx-ex-meta"><span>📝 ${plural(e.totalQ, 'question')}</span><span>⏱ ${Math.round(e.durationSec / 60)} min</span></div>
      <div class="sx-ex-bar"><i style="width:${pct}%"></i></div>
      <div class="sx-ex-foot"><span class="sx-left">⏳ Closes in <b>${leftTxt(left)}</b></span>
        <div class="sx-ex-btns">${done || started ? `<button class="btn btn-sm btn-ghost sx-ic-btn" data-board="${e.key}" title="Leaderboard">🏆</button>` : ''}<button class="btn btn-sm btn-primary" data-open="${e.key}">${done ? '📋 Result' : started ? '▶ Continue' : '🚀 Start'}</button></div>
      </div>
    </div>`;
  }
  function roomRow(r, i) {
    let seen = 0; try { seen = Number(localStorage.getItem(chatSeenKey(r.code)) || 0); } catch (e) {}
    const unread = r.chatLast > seen && r.last && r.last.n !== getStuName();
    const sub = r.last ? esc(r.last.m) : `Room ${esc(r.code)} · see who’s on top 👑`;
    return `<button class="sx-room ${unread ? 'unread' : ''}" data-room="${esc(r.code)}" style="--h:${hueOf(r.code)};--i:${i}">
      <span class="sx-r-av">${iniOf(r.teacher)}</span>
      <span class="sx-r-main"><b>${esc(r.teacher)}</b><small>${sub}</small></span>
      <span class="sx-r-side">${r.last ? `<time>${ago(r.last.t)}</time>` : `<span class="sx-r-code">${esc(r.code)}</span>`}
        <span class="sx-r-tags">${r.exams.length ? `<i class="sx-r-ex">📝 ${r.exams.length}</i>` : ''}${unread ? '<i class="sx-r-dot"></i>' : ''}</span></span>
    </button>`;
  }

  function paint() {
    if (!alive()) return;
    const body = $('#sx-body');
    paintCounts();
    if (!h) return;
    const rooms = h.rooms || [];
    const ex = liveExams(h);
    if (tab === 'home') {
      $('#sx-s-rooms').textContent = rooms.length + '/' + (h.max || 5);
      $('#sx-s-live').textContent = String(ex.filter(e => !e.mine).length);
      $('#sx-s-done').textContent = String((p.results || []).length);
      if (!rooms.length) {
        setBody(body, `
        <div class="sx-first">
          <div class="sx-f-art"><span>🏫</span><i>＋</i></div>
          <h3>Join your first room</h3>
          <p>Ask your teacher for the <b>room code</b>. You can join up to <b>5 teachers</b> — their exams and class progress all show up here.</p>
          <div class="link-box"><input class="input code" id="sx-f-code" maxlength="10" placeholder="ROOM CODE" autocomplete="off"><button class="btn btn-primary" id="sx-f-go">Join</button></div>
        </div>
        ${pushCard(true)}`);
        const go1 = async () => {
          const c = $('#sx-f-code').value.trim().toUpperCase();
          if (!/^[A-Z0-9]{3,10}$/.test(c)) return toast('Enter a valid room code', 'err');
          const b = $('#sx-f-go'); b.disabled = true; b.textContent = '…';
          try {
            const r = await api('/api/students/join', { method: 'POST', body: JSON.stringify({ token: getToken(), code: c }) });
            applyHome(r); h = r; h._at = Date.now();
            toast('✓ Joined ' + r.teacher + '’s room', 'ok');
            paint();
          } catch (e) { toast(e.message, 'err'); b.disabled = false; b.textContent = 'Join'; }
        };
        $('#sx-f-go').onclick = go1;
        $('#sx-f-code').onkeydown = e => { if (e.key === 'Enter') go1(); };
        $('#sx-f-code').oninput = e => { e.target.value = e.target.value.toUpperCase(); };
      } else {
        const full = rooms.length >= (h.max || 5);
        setBody(body, `
        ${pushCard(true)}
        <div class="sx-sec"><h3>🔥 Live exams</h3>${ex.length ? `<span class="sx-cnt">${ex.length}</span>` : ''}</div>
        ${ex.length ? `<div class="sx-exs">${ex.map(examCard).join('')}</div>`
          : `<div class="sx-none"><span>☕</span><div><b>No live exams right now</b><small>${pst === 'on' ? 'You’ll get a notification when a teacher adds one' : 'New exams from your teachers show up here'}</small></div></div>`}
        <div class="sx-sec"><h3>🏫 My rooms</h3><span class="sx-cnt soft">${rooms.length}/${h.max || 5}</span>${full ? '' : '<button class="sx-add" id="sx-add">＋ Join</button>'}</div>
        <div class="sx-rooms">${rooms.map(roomRow).join('')}</div>
        ${full ? `<div class="hint center">You’re in ${h.max || 5} rooms (the maximum). Open a room → ⋯ to leave it.</div>`
          : `<button class="sx-join" id="sx-join"><span class="sx-j-plus">＋</span><span><b>Join another room</b><small>${(h.max || 5) - rooms.length} of ${h.max || 5} free · enter your teacher’s code</small></span></button>`}`);
        const add = () => openJoinRoom('', r => { h = r; h._at = Date.now(); paint(); });
        if ($('#sx-add')) $('#sx-add').onclick = add;
        if ($('#sx-join')) $('#sx-join').onclick = add;
        body.querySelectorAll('[data-room]').forEach(b => { b.onclick = () => go('#/r/' + b.dataset.room); });
      }
    } else {
      const notes = allNotes(h);
      const seen = Number(lsGet(nSeenKey(p.email), '0')) || 0;
      setBody(body, `
      ${pushCard(false)}
      ${!rooms.length ? `<div class="sx-none"><span>🏫</span><div><b>No rooms yet</b><small>Join a teacher’s room on the Home tab</small></div></div>`
        : !notes.length ? `<div class="sx-none"><span>🔕</span><div><b>Nothing yet</b><small>When a teacher adds an exam, it shows up here</small></div></div>`
        : `<div class="sx-notes">${notes.map((n, i) => `
          <div class="sx-note ${n.id > seen ? 'unread' : ''} ${n.exam ? 'has-exam' : ''}" style="--h:${hueOf(n.code)};--i:${Math.min(i, 8)}">
            <span class="sx-n-ic">${noteIcon(n.m)}</span>
            <div class="sx-n-main">
              <p>${esc(noteText(n.m))}</p>
              <small><b>${esc(n.teacher)}</b> · ${ago(n.t)}${n.exam ? ` · <span class="sx-n-left">closes in ${leftTxt(n.exam.expAt - Date.now())}</span>` : ''}</small>
              ${n.exam ? `<div class="sx-n-acts"><button class="btn btn-sm btn-primary" data-open="${esc(n.exam.key)}">${n.exam.mine ? '📋 View result' : '🚀 Open exam'}</button><button class="btn btn-sm btn-ghost" data-room="${esc(n.code)}">Room</button></div>` : ''}
            </div>
          </div>`).join('')}</div>`}`);
      body.querySelectorAll('[data-room]').forEach(b => { b.onclick = () => go('#/r/' + b.dataset.room); });
      if (notes.length) lsSet(nSeenKey(p.email), String(notes[0].id));
      paintCounts();
    }
    body.querySelectorAll('[data-open]').forEach(b => {
      b.onclick = async () => { b.disabled = true; try { await joinExam(b.dataset.open); } catch (e) { toast(e.message, 'err'); b.disabled = false; refresh(); } };
    });
    body.querySelectorAll('[data-board]').forEach(b => { b.onclick = () => go('#/board/' + b.dataset.board); });
    const pb = $('#sx-push-on');
    if (pb) pb.onclick = async () => { pb.disabled = true; const okk = await enablePush(); pst = await pushState(); if (!okk) pb.disabled = false; paint(); };
  }

  async function refresh() {
    if (!alive()) { clearTimers(); return; }
    try {
      const d = await api('/api/students/home', { method: 'POST', body: JSON.stringify({ token: getToken() }) });
      if (!alive()) return;
      d._at = Date.now();
      const top = (allNotes(d)[0] || {});
      if (lastTop >= 0 && top.id > lastTop && tab === 'home' && /^📢/.test(top.m)) toast('📢 ' + top.teacher + ' added a new exam!', 'ok', 4200);
      lastTop = top.id || 0;
      h = d; applyHome(d);
      paint();
    } catch (e) {
      if (e && e.status === 401) { setToken(''); setProf(null); return renderStudentLogin('login'); }
      if (!h && alive()) $('#sx-body').innerHTML = `<div class="sx-none"><span>📡</span><div><b>You’re offline</b><small>${esc(e.message || 'Check your internet')}</small></div></div>`;
    }
  }
  paint();
  pushState().then(s => { pst = s; paint(); });
  syncPush();
  await refresh();
  S.poll = setInterval(() => { if (!document.hidden) refresh(); }, 20000);
}

/* =========================================================
   CHAT — shared by the teacher's room and the student room view
========================================================= */
const chatSeenKey = c => 'er_chat_seen_' + c;
const getStuName = () => { try { const pr = getToken() ? getProf() : null; return (pr && pr.name) || localStorage.getItem('er_name') || ((getProf() || {}).name) || ''; } catch (e) { return ''; } };
const setStuName = n => { try { localStorage.setItem('er_name', n); } catch (e) {} };
const SEND_SVG = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M3.4 11.2 19.6 4a.8.8 0 0 1 1.05 1.02l-6.5 15.6a.8.8 0 0 1-1.48-.06l-2.1-6.1-6.1-2.1a.8.8 0 0 1-.07-1.16z" fill="currentColor"/><path d="M10.6 13.4 15 9" stroke="#fff" stroke-opacity=".85" stroke-width="1.6" stroke-linecap="round"/></svg>';
function fmtClock(t) {
  const d = new Date(t);
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}
function dayLabel(t) {
  const d = new Date(t), n = new Date();
  const same = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (same(d, n)) return 'Today';
  const y = new Date(n.getTime() - 86400000);
  if (same(d, y)) return 'Yesterday';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

/* ---------- 📷 answer-mark finder: coloured dots / circles on the photo (pixel based) ----------
   AI models often mix up WHICH option a red dot sits on (two-column grids, dot hiding the letter).
   The pixels don't lie: we find the coloured marks ourselves and match them to the option boxes
   the AI returns. Pure function → also tested in node (bench/marks-test.js). */
function scanFindMarks(data, W, H) {
  // 1) coloured-ink mask on a half-size grid (a cell is "on" if any of its 4 pixels is coloured).
  //    Half size also joins the broken pieces of thin hand-drawn circles.
  const w = W >> 1, h = H >> 1, m = new Uint8Array(w * h);
  for (let y = 0; y < h * 2; y++) {
    const row = y * W * 4, cy = (y >> 1) * w;
    for (let x = 0; x < w * 2; x++) {
      const i = row + x * 4, r = data[i], g = data[i + 1], b = data[i + 2];
      const mx = r > g ? (r > b ? r : b) : (g > b ? g : b), mn = r < g ? (r < b ? r : b) : (g < b ? g : b);
      if (mx - mn > 75 && mx > 80 && (mx - mn) * 100 > mx * 45) m[cy + (x >> 1)] = 1; // saturated ink, not tinted paper
    }
  }
  // 2) connected components (8-neighbour), iterative
  const lab = new Int32Array(w * h), st = new Int32Array(w * h), comps = [];
  let n = 0;
  for (let p = 0; p < w * h; p++) {
    if (!m[p] || lab[p]) continue;
    n++; let sp = 0; st[sp++] = p; lab[p] = n;
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, area = 0;
    while (sp) {
      const q = st[--sp], qx = q % w, qy = (q / w) | 0; area++;
      if (qx < x0) x0 = qx; if (qx > x1) x1 = qx; if (qy < y0) y0 = qy; if (qy > y1) y1 = qy;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = qx + dx, ny = qy + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const t = ny * w + nx;
        if (m[t] && !lab[t]) { lab[t] = n; st[sp++] = t; }
      }
    }
    comps.push({ id: n, x0, y0, x1, y1, area });
  }
  // 3) keep round-ish blobs of mark size; fill holes row-wise so rings count like dots
  const minSide = Math.max(4, Math.round(Math.max(w, h) * 0.006)), maxSide = Math.round(Math.max(w, h) * 0.05);
  const sized = comps.filter(c => {
    const bw = c.x1 - c.x0 + 1, bh = c.y1 - c.y0 + 1;
    c.cx = (c.x0 + c.x1 + 1) / 2; c.cy = (c.y0 + c.y1 + 1) / 2; c.s = Math.max(bw, bh);
    return bw >= minSide * 0.5 && bh >= minSide * 0.5 && bw <= maxSide * 2 && bh <= maxSide;
  });
  // coloured TEXT (headings, logos, footers): 3+ letter-sized blobs side by side on one line
  const isText = c => sized.filter(b => b !== c && Math.abs(b.cy - c.cy) < c.s * 0.6 && Math.abs(b.cx - c.cx) < c.s * 3).length >= 2;
  let cand = [];
  for (const c of comps) {
    const bw = c.x1 - c.x0 + 1, bh = c.y1 - c.y0 + 1;
    if (bw < minSide || bh < minSide || bw > maxSide || bh > maxSide) continue;
    if (Math.max(bw, bh) > 1.7 * Math.min(bw, bh)) continue;
    if (isText(c)) continue;
    let filled = 0;
    for (let y = c.y0; y <= c.y1; y++) {
      let a = -1, b = -1;
      for (let x = c.x0; x <= c.x1; x++) if (lab[y * w + x] === c.id) { if (a < 0) a = x; b = x; }
      if (a >= 0) filled += b - a + 1;
    }
    const fill = filled / (bw * bh);
    if (fill < 0.55) continue;
    cand.push({ cx: (c.x0 + c.x1 + 1) / 2, cy: (c.y0 + c.y1 + 1) / 2, s: Math.max(bw, bh) });
  }
  // 4) real answer marks on a page all have about the same size → keep the biggest same-size group
  if (cand.length >= 3) {
    let best = null;
    for (const a of cand) {
      const g = cand.filter(b => b.s >= a.s * 0.7 && b.s <= a.s * 1.45);
      if (!best || g.length > best.length) best = g;
    }
    if (best.length >= 2) cand = best;
  }
  return cand.map(c => ({ y: c.cy / h * 1000, x: c.cx / w * 1000, s: c.s / Math.max(w, h) * 1000 }));
}

/* match marks to the AI's option boxes ([ymin,xmin,ymax,xmax] 0-1000). → array (per question) of
   the option index the marks point to, or -1 (no mark) / -2 (marks on 2+ options) */
function scanMatchMarks(questions, marks) {
  const hits = questions.map(() => new Set());
  for (const mk of marks) {
    let best = null;
    questions.forEach((q, qi) => (q.boxes || []).forEach((b, oi) => {
      if (!Array.isArray(b) || b.length !== 4 || !q.options[oi]) return;
      const y0 = Math.min(b[0], b[2]), y1 = Math.max(b[0], b[2]);
      const x0 = Math.min(b[1], b[3]) - 25, x1 = Math.max(b[1], b[3]); // label sits left of the text
      const dy = Math.max(y0 - mk.y, 0, mk.y - y1), dx = Math.max(x0 - mk.x, 0, mk.x - x1);
      const d = Math.hypot(dy, dx);
      if (!best || d < best.d) best = { d, qi, oi };
    }));
    if (best && best.d < 40) hits[best.qi].add(best.oi);
  }
  return hits.map(s => s.size === 1 ? [...s][0] : s.size > 1 ? -2 : -1);
}

let _scanPx = null; // last decoded page (answer marks + figure cutting share one decode)
function scanPixels(dataUrl) {
  if (_scanPx && _scanPx.src === dataUrl) return _scanPx.p;
  const p = scanPixelsRaw(dataUrl);
  _scanPx = { src: dataUrl, p };
  p.catch(() => { if (_scanPx && _scanPx.p === p) _scanPx = null; });
  return p;
}
function scanPixelsRaw(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const W = img.naturalWidth, H = img.naturalHeight, c = document.createElement('canvas');
        c.width = W; c.height = H;
        const g = c.getContext('2d'); g.drawImage(img, 0, 0);
        resolve({ data: g.getImageData(0, 0, W, H).data, W, H });
      } catch (e) { reject(e); }
    };
    img.onerror = () => reject(new Error('img'));
    img.src = dataUrl;
  });
}

/* After the AI has read a page: (1) find the coloured answer marks in the pixels and match them to the
   option boxes, (2) let a 2nd AI "teacher" solve / double-check every answer that is not clearly marked,
   (3) flag ⚠️ wherever the sources disagree. Mutates qs. */
async function scanCheckAnswers(img, r, qs, onStage) {
  const boxes = r.boxes || false;
  let px = qs.map(() => -1), marks = [];
  if (boxes && qs.length) {
    try {
      const P = await scanPixels(img);
      marks = scanFindMarks(P.data, P.W, P.H);
      if (marks.length > qs.length * 1.6 + 2) marks = []; // very colourful page → the pixels can't be trusted
      if (marks.length) px = scanMatchMarks(qs, marks);
    } catch (e) { /* keep the AI's own reading */ }
  }
  const need = [];
  qs.forEach((q, i) => {
    const p = px[i], mk = q.mk >= 0 ? q.mk : -1;
    q.kind = 'none';
    if (p >= 0 && q.options[p]) {
      if (boxes === 'good' || mk === p) { q.answer = p; q.src = 'marked'; q.kind = 'px'; need.push(i); } // solver double-checks every mark
      else { q.kind = 'clash'; q.cand = [p, mk].filter((v, k, a) => v >= 0 && a.indexOf(v) === k); q.answer = p; q.src = 'marked'; need.push(i); }
    } else if (p === -2) { q.kind = 'two'; q.unsure = true; q.why = 'Two options look marked on the page'; need.push(i); }
    else if (mk >= 0) { q.kind = 'ai-mark'; q.answer = mk; q.src = 'marked'; need.push(i); }
    else need.push(i); // nothing marked on the page → the AI must solve it
  });
  if (!need.length) return qs;
  if (onStage) onStage();
  let sol = null;
  try { sol = (await tApi('/api/scan', { action: 'solve', questions: need.map(i => Object.assign({ q: qs[i].q, options: qs[i].options }, qs[i].img ? { img: qs[i].img } : {})) })).answers; } catch (e) { sol = null; }
  need.forEach((i, k) => {
    const q = qs[i], s = sol && sol[k];
    const sa = s && s.answer >= 0 && q.options[s.answer] ? s.answer : -1;
    if (q.kind === 'px') {
      if (sa >= 0 && sa !== q.answer) {
        q.unsure = true;
        if (q.mk === sa) { q.why = `Mark on the page is unclear (${ABC[q.answer]} or ${ABC[sa]}?) — picked ${ABC[sa]}, the AI agrees`; q.answer = sa; }
        else q.why = `Mark on the page looks like ${ABC[q.answer]}, but AI thinks ${ABC[sa]}`;
      }
    } else if (q.kind === 'clash') {
      // the photo reader and the pixels disagree → never silent: pre-pick the AI's choice, but ask the sir to look
      q.unsure = true;
      if (sa >= 0 && q.cand.includes(sa)) { q.answer = sa; q.why = `The mark on the page is hard to read (${q.cand.map(c => ABC[c]).join(' or ')}?) — AI picked ${ABC[sa]}`; }
      else q.why = 'The mark on the page is hard to read' + (sa >= 0 ? ` — AI thinks ${ABC[sa]}` : '');
    } else if (q.kind === 'two') {
      if (sa >= 0) { q.answer = sa; q.why += ` — AI thinks ${ABC[sa]}`; }
    } else if (q.kind === 'ai-mark') {
      if (sa >= 0 && sa !== q.answer) { q.unsure = true; q.why = `Marked ${ABC[q.answer]} on the page, but AI thinks ${ABC[sa]}`; }
    } else { // solved by AI
      const a0 = q.answer >= 0 && q.options[q.answer] ? q.answer : -1;
      if (sa < 0) { if (a0 < 0) { q.answer = -1; q.src = 'none'; } }
      else if (a0 < 0 || a0 === sa) {
        q.answer = sa; q.src = 'solved';
        if (!s.sure) { q.unsure = true; q.why = 'AI is not sure about this answer'; }
      } else {
        // two AIs disagree: the photo reader is the stronger model when its boxes are 'good'
        q.answer = boxes === 'good' ? a0 : sa; q.src = 'solved'; q.unsure = true;
        q.why = `AI is not sure: ${ABC[a0]} or ${ABC[sa]}?`;
      }
      if (sa >= 0 && q.answer === sa && s.why && !q.explanation) q.explanation = s.why;
    }
  });
  return qs;
}

/* =========================================================
   📷 MCQ SCANNER — photo of any page → AI reads the MCQs → teacher reviews/edits → add to draft
========================================================= */
function scanShrink(file) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type || 'image/')) return reject(new Error('Please choose a photo'));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const make = (max, q) => {
          const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
          const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
          const c = document.createElement('canvas'); c.width = w; c.height = h;
          const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
          return c.toDataURL('image/jpeg', q);
        };
        let d = make(2000, 0.85);
        if (d.length > 3000000) d = make(1600, 0.78);
        if (d.length > 3000000) d = make(1280, 0.7);
        URL.revokeObjectURL(url);
        resolve(d);
      } catch (e) { URL.revokeObjectURL(url); reject(new Error('Could not open this photo')); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('This photo format is not supported — take the photo again with the camera button')); };
    img.src = url;
  });
}

function openScanner(firstFiles, opts) {
  opts = opts || {};
  const room = () => Math.max(0, 60 - (opts.used ? opts.used() : 0));
  const pages = [];   // { n, img, st: 'wait'|'read'|'done'|'err', msg, found }
  const items = [];   // { q, options[4], answer, src, unsure, explanation, page, dead }
  let busy = false, pageNo = 0, warnedOnce = false, closed = false;

  const el = document.createElement('div');
  el.className = 'scn';
  el.innerHTML = `
  <div class="scn-top">
    <button class="scn-x" id="scn-x" aria-label="Close">✕</button>
    <div class="scn-tt"><b>📷 Scan questions</b><small id="scn-sub">AI reads the MCQs from your photo</small></div>
  </div>
  <div class="scn-pages" id="scn-pages"></div>
  <div class="scn-body" id="scn-body">
    <div class="scn-hero" id="scn-hero"></div>
    <div class="scn-list" id="scn-list"></div>
    <div class="scn-more" id="scn-more" hidden>
      <button class="btn scn-addq" id="scn-addq">➕ Add a question by hand</button>
    </div>
  </div>
  <div class="scn-foot" id="scn-foot" hidden>
    <div class="scn-sum" id="scn-sum"></div>
    <button class="btn btn-primary scn-go" id="scn-go">✅ Add to exam</button>
  </div>
  <input type="file" accept="image/*" capture="environment" id="scn-in-cam" hidden>
  <input type="file" accept="image/*" multiple id="scn-in-gal" hidden>`;
  document.body.appendChild(el);
  document.body.classList.add('scn-open');
  requestAnimationFrame(() => el.classList.add('in'));
  const $s = sel => el.querySelector(sel);
  const listEl = $s('#scn-list');

  const close = () => {
    if (closed) return; closed = true;
    el.classList.remove('in');
    document.body.classList.remove('scn-open');
    window.removeEventListener('hashchange', close);
    setTimeout(() => el.remove(), 260);
  };
  window.addEventListener('hashchange', close);
  $s('#scn-x').onclick = () => {
    const live = items.filter(x => !x.dead).length;
    if (!live) return close();
    showModal('Close the scanner?', `${plural(live, 'scanned question')} will be lost. Tap <b>Add to exam</b> first to keep them.`, 'Close anyway', close);
  };
  const addFiles = list => { [...(list || [])].slice(0, 10).forEach(f => pages.push({ n: ++pageNo, file: f, st: 'wait' })); paintPages(); pump(); };
  $s('#scn-in-cam').onchange = e => { addFiles(e.target.files); e.target.value = ''; };
  $s('#scn-in-gal').onchange = e => { addFiles(e.target.files); e.target.value = ''; };

  function paintPages() {
    $s('#scn-pages').innerHTML = pages.map(p => `
      <button class="scn-pg st-${p.st}" data-pg="${p.n}" title="Page ${p.n}">
        ${p.img ? `<img src="${p.img}" alt="">` : '<span class="scn-pg-ph">🖼️</span>'}
        <span class="scn-pg-b">${p.st === 'read' ? '<i class="scn-spin"></i>' : p.st === 'done' ? '✓ ' + p.found : p.st === 'err' ? '↻ Retry' : '…'}</span>
        <span class="scn-pg-n">P${p.n}</span>
      </button>`).join('') + `
      <button class="scn-pg add" id="scn-pg-cam"><span>📷</span><small>Add page</small></button>
      <button class="scn-pg add alt" id="scn-pg-gal"><span>🖼️</span><small>Gallery</small></button>`;
    $s('#scn-pg-cam').onclick = () => $s('#scn-in-cam').click();
    $s('#scn-pg-gal').onclick = () => $s('#scn-in-gal').click();
    el.querySelectorAll('[data-pg]').forEach(b => {
      b.onclick = () => {
        const p = pages.find(x => x.n === +b.dataset.pg);
        if (!p) return;
        if (p.st === 'err') { p.st = 'wait'; paintPages(); pump(); return; }
        if (p.img) zoom(p.img, 'Page ' + p.n);
      };
    });
    paintHero();
  }

  function paintHero() {
    const reading = pages.find(p => p.st === 'read');
    const live = items.filter(x => !x.dead).length;
    const errs = pages.filter(p => p.st === 'err');
    const hero = $s('#scn-hero');
    if (!live && reading) {
      hero.innerHTML = `<div class="scn-laser"><div class="scn-ph">${reading.img ? `<img src="${reading.img}" alt="">` : ''}<i class="scn-beam"></i></div>
        <b>${reading.stage === 'check' ? `Checking the answers of page ${reading.n}…` : `AI is reading page ${reading.n}…`}</b><small>${reading.stage === 'check' ? 'A second AI double-checks every answer.' : 'Usually 15–40 seconds. Keep the app open.'}</small></div>`;
    } else if (!live && errs.length && !pages.some(p => p.st === 'wait' || p.st === 'read')) {
      const e = errs[errs.length - 1];
      hero.innerHTML = `<div class="scn-err"><span>⚠️</span><b>${esc(e.msg || 'Could not read the photo')}</b>
        <small>Tips: hold the phone straight above the page, good light, no shadow, all 4 options inside the photo.</small>
        <div class="scn-err-b"><button class="btn btn-primary btn-sm" id="scn-retry">↻ Try again</button><button class="btn btn-sm" id="scn-new">📷 New photo</button></div></div>`;
      $s('#scn-retry').onclick = () => { e.st = 'wait'; paintPages(); pump(); };
      $s('#scn-new').onclick = () => $s('#scn-in-cam').click();
    } else if (!live && !pages.length) {
      hero.innerHTML = `<div class="scn-err"><span>📷</span><b>Take a photo of a page with MCQs</b><small>Book, guide, question paper or handwritten khata.</small>
        <div class="scn-err-b"><button class="btn btn-primary btn-sm" id="scn-new">📷 Take photo</button></div></div>`;
      $s('#scn-new').onclick = () => $s('#scn-in-cam').click();
    } else if (!live && pages.length && pages.every(p => p.st === 'done')) {
      const note = pages.map(p => p.note).filter(Boolean)[0];
      hero.innerHTML = `<div class="scn-err"><span>🔍</span><b>No MCQs found in this photo</b><small>${esc(note || 'Make sure the questions and options are clearly visible.')}</small>
        <div class="scn-err-b"><button class="btn btn-primary btn-sm" id="scn-new">📷 Take another photo</button></div></div>`;
      $s('#scn-new').onclick = () => $s('#scn-in-cam').click();
    } else if (live && reading) {
      hero.innerHTML = `<div class="scn-mini"><i class="scn-spin"></i> ${reading.stage === 'check' ? 'Checking answers of' : 'Reading'} page ${reading.n}… new questions will appear below</div>`;
    } else if (live) {
      hero.innerHTML = `<div class="scn-tip">✍️ <b>Check every question.</b> Tap any text to fix it, and tap a letter <b>A–D</b> to set the correct answer.</div>`;
    } else hero.innerHTML = '';
    $s('#scn-more').hidden = !live;
    paintSum();
  }

  async function pump() {
    if (busy || closed) return;
    const p = pages.find(x => x.st === 'wait');
    if (!p) return;
    busy = true;
    p.st = 'read'; paintPages();
    try {
      if (!p.img) p.img = await scanShrink(p.file);
      paintPages();
      const r = await tApi('/api/scan', { image: p.img });
      if (closed) return;
      const qs = r.questions || [];
      await scanFigures(p, qs);
      await scanCheckAnswers(p.img, r, qs, () => { p.stage = 'check'; paintHero(); });
      if (closed) return;
      p.st = 'done'; p.stage = ''; p.found = qs.length; p.note = r.note || '';
      qs.forEach(q => { delete q.boxes; delete q.cand; delete q.fig; items.push(Object.assign({ page: p.n }, q)); addCard(items.length - 1); });
      if (p.found) toast(`Page ${p.n}: ${plural(p.found, 'question')} found ✓`, 'ok');
    } catch (e) {
      p.st = 'err'; p.msg = e.message || 'Could not read the photo';
      if (e.status === 503 || e.status === 429) toast(p.msg, 'err');
    } finally {
      busy = false;
      if (!closed) { paintPages(); pump(); }
    }
  }

  /* 🖼️ cut every figure the AI found out of this page (same box for several questions → cut once) */
  async function scanFigures(p, qs) {
    const want = qs.filter(q => Array.isArray(q.fig) && q.fig.length === 4);
    let P = null;
    if (want.length) { try { P = await scanPixels(p.img); } catch (e) { P = null; } }
    const done = {};
    qs.forEach(q => {
      if (Array.isArray(q.fig) && q.fig.length === 4) {
        const k = q.fig.join(',');
        let f = done[k];
        if (f === undefined) { try { f = P ? scanFigCut(P, q.fig) : null; } catch (e) { f = null; } done[k] = f; }
        if (f) {
          q.img = f.img; q.figRect = f.rect;
          if (!f.ok) { q.unsure = true; q.figWarn = 'Check the picture — part of it may be cut off. Tap ✂️ Crop to fix it'; }
        } else { q.unsure = true; q.figWarn = 'This question has a picture, but it could not be cut out — tap 🖼️ Add picture'; }
      } else if (FIG_WORDS.test(q.q)) {
        q.unsure = true; q.figWarn = 'This question talks about a picture — if it has one, tap 🖼️ Add picture';
      }
    });
  }

  const blank = q => !q.q.trim() || q.options.some(o => !o.trim()) || !(q.answer >= 0 && q.answer < 4);
  function cardHtml(q, i) {
    const tags = [];
    if (q.unsure) tags.push(`<button class="scq-tag warn" data-ok>⚠️ Check this <u>Looks OK</u></button>`);
    if (q.src === 'solved') tags.push(`<span class="scq-tag ai" title="Not marked on the page — the AI solved it">🤖 AI answer</span>`);
    if (q.src === 'none') tags.push(`<span class="scq-tag no">❓ Pick the answer</span>`);
    if (q.page) tags.push(`<button class="scq-tag pg" data-zoom="${q.page}">📄 P${q.page}</button>`);
    return `
      <div class="scq-top"><span class="scq-n">${i}</span><div class="scq-tags">${tags.join('')}</div><button class="scq-del" data-del title="Remove this question">🗑️</button></div>
      <textarea class="input scq-q" rows="2" maxlength="2000" placeholder="Question">${esc(q.q)}</textarea>
      ${q.img ? `<div class="scq-fig"><div class="scq-fig-i"><img src="${esc(q.img)}" alt="Figure" data-figzoom></div>
        <div class="scq-fig-b"><button data-fig="crop">✂️ Crop</button><button data-fig="new">🔄 Replace</button><button data-fig="del">🗑️ Remove</button></div></div>`
        : `<button class="scq-figadd" data-fig="add">🖼️ Add picture</button>`}
      ${q.figWarn ? `<div class="scq-why fig">🖼️ ${esc(q.figWarn)}</div>` : ''}
      <div class="scq-opts">${q.options.map((o, k) => `
        <div class="scq-o ${q.answer === k ? 'ok' : ''}">
          <button class="scq-pick" data-pick="${k}" title="Mark ${ABC[k]} as correct">${q.answer === k ? '✓' : ABC[k]}</button>
          <input class="input scq-oi" data-o="${k}" maxlength="500" value="${esc(o)}" placeholder="Option ${ABC[k]}">
        </div>`).join('')}</div>
      <div class="scq-hint">${q.answer >= 0 ? `Correct answer: <b>${ABC[q.answer]}</b>${q.src === 'solved' ? ' · chosen by AI — please confirm' : q.kind === 'px' ? ' · 🎯 from the mark on the page' : ''}` : 'Tap a letter to mark the correct answer'}</div>
      ${q.unsure && q.why ? `<div class="scq-why">💬 ${esc(q.why)}</div>` : ''}
      ${q.explanation ? `<div class="scq-exp"><span>💡</span><input class="input scq-ei" maxlength="2000" value="${esc(q.explanation)}" placeholder="Solution (optional)"></div>` : ''}`;
  }
  const grow = ta => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight + 2, 320) + 'px'; };
  function bindCard(card, idx) {
    const q = items[idx];
    const ta = card.querySelector('.scq-q');
    grow(ta);
    const touched = () => { card.classList.remove('bad'); paintSum(); };
    ta.oninput = () => { q.q = ta.value; grow(ta); touched(); };
    card.querySelectorAll('[data-o]').forEach(inp => { inp.oninput = () => { q.options[+inp.dataset.o] = inp.value; touched(); }; });
    const ei = card.querySelector('.scq-ei'); if (ei) ei.oninput = () => { q.explanation = ei.value; };
    card.querySelectorAll('[data-pick]').forEach(b => {
      b.onclick = () => { q.answer = +b.dataset.pick; q.src = 'teacher'; q.kind = ''; q.unsure = false; repaint(card, idx); paintSum(); };
    });
    const ok = card.querySelector('[data-ok]'); if (ok) ok.onclick = () => { q.unsure = false; repaint(card, idx); paintSum(); };
    card.querySelectorAll('[data-fig]').forEach(b => { b.onclick = () => figAction(b.dataset.fig, card, idx); });
    const zb = card.querySelector('[data-zoom]'); if (zb) zb.onclick = () => { const p = pages.find(x => x.n === +zb.dataset.zoom); if (p && p.img) zoom(p.img, 'Page ' + p.n); };
    card.querySelector('[data-del]').onclick = () => {
      q.dead = true; card.classList.add('gone');
      setTimeout(() => { card.remove(); renumber(); paintHero(); }, 220);
    };
  }
  function figAction(act, card, idx) {
    const q = items[idx];
    const set = f => { q.img = f.img; q.figRect = f.rect || null; q.figPage = f.page || q.figPage; q.figWarn = ''; repaint(card, idx); paintSum(); };
    const pg = pages.find(x => x.n === (q.figPage || q.page) && x.img) || pages.filter(x => x.img).slice(-1)[0];
    const fromPage = () => openFigCropper({ src: pg.img, rect: q.figRect, title: '✂️ Crop the picture · P' + pg.n }, f => set(Object.assign(f, { page: pg.n })));
    const fromFile = () => pickFigure(f => set(Object.assign(f, { page: 0 })));
    if (act === 'del') { q.img = ''; q.figRect = null; q.figWarn = ''; repaint(card, idx); paintSum(); return; }
    if (act === 'crop') { if (pg && q.figPage !== 0) return fromPage(); return fromFile(); }
    // add / replace: cut it from the scanned page, or pick another photo
    if (!pg) return fromFile();
    showModal('🖼️ Picture for this question', `<div class="fig-src">
      <button type="button" class="sh-pick" id="fs-page">✂️ Cut it from page P${pg.n}</button>
      <button type="button" class="sh-pick" id="fs-file">📷 Take / choose another photo</button></div>`, 'Close', null);
    const m = document.querySelector('.modal-mask:last-of-type');
    const fsP = document.getElementById('fs-page'), fsF = document.getElementById('fs-file');
    if (fsP) fsP.onclick = () => { if (m) m.remove(); fromPage(); };
    if (fsF) fsF.onclick = () => { if (m) m.remove(); fromFile(); };
  }
  function repaint(card, idx) {
    const n = card.querySelector('.scq-n').textContent;
    card.className = 'scq' + (items[idx].unsure ? ' warn' : '') + (items[idx].src === 'none' ? ' noans' : '');
    card.innerHTML = cardHtml(items[idx], n);
    bindCard(card, idx);
  }
  function addCard(idx) {
    const card = document.createElement('div');
    card.dataset.i = idx;
    listEl.appendChild(card);
    card.innerHTML = '<div class="scq-n">0</div>';
    repaint(card, idx);
    card.style.setProperty('--d', (Math.min(12, listEl.children.length % 12) * 40) + 'ms');
    renumber();
    paintHero();
  }
  function renumber() { [...listEl.children].forEach((c, k) => { const n = c.querySelector('.scq-n'); if (n) n.textContent = k + 1; }); }
  $s('#scn-addq').onclick = () => {
    items.push({ q: '', options: ['', '', '', ''], answer: -1, src: 'none', unsure: false, explanation: '', page: 0 });
    addCard(items.length - 1);
    const c = listEl.lastElementChild; if (c) { c.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => { const t = c.querySelector('.scq-q'); if (t) t.focus(); }, 350); }
  };

  function paintSum() {
    const live = items.filter(x => !x.dead);
    const warn = live.filter(x => x.unsure).length;
    const ai = live.filter(x => x.src === 'solved').length;
    const bad = live.filter(blank).length;
    $s('#scn-foot').hidden = !live.length;
    $s('#scn-sub').textContent = pages.length ? `${plural(pages.length, 'page')} · ${plural(live.length, 'question')} found` : 'AI reads the MCQs from your photo';
    const bits = [`<b>${plural(live.length, 'question')}</b>`];
    if (warn) bits.push(`<span class="w">⚠️ ${warn} to check</span>`);
    if (bad) bits.push(`<span class="b">✍️ ${bad} incomplete</span>`);
    if (ai) bits.push(`<span class="a">🤖 ${ai} AI answer${ai === 1 ? '' : 's'}</span>`);
    $s('#scn-sum').innerHTML = bits.join('');
    const go = $s('#scn-go');
    go.textContent = `✅ Add ${live.length} to exam`;
    go.disabled = !live.length;
  }

  $s('#scn-go').onclick = () => {
    const cards = [...listEl.children];
    const liveIdx = cards.map(c => +c.dataset.i).filter(i => items[i] && !items[i].dead);
    const firstBad = liveIdx.find(i => blank(items[i]));
    cards.forEach(c => c.classList.toggle('bad', blank(items[+c.dataset.i])));
    if (firstBad !== undefined) {
      const c = cards.find(x => +x.dataset.i === firstBad);
      const q = items[firstBad];
      const why = !q.q.trim() ? 'write the question' : q.options.some(o => !o.trim()) ? 'fill all 4 options' : 'tap the correct answer (A–D)';
      if (c) c.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return toast(`Question ${cards.indexOf(c) + 1}: ${why}`, 'err');
    }
    const firstWarn = liveIdx.find(i => items[i].unsure);
    if (firstWarn !== undefined && !warnedOnce) {
      warnedOnce = true;
      const c = cards.find(x => +x.dataset.i === firstWarn);
      if (c) { c.scrollIntoView({ behavior: 'smooth', block: 'center' }); c.classList.add('pulse'); setTimeout(() => c.classList.remove('pulse'), 1200); }
      $s('#scn-go').textContent = '✅ Add anyway';
      return toast('Some questions are marked ⚠️ — check them, or tap Add again', 'err');
    }
    const ready = liveIdx.map(i => items[i]);
    if (ready.length > room()) return toast(`An exam can have 60 questions — you can add ${room()} more. Remove some first.`, 'err');
    const qs = ready.map(q => Object.assign({ q: q.q.trim(), options: q.options.map(o => o.trim()), answer: q.answer, explanation: (q.explanation || '').trim() }, q.img ? { img: q.img } : {}));
    if (opts.onAdd) opts.onAdd(qs);
    close();
  };

  function zoom(src, title) {
    const z = document.createElement('div');
    z.className = 'scn-zoom';
    z.innerHTML = `<div class="scn-zoom-top"><b>${esc(title)}</b><button class="scn-x">✕</button></div><div class="scn-zoom-img"><img src="${src}" alt=""></div>`;
    z.onclick = e => { if (e.target.closest('.scn-x') || e.target === z) z.remove(); };
    el.appendChild(z);
  }

  paintPages();
  if (firstFiles && firstFiles.length) addFiles(firstFiles);
  return { close };
}

/* ---------- 🖼️ figure cropper: AI box → exact crop of the drawing → clean white image ----------
   The AI gives a rough box [ymin,xmin,ymax,xmax] (0-1000) around a drawing. We fix it with the ink in
   the photo: the drawing's strokes (big connected pieces) are taken whole even if the box cut them,
   labels next to the strokes (A, B, 30°, 5 cm…) come along, and text that only touches the box
   (question text, an option row, an answer dot) is left out — and painted white if it sits inside
   the final rectangle. Pure JS on an RGBA array, so it is unit-testable in node. */
function scanFigBg(data, W, H, x0, y0, x1, y1) {
  // paper brightness per block (max of its 3×3 neighbour blocks) → copes with shadows + uneven light
  const B = Math.max(12, Math.round(Math.max(W, H) / 70));
  const bx0 = Math.floor(x0 / B), by0 = Math.floor(y0 / B), bx1 = Math.floor((x1 - 1) / B), by1 = Math.floor((y1 - 1) / B);
  const nx = bx1 - bx0 + 1, ny = by1 - by0 + 1, raw = new Float32Array(nx * ny);
  for (let by = 0; by < ny; by++) for (let bx = 0; bx < nx; bx++) {
    let mx = 0;
    const ya = (by0 + by) * B, yb = Math.min(H, ya + B), xa = (bx0 + bx) * B, xb = Math.min(W, xa + B);
    for (let y = ya; y < yb; y += 2) for (let x = xa; x < xb; x += 2) {
      const i = (y * W + x) * 4, l = data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11;
      if (l > mx) mx = l;
    }
    raw[by * nx + bx] = mx;
  }
  const bg = new Float32Array(nx * ny);
  for (let by = 0; by < ny; by++) for (let bx = 0; bx < nx; bx++) {
    let mx = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const yy = by + dy, xx = bx + dx;
      if (yy >= 0 && yy < ny && xx >= 0 && xx < nx && raw[yy * nx + xx] > mx) mx = raw[yy * nx + xx];
    }
    bg[by * nx + bx] = Math.max(60, mx);
  }
  // bilinear between block centres → smooth paper level (no blocky patches after cleaning)
  return (x, y) => {
    const fx = Math.min(nx - 1, Math.max(0, x / B - bx0 - 0.5)), fy = Math.min(ny - 1, Math.max(0, y / B - by0 - 0.5));
    const ix = Math.floor(fx), iy = Math.floor(fy), jx = Math.min(nx - 1, ix + 1), jy = Math.min(ny - 1, iy + 1), tx = fx - ix, ty = fy - iy;
    return (bg[iy * nx + ix] * (1 - tx) + bg[iy * nx + jx] * tx) * (1 - ty) + (bg[jy * nx + ix] * (1 - tx) + bg[jy * nx + jx] * tx) * ty;
  };
}

function scanFigRect(data, W, H, box) {
  if (!Array.isArray(box) || box.length !== 4) return null;
  let [ya, xa, yb, xb] = box.map(v => Math.max(0, Math.min(1000, +v || 0)));
  if (ya > yb) [ya, yb] = [yb, ya];
  if (xa > xb) [xa, xb] = [xb, xa];
  const A = { x0: Math.floor(xa / 1000 * W), y0: Math.floor(ya / 1000 * H), x1: Math.ceil(xb / 1000 * W), y1: Math.ceil(yb / 1000 * H) };
  if (A.x1 - A.x0 < W * 0.02 || A.y1 - A.y0 < H * 0.01) return null; // too small to be a drawing
  const D = Math.max(W, H);
  // search window: the drawing may stick out of the AI box
  const gx = Math.round(Math.max(D * 0.04, (A.x1 - A.x0) * 0.35)), gy = Math.round(Math.max(D * 0.04, (A.y1 - A.y0) * 0.35));
  const S = { x0: Math.max(0, A.x0 - gx), y0: Math.max(0, A.y0 - gy), x1: Math.min(W, A.x1 + gx), y1: Math.min(H, A.y1 + gy) };
  const sw = S.x1 - S.x0, sh = S.y1 - S.y0, n = sw * sh;
  const bg = scanFigBg(data, W, H, S.x0, S.y0, S.x1, S.y1);
  const ink = new Uint8Array(n);
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    const i = ((S.y0 + y) * W + S.x0 + x) * 4, l = data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11;
    if (l < bg(S.x0 + x, S.y0 + y) * 0.62) ink[y * sw + x] = 1;
  }
  // connected pieces of ink (8-neighbour)
  const lab = new Int32Array(n), comps = [], st = new Int32Array(n);
  for (let p = 0; p < n; p++) {
    if (!ink[p] || lab[p]) continue;
    const id = comps.length + 1, c = { id, x0: sw, y0: sh, x1: 0, y1: 0, px: 0, sat: 0 };
    let top = 0; st[top++] = p; lab[p] = id;
    while (top) {
      const q = st[--top], x = q % sw, y = (q - x) / sw;
      c.px++;
      if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y;
      const i = ((S.y0 + y) * W + S.x0 + x) * 4, mx = Math.max(data[i], data[i + 1], data[i + 2]), mn = Math.min(data[i], data[i + 1], data[i + 2]);
      if (mx - mn > 80) c.sat++;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy; if (yy < 0 || yy >= sh) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx; if (xx < 0 || xx >= sw) continue;
          const qq = yy * sw + xx;
          if (ink[qq] && !lab[qq]) { lab[qq] = id; st[top++] = qq; }
        }
      }
    }
    c.x1++; c.y1++; c.w = c.x1 - c.x0; c.h = c.y1 - c.y0; c.cx = (c.x0 + c.x1) / 2; c.cy = (c.y0 + c.y1) / 2;
    comps.push(c);
  }
  // window-local AI box
  const a = { x0: A.x0 - S.x0, y0: A.y0 - S.y0, x1: A.x1 - S.x0, y1: A.y1 - S.y0 };
  // typical letter height on this page
  const hs = comps.filter(c => c.h >= D * 0.005 && c.h <= D * 0.03 && c.px >= 6).map(c => c.h).sort((p, q) => p - q);
  const tH = hs.length >= 5 ? hs[hs.length >> 1] : D * 0.014;
  const inside = (c, r, m) => Math.max(0, Math.min(c.x1, r.x1 + m) - Math.max(c.x0, r.x0 - m)) * Math.max(0, Math.min(c.y1, r.y1 + m) - Math.max(c.y0, r.y0 - m)) / (c.w * c.h);
  const isBig = c => (c.h > tH * 2.2 && c.w > tH * 0.8) || (c.w > tH * 5 && c.h < tH * 0.6) || (c.w > tH * 2.2 && c.h > tH * 2.2 && c.px > tH * 3);
  const isMark = c => c.sat > c.px * 0.5 && c.px > c.w * c.h * 0.45 && c.w < tH * 2.5 && c.h < tH * 2.5; // filled coloured answer dot
  // 1) the drawing's strokes
  const sel = new Set();
  let U = null;
  const grow = c => { sel.add(c.id); U = U ? { x0: Math.min(U.x0, c.x0), y0: Math.min(U.y0, c.y0), x1: Math.max(U.x1, c.x1), y1: Math.max(U.y1, c.y1) } : { x0: c.x0, y0: c.y0, x1: c.x1, y1: c.y1 }; };
  const bigs = comps.filter(c => isBig(c) && !isMark(c));
  bigs.forEach(c => { if (inside(c, a, tH * 0.6) >= 0.5) grow(c); });
  for (let k = 0; k < 3 && U; k++) bigs.forEach(c => { if (!sel.has(c.id) && inside(c, U, tH * 0.3) >= 0.6) grow(c); });
  // 2) labels / dashes / captions
  const smalls = comps.filter(c => !sel.has(c.id) && !isMark(c) && c.px >= 3);
  const region = U ? { x0: Math.min(U.x0, a.x0), x1: Math.max(U.x1, a.x1) } : { x0: a.x0, x1: a.x1 };
  // text row test: chain of neighbours on the same line that runs well outside the drawing
  const rowRuns = c => {
    let lo = c.x0, hi = c.x1, changed = true;
    const row = smalls.filter(o => Math.abs(o.cy - c.cy) < tH * 0.6);
    while (changed) {
      changed = false;
      for (const o of row) if (o.x1 >= lo - tH * 1.6 && o.x0 <= hi + tH * 1.6 && (o.x0 < lo || o.x1 > hi)) { lo = Math.min(lo, o.x0); hi = Math.max(hi, o.x1); changed = true; }
    }
    return lo < region.x0 - tH * 2 || hi > region.x1 + tH * 2;
  };
  let anchor = new Set([...sel]); // pieces a label may attach to: first the strokes, then already-taken labels
  const near = (c, m) => { // ink of an anchor piece within m px of this piece
    const x0 = Math.max(0, Math.floor(c.x0 - m)), x1 = Math.min(sw, Math.ceil(c.x1 + m)), y0 = Math.max(0, Math.floor(c.y0 - m)), y1 = Math.min(sh, Math.ceil(c.y1 + m));
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const l = lab[y * sw + x]; if (l && l !== c.id && anchor.has(l)) return true; }
    return false;
  };
  const inA = c => c.cx > a.x0 - tH * 0.3 && c.cx < a.x1 + tH * 0.3 && c.cy > a.y0 - tH * 0.3 && c.cy < a.y1 + tH * 0.3;
  const S0 = U ? { ...U } : null; // strokes only
  const taken = [];
  for (let round = 0; round < 4; round++) {
    const pick = [];
    smalls.forEach(c => {
      if (sel.has(c.id)) return;
      if (c.w > tH * 6 && c.h < tH * 1.6 && !inA(c)) return; // a word that only touches the area
      const speck = Math.max(c.w, c.h) < tH * 0.4; // dust / paper texture — only kept when it touches the drawing
      const close = S0 && c.cx > U.x0 - tH * 2.5 && c.cx < U.x1 + tH * 2.5 && c.cy > S0.y0 - tH * 2.5 && c.cy < S0.y1 + tH * 2.5
        && (!round || (c.cy > S0.y0 - tH && c.cy < S0.y1 + tH * 0.5)); // chained labels stay beside the drawing, never walk into text below
      const touch = close && near(c, speck ? tH * 0.5 : round ? tH * 0.9 : tH * 1.6);
      // round 0 only: inside the AI box but not touching the drawing — fine below it (a caption like
      // "চিত্র: ক্যাপসুল"), but above the drawing it is almost always the previous question's options
      const loose = S0 && c.cy < S0.y0 + tH * 0.5;
      // a caption row is taken whole: the next glyph on the same line as a taken one comes along
      const mate = round && !speck && taken.some(p => Math.abs(p.cy - c.cy) < tH * 0.6 && Math.max(p.x0 - c.x1, c.x0 - p.x1) < tH * 1.2);
      const ok = touch || mate || (!round && !speck && inA(c) && !loose);
      if (ok && !rowRuns(c)) pick.push(c);
    });
    if (!pick.length) break;
    pick.forEach(grow);
    taken.push(...pick);
    anchor = new Set([...sel]);
  }
  if (!U) return null;
  // 3) final rectangle + padding; pieces that were not chosen get painted white
  const pad = Math.round(Math.max(6, tH * 0.6));
  const r = { x0: Math.max(0, S.x0 + U.x0 - pad), y0: Math.max(0, S.y0 + U.y0 - pad), x1: Math.min(W, S.x0 + U.x1 + pad), y1: Math.min(H, S.y0 + U.y1 + pad) };
  if (r.x1 - r.x0 < 12 || r.y1 - r.y0 < 12) return null;
  const drop = new Uint8Array((r.x1 - r.x0) * (r.y1 - r.y0));
  for (let y = r.y0; y < r.y1; y++) for (let x = r.x0; x < r.x1; x++) {
    const l = lab[(y - S.y0) * sw + (x - S.x0)];
    if (l && !sel.has(l)) drop[(y - r.y0) * (r.x1 - r.x0) + (x - r.x0)] = 1;
  }
  // grow the white-out by 1px (anti-aliased edges of dropped letters)
  const rw = r.x1 - r.x0, rh = r.y1 - r.y0, d2 = drop.slice();
  for (let y = 0; y < rh; y++) for (let x = 0; x < rw; x++) if (drop[y * rw + x]) {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const yy = y + dy, xx = x + dx; if (yy < 0 || yy >= rh || xx < 0 || xx >= rw) continue;
      const l = lab[(r.y0 + yy - S.y0) * sw + (r.x0 + xx - S.x0)];
      if (!l) d2[yy * rw + xx] = 1;
    }
  }
  r.drop = d2;
  r.ai = A;
  r.cut = U.x0 <= 1 || U.y0 <= 1 || U.x1 >= sw - 1 || U.y1 >= sh - 1; // the drawing may go on beyond what we looked at
  return r;
}

/* clean copy of the crop: paper → pure white, ink stays crisp (keeps colours) */
function scanFigClean(data, W, H, r) {
  const w = r.x1 - r.x0, h = r.y1 - r.y0, out = new Uint8ClampedArray(w * h * 4);
  const bg = scanFigBg(data, W, H, r.x0, r.y0, r.x1, r.y1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4;
    out[o + 3] = 255;
    if (r.drop && r.drop[y * w + x]) { out[o] = out[o + 1] = out[o + 2] = 255; continue; }
    const i = ((r.y0 + y) * W + r.x0 + x) * 4, b = bg(r.x0 + x, r.y0 + y) * 0.8;
    for (let c = 0; c < 3; c++) { const v = data[i + c] / b; out[o + c] = v >= 1 ? 255 : Math.round(255 * Math.pow(v, 1.6)); }
  }
  return { w, h, data: out };
}

/* trim blank paper around a hand-drawn rectangle (keeps everything inside — no dropping) */
function scanFigTrim(data, W, H, rect) {
  const r = { x0: Math.max(0, Math.round(rect.x0)), y0: Math.max(0, Math.round(rect.y0)), x1: Math.min(W, Math.round(rect.x1)), y1: Math.min(H, Math.round(rect.y1)) };
  if (r.x1 - r.x0 < 8 || r.y1 - r.y0 < 8) return null;
  const bg = scanFigBg(data, W, H, r.x0, r.y0, r.x1, r.y1);
  let x0 = r.x1, y0 = r.y1, x1 = r.x0, y1 = r.y0;
  for (let y = r.y0; y < r.y1; y++) for (let x = r.x0; x < r.x1; x++) {
    const i = (y * W + x) * 4, l = data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11;
    if (l < bg(x, y) * 0.62) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < x0) return r; // nothing dark inside — keep what the sir chose
  const pad = Math.max(6, Math.round(Math.max(W, H) * 0.006));
  return { x0: Math.max(r.x0, x0 - pad), y0: Math.max(r.y0, y0 - pad), x1: Math.min(r.x1, x1 + 1 + pad), y1: Math.min(r.y1, y1 + 1 + pad) };
}

/* ---- browser side: pixels → small image file (data URL) ---- */
const FIG_MAX_PX = 900, FIG_MAX_LEN = 90000; // longest side · data URL length (~65 KB)
function scanFigEncode(px) {
  const c = document.createElement('canvas'); c.width = px.w; c.height = px.h;
  c.getContext('2d').putImageData(new ImageData(px.data, px.w, px.h), 0, 0);
  return figCanvasEncode(c);
}
function figCanvasEncode(src) {
  let k = Math.min(1, FIG_MAX_PX / Math.max(src.width, src.height)), best = '';
  for (let round = 0; round < 6; round++) {
    const w = Math.max(1, Math.round(src.width * k)), h = Math.max(1, Math.round(src.height * k));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, w, h);
    const tries = [];
    const wp = c.toDataURL('image/webp', 0.86); if (/^data:image\/webp/.test(wp)) tries.push(wp);
    tries.push(c.toDataURL('image/jpeg', 0.88));
    if (w * h < 500000) tries.push(c.toDataURL('image/png')); // clean line drawings are often smallest as PNG
    best = tries.sort((a, b) => a.length - b.length)[0];
    if (best.length <= FIG_MAX_LEN) return best;
    const jq = c.toDataURL('image/jpeg', 0.72); if (jq.length <= FIG_MAX_LEN) return jq;
    k *= 0.78;
  }
  return best.length <= FIG_MAX_LEN ? best : '';
}
/* AI box → exact crop → clean image. ok=false when the drawing could not be found exactly (sir should look) */
function scanFigCut(P, box) {
  let r = scanFigRect(P.data, P.W, P.H, box), ok = !!r;
  if (!r) { // fall back to the AI box itself
    const [ya, xa, yb, xb] = box;
    r = scanFigTrim(P.data, P.W, P.H, { x0: xa / 1000 * P.W - 8, y0: ya / 1000 * P.H - 8, x1: xb / 1000 * P.W + 8, y1: yb / 1000 * P.H + 8 });
    if (!r) return null;
  }
  const img = scanFigEncode(scanFigClean(P.data, P.W, P.H, r));
  if (!img) return null;
  return { img, rect: { x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1 }, ok: ok && !r.cut };
}
function scanFigFromRect(P, rect, clean) {
  const r = scanFigTrim(P.data, P.W, P.H, rect);
  if (!r) return null;
  if (clean) return { img: scanFigEncode(scanFigClean(P.data, P.W, P.H, r)), rect: r };
  const c = document.createElement('canvas'); c.width = r.x1 - r.x0; c.height = r.y1 - r.y0;
  const id = new ImageData(c.width, c.height);
  for (let y = 0; y < c.height; y++) id.data.set(P.data.subarray(((r.y0 + y) * P.W + r.x0) * 4, ((r.y0 + y) * P.W + r.x1) * 4), y * c.width * 4);
  c.getContext('2d').putImageData(id, 0, 0);
  return { img: figCanvasEncode(c), rect: r };
}
const FIG_WORDS = /চিত্র|ছবি|লেখচিত্র|figure|diagram|graph\b|picture/i;

/* ✂️ cropper: full-screen, drag the box / its corners, or draw a new box with one finger.
   o = { src, rect?, title?, clean? } → onUse({ rect, clean, P }) */
function openFigCropper(o, onUse) {
  const z = document.createElement('div');
  z.className = 'fcrop';
  z.innerHTML = `
    <div class="fcrop-top"><b>${esc(o.title || '✂️ Crop the picture')}</b><button class="scn-x" data-x aria-label="Close">✕</button></div>
    <div class="fcrop-tip">Drag the box or its corners over the picture · ＋／－ to zoom</div>
    <div class="fcrop-stage"><div class="fcrop-wrap"><img alt="" draggable="false"><div class="fcrop-box"><i data-h="nw"></i><i data-h="ne"></i><i data-h="sw"></i><i data-h="se"></i></div></div></div>
    <div class="fcrop-foot">
      <div class="fcrop-row"><label class="fcrop-cl"><input type="checkbox" ${o.clean === false ? '' : 'checked'}> ✨ Clean background</label>
        <div class="fcrop-zm"><button type="button" data-zm="-1" aria-label="Zoom out">－</button><button type="button" data-zm="1" aria-label="Zoom in">＋</button></div></div>
      <div class="fcrop-b"><button class="btn btn-ghost" data-x>Cancel</button><button class="btn btn-primary" data-use>✓ Use this part</button></div>
    </div>`;
  document.body.appendChild(z);
  const img = z.querySelector('img'), box = z.querySelector('.fcrop-box'), wrap = z.querySelector('.fcrop-wrap');
  let W = 0, H = 0, r = null, P = null;
  const done = () => z.remove();
  z.querySelectorAll('[data-x]').forEach(b => { b.onclick = done; });
  const paint = () => {
    if (!r) return;
    box.style.left = (r.x0 / W * 100) + '%'; box.style.top = (r.y0 / H * 100) + '%';
    box.style.width = ((r.x1 - r.x0) / W * 100) + '%'; box.style.height = ((r.y1 - r.y0) / H * 100) + '%';
  };
  img.onload = () => {
    W = img.naturalWidth; H = img.naturalHeight;
    const q = o.rect;
    r = q && q.x1 > q.x0 && q.y1 > q.y0 ? { x0: q.x0, y0: q.y0, x1: q.x1, y1: q.y1 }
      : o.full ? { x0: W * 0.03, y0: H * 0.03, x1: W * 0.97, y1: H * 0.97 } : { x0: W * 0.2, y0: H * 0.3, x1: W * 0.8, y1: H * 0.6 };
    paint();
    // start zoomed in on the chosen part so it is easy to adjust with a finger
    const want = q ? 0.55 * W / Math.max(1, r.x1 - r.x0) : 1;
    zoomTo(ZM.reduce((b, v) => (v <= want ? v : b), 1));
  };
  const ZM = [1, 1.5, 2.2, 3.2, 4.5];
  let zm = 1;
  const stage = z.querySelector('.fcrop-stage');
  function zoomTo(v) {
    zm = v;
    wrap.style.width = (zm * 100) + '%';
    requestAnimationFrame(() => { // keep the box in the middle of the screen
      if (!r) return;
      stage.scrollLeft = Math.max(0, (r.x0 + r.x1) / 2 / W * img.clientWidth - stage.clientWidth / 2 + 12);
      stage.scrollTop = Math.max(0, (r.y0 + r.y1) / 2 / H * img.clientHeight - stage.clientHeight / 2 + 6);
    });
  }
  z.querySelectorAll('[data-zm]').forEach(b => { b.onclick = () => { const i = ZM.indexOf(zm) + (+b.dataset.zm); if (i >= 0 && i < ZM.length) zoomTo(ZM[i]); }; });
  img.onerror = () => { toast('Could not open the photo', 'err'); done(); };
  img.src = o.src;
  // pointer handling (one finger)
  let drag = null;
  const pt = e => { const b = img.getBoundingClientRect(); return { x: Math.max(0, Math.min(W, (e.clientX - b.left) / b.width * W)), y: Math.max(0, Math.min(H, (e.clientY - b.top) / b.height * H)) }; };
  const MIN = () => Math.max(16, Math.min(W, H) * 0.03);
  wrap.addEventListener('pointerdown', e => {
    if (!r || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const p = pt(e), h = e.target.dataset && e.target.dataset.h;
    if (h) drag = { mode: h, p, r0: { ...r } };
    else if (e.target === box) drag = { mode: 'move', p, r0: { ...r } };
    else if (zm > 1) drag = { mode: 'pan', cx: e.clientX, cy: e.clientY, l: stage.scrollLeft, t: stage.scrollTop }; // zoomed in: finger moves the page
    else drag = { mode: 'new', p, r0: { x0: p.x, y0: p.y, x1: p.x, y1: p.y }, prev: { ...r } };
    wrap.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  wrap.addEventListener('pointermove', e => {
    if (!drag) return;
    if (drag.mode === 'pan') { stage.scrollLeft = drag.l - (e.clientX - drag.cx); stage.scrollTop = drag.t - (e.clientY - drag.cy); return; }
    const p = pt(e), dx = p.x - drag.p.x, dy = p.y - drag.p.y, a = drag.r0, m = MIN();
    if (drag.mode === 'move') {
      const w = a.x1 - a.x0, hh = a.y1 - a.y0, x0 = Math.max(0, Math.min(W - w, a.x0 + dx)), y0 = Math.max(0, Math.min(H - hh, a.y0 + dy));
      r = { x0, y0, x1: x0 + w, y1: y0 + hh };
    } else if (drag.mode === 'new') {
      r = { x0: Math.min(a.x0, p.x), y0: Math.min(a.y0, p.y), x1: Math.max(a.x0, p.x), y1: Math.max(a.y0, p.y) };
    } else {
      r = { ...a };
      if (drag.mode.includes('n')) r.y0 = Math.min(a.y1 - m, a.y0 + dy);
      if (drag.mode.includes('s')) r.y1 = Math.max(a.y0 + m, a.y1 + dy);
      if (drag.mode.includes('w')) r.x0 = Math.min(a.x1 - m, a.x0 + dx);
      if (drag.mode.includes('e')) r.x1 = Math.max(a.x0 + m, a.x1 + dx);
      r = { x0: Math.max(0, r.x0), y0: Math.max(0, r.y0), x1: Math.min(W, r.x1), y1: Math.min(H, r.y1) };
    }
    paint();
  });
  const up = () => {
    if (drag && drag.mode === 'new' && (r.x1 - r.x0 < MIN() || r.y1 - r.y0 < MIN())) { r = drag.prev || { ...r, x1: Math.min(W, r.x0 + MIN() * 4), y1: Math.min(H, r.y0 + MIN() * 3) }; paint(); }
    drag = null;
  };
  wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', up);
  z.querySelector('[data-use]').onclick = async () => {
    if (!r) return;
    const btn = z.querySelector('[data-use]'); btn.disabled = true; btn.textContent = 'Cutting…';
    try {
      P = P || await scanPixels(o.src);
      const clean = z.querySelector('.fcrop-cl input').checked;
      const out = scanFigFromRect(P, r, clean);
      if (!out || !out.img) throw new Error('x');
      done();
      onUse(out);
    } catch (e) { btn.disabled = false; btn.textContent = '✓ Use this part'; toast('Could not cut this part — try a bigger box', 'err'); }
  };
}

/* 🖼️ pick a picture from camera / gallery → shrink → open the cropper on it */
function pickFigure(onUse, title) {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'image/*';
  inp.onchange = async () => {
    const f = inp.files && inp.files[0];
    if (!f) return;
    try {
      const src = await scanShrink(f);
      openFigCropper({ src, title: title || '✂️ Choose the picture part', rect: null, full: true }, onUse);
    } catch (e) { toast(e.message || 'Could not open this photo', 'err'); }
  };
  inp.click();
}

/* question picture → <img> src (data URL while editing, stored ref → URL once saved) */
function qImgSrc(img, code) {
  if (!img) return '';
  if (/^data:image\//.test(img)) return img;
  return /^[a-f0-9]{16}$/.test(img) && code ? '/api/fig?k=' + encodeURIComponent(code) + '&h=' + img : '';
}
function qFigHtml(img, code, cls) {
  const s = qImgSrc(img, code);
  return s ? `<div class="q-fig ${cls || ''}"><img src="${esc(s)}" alt="Figure" decoding="async" data-figzoom></div>` : '';
}
/* tap any question picture → full screen (pinch to zoom) */
function figZoom(src) {
  const z = document.createElement('div');
  z.className = 'fig-zoom';
  z.innerHTML = `<button class="scn-x" aria-label="Close">✕</button><div class="fig-zoom-in"><img alt="Figure" src="${esc(src)}"></div>`;
  z.onclick = e => { if (e.target.closest('.scn-x') || !e.target.closest('img')) z.remove(); };
  document.body.appendChild(z);
}
document.addEventListener('click', e => {
  const im = e.target && e.target.closest && e.target.closest('img[data-figzoom]');
  if (im) { e.preventDefault(); figZoom(im.currentSrc || im.src); }
});

/* Room progress board (was the class chat) — READ-ONLY.
   Pinned 👑 top-of-the-room card + live feed of XP gains, level-ups, badges and #1 changes. */
const FB_CROWN = '<svg viewBox="0 0 32 22" aria-hidden="true"><path d="M3 19.5h26l2-14-8.2 6.3L16 1.5l-6.8 10.3L1 5.5z" fill="url(#fbg)" stroke="#9a5a06" stroke-width="1.3" stroke-linejoin="round"/><circle cx="16" cy="1.8" r="1.7" fill="#fff4b8"/><circle cx="1.6" cy="5.6" r="1.5" fill="#fff4b8"/><circle cx="30.4" cy="5.6" r="1.5" fill="#fff4b8"/><path d="M5.5 16.4h21" stroke="#fff" stroke-opacity=".55" stroke-width="1.4" stroke-linecap="round"/><defs><linearGradient id="fbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fde68a"/><stop offset=".55" stop-color="#fbbf24"/><stop offset="1" stop-color="#d97706"/></linearGradient></defs></svg>';
function fbAv(x, cls) {
  const n = String((x && x.n) || '?');
  return `<span class="fb-av ${cls || ''}" style="--h:${hueOf(x && x.i || n)}">${x && x.p ? `<img src="${esc(x.p)}" alt="" loading="lazy">` : iniOf(n)}</span>`;
}

function chatBox(host, opts) {
  let code = opts.code;
  const isT = !!opts.teacher;
  const myId = () => (opts.me ? opts.me() : '') || '';
  const msgs = new Map();
  let board = { total: 0, top: [] };
  let last = 0, active = false, timer = null, busy = false, loaded = false, open = false;
  let lastCrown = '', lastList = '';
  host.innerHTML = `
  <div class="fb ${isT ? 'is-t' : ''}">
    <div class="fb-head">
      <div class="fb-h-ic">🏆</div>
      <div class="ch-main"><b>Class progress</b><small id="fb-sub">XP · badges · rankings</small></div>
      <span class="chip live"><span class="live-dot"></span> live</span>
    </div>
    <div class="fb-crown" id="fb-crown"><div class="fb-c-load"></div></div>
    <div class="fb-list" id="fb-list"><div class="chat-empty"><span class="big">🏆</span>Loading progress…</div></div>
    <div class="fb-foot">🔒 Read-only — updates appear automatically when students finish exams</div>
  </div>`;
  const list = host.querySelector('#fb-list');
  const crown = host.querySelector('#fb-crown');
  const markSeen = () => { try { localStorage.setItem(chatSeenKey(code), String(last)); } catch (e) {} };

  function crownHtml() {
    const t = board.top || [];
    const me = myId();
    if (!t.length) {
      return `<div class="fb-c-empty"><span class="fb-c-ghost">${FB_CROWN}</span><div><b>No one on the board yet</b><small>${isT ? 'Students appear here when they add your room' : 'Finish an exam to earn XP and claim the crown'}</small></div></div>`;
    }
    const k = t[0];
    const mine = me && k.i === me;
    const rest = t.slice(1, 3);
    const myRow = me && !t.slice(0, 3).some(x => x.i === me) ? t.find(x => x.i === me) : null;
    return `
    <div class="fb-king ${mine ? 'mine' : ''}">
      <div class="fb-k-av">${fbAv(k, 'xl')}<span class="fb-k-crown">${FB_CROWN}</span></div>
      <div class="fb-k-main">
        <small>👑 Top of the room${mine ? ' · <i>that’s you!</i>' : ''}</small>
        <b>${esc(k.n)}</b>
        <div class="fb-k-stats"><span>${levelBadge(k.lv || 1, 18)} Lv ${k.lv || 1}</span><span class="xp">⚡ ${fmtN(k.xp)} XP</span><span>🏅 ${k.b || 0}</span></div>
      </div>
      <div class="fb-k-rank">#1</div>
    </div>
    <div class="fb-podium">
      ${rest.map((x, j) => `<div class="fb-p ${j ? 'bronze' : 'silver'} ${me && x.i === me ? 'mine' : ''}"><i>#${j + 2}</i>${fbAv(x)}<span><b>${esc(x.n)}</b><small>${fmtN(x.xp)} XP</small></span></div>`).join('')}
      ${myRow ? `<div class="fb-p you mine"><i>#${myRow.rk}</i>${fbAv(myRow)}<span><b>You</b><small>${fmtN(myRow.xp)} XP</small></span></div>` : ''}
      ${board.total > 1 ? `<button class="fb-all ${open ? 'on' : ''}" id="fb-all">${open ? 'Hide' : 'All ' + board.total} <span>▾</span></button>` : ''}
    </div>
    ${open ? `<div class="fb-rank">${t.map(x => `
      <div class="fb-r ${me && x.i === me ? 'mine' : ''} ${x.rk <= 3 ? 'r' + x.rk : ''}">
        <i>${x.rk <= 3 ? ['🥇', '🥈', '🥉'][x.rk - 1] : '#' + x.rk}</i>${fbAv(x)}
        <span class="fb-r-n"><b>${esc(x.n)}${me && x.i === me ? ' <em>you</em>' : ''}</b><small>Level ${x.lv || 1} · 🏅 ${x.b || 0} · ${plural(x.ex || 0, 'exam')}</small></span>
        <span class="fb-r-xp">${fmtN(x.xp)}<small>XP</small></span>
      </div>`).join('')}${board.total > t.length ? `<div class="hint center">+ ${board.total - t.length} more</div>` : ''}</div>` : ''}`;
  }

  function evHtml(m) {
    const me = myId();
    const mine = me && m.i === me;
    const who = `<b>${esc(m.n || 'Student')}</b>${mine ? '<em class="fe-you">you</em>' : ''}`;
    const time = `<time>${fmtClock(m.t)}</time>`;
    if (m.r === 'sys') {
      const canGo = !isT && m.k;
      return `<div class="fe sys"><span class="fe-ic">${/^🗑/.test(m.m) ? '🗑️' : /^✏/.test(m.m) ? '✏️' : /^🏫/.test(m.m) ? '🏫' : '📢'}</span><div class="fe-main"><p>${esc(String(m.m).replace(/^\S+\s/, ''))}</p><small>${time}</small></div>${canGo ? `<button class="cm-go" data-go="${esc(m.k)}">Open →</button>` : ''}</div>`;
    }
    if (m.e === 'xp') {
      return `<div class="fe xp ${mine ? 'mine' : ''}">${fbAv(m)}<div class="fe-main"><p>${who} earned <strong class="g">+${fmtN(m.xp)} XP</strong></p>
        <small>${m.x ? '📝 ' + esc(m.x) + ' · ' : ''}${m.rk ? 'now <b>#' + m.rk + '</b> · ' : ''}${fmtN(m.tot)} XP total · ${time}</small></div><span class="fe-chip">+${fmtN(m.xp)}</span></div>`;
    }
    if (m.e === 'lvl') {
      const b = lvlBand(m.lv || 1);
      return `<div class="fe lvl ${mine ? 'mine' : ''}"><span class="fe-badge">${levelBadge(m.lv || 1, 40)}</span><div class="fe-main"><p>${who} reached <strong class="v">Level ${m.lv}</strong></p><small>⬆️ ${esc(b.title)} rank · ${time}</small></div></div>`;
    }
    if (m.e === 'badge') {
      const d = ACH_BY[m.a] || { name: 'New badge', r: 'C', desc: '' };
      const R = RARITY[d.r] || RARITY.C;
      return `<div class="fe badge r-${d.r} ${mine ? 'mine' : ''}"><span class="fe-badge">${ACH_BY[m.a] ? achIcon(m.a, 42) : '🏅'}</span><div class="fe-main"><p>${who} unlocked <strong>${esc(d.name)}</strong></p><small><i class="ac-r r-${d.r}">${R.name}</i> +${R.xp} XP · ${esc(d.desc)} · ${time}</small></div></div>`;
    }
    if (m.e === 'top') {
      return `<div class="fe top ${mine ? 'mine' : ''}"><div class="fe-t-av">${fbAv(m)}<span class="fb-k-crown sm">${FB_CROWN}</span></div><div class="fe-main"><p>${who} is now <strong class="gd">#1</strong> in the room!</p><small>${m.was ? 'Passed ' + esc(m.was) + ' · ' : ''}${fmtN(m.xp)} XP · ${time}</small></div><span class="fe-t-1">👑</span></div>`;
    }
    if (m.e === 'join') {
      return `<div class="fe join ${mine ? 'mine' : ''}">${fbAv(m, 'sm')}<p>${who} joined the room · Level ${m.lv || 1}</p>${time}</div>`;
    }
    return '';
  }

  function render() {
    const c = crownHtml();
    if (c !== lastCrown) {
      crown.classList.toggle('fb-calm', !!lastCrown);
      crown.innerHTML = c; lastCrown = c;
      const a = crown.querySelector('#fb-all');
      if (a) a.onclick = () => { open = !open; lastCrown = ''; render(); };
    }
    const all = [...msgs.values()].filter(m => m.r === 'sys' || m.r === 'ev').sort((a, b) => b.id - a.id);
    let html = '';
    if (!all.length) {
      html = `<div class="chat-empty"><span class="big">✨</span>Nothing yet.<br>${isT ? 'When students finish exams, their XP, badges and rank changes show up here.' : 'Finish an exam — your XP and badges will show up here for the whole class.'}</div>`;
    } else {
      let prevDay = '';
      for (const m of all) {
        const day = dayLabel(m.t || Date.now());
        if (day !== prevDay) { html += `<div class="cm-day"><span>${day}</span></div>`; prevDay = day; }
        html += evHtml(m);
      }
    }
    if (html !== lastList) {
      list.classList.toggle('fb-calm', !!lastList);
      list.innerHTML = html; lastList = html;
      list.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => opts.onOpenExam ? opts.onOpenExam(b.dataset.go) : null; });
    }
    const sub = host.querySelector('#fb-sub');
    if (sub) sub.textContent = board.total ? plural(board.total, 'student') + ' · XP · badges · rankings' : 'XP · badges · rankings';
  }

  async function poll(initial) {
    if (busy || !code) return;
    busy = true;
    try {
      const d = await api('/api/chat?code=' + encodeURIComponent(code) + (initial ? '' : '&after=' + last), { t: isT ? 1 : 0 });
      let added = false;
      if (initial) msgs.clear();
      for (const m of d.msgs || []) if (!msgs.has(m.id)) { msgs.set(m.id, m); added = true; }
      for (const id of d.dels || []) if (msgs.delete(id)) added = true;
      if (d.top) { board = { total: d.total || 0, top: d.top }; added = true; }
      const prev = last;
      last = Math.max(last, d.last || 0);
      if (initial || added || !loaded) { render(); loaded = true; }
      if (active) markSeen();
      else if (last > prev && prev && opts.onNew) opts.onNew();
    } catch (e) {
      if (initial) list.innerHTML = `<div class="chat-empty"><span class="big">⚠️</span>${esc(e.message || 'Board is offline')}</div>`;
    } finally { busy = false; }
  }

  const loop = () => {
    clearInterval(timer);
    S.chatPoll = timer = setInterval(() => {
      if (!document.body.contains(list)) { clearInterval(timer); return; }
      if (!active || document.hidden) return;
      poll(false);
    }, 4000);
  };
  poll(true);
  loop();
  return {
    setActive(on) {
      active = !!on;
      if (active) { markSeen(); poll(false); }
    },
    setCode(c) { if (c && c !== code) { code = c; last = 0; lastCrown = lastList = ''; poll(true); } },
    seen() { try { return Number(localStorage.getItem(chatSeenKey(code)) || 0); } catch (e) { return 0; } },
    refresh: () => poll(false)
  };
}

/* =========================================================
   STUDENT — room view (#/r/CODE): exams + progress board
========================================================= */
const doneKey = k => 'er_done_' + k;
const lastRoomKey = 'er_last_room';
async function viewRoom(code, tabArg) {
  let tab = tabArg === 'chat' ? 'chat' : 'exams';
  app.className = '';
  app.innerHTML = `
  <div class="rv-hero">
    <div class="blob b1"></div><div class="blob b2"></div>
    <button class="hero-back" id="rv-back" title="Back">←</button>
    ${getToken() ? '<button class="hero-more" id="rv-more" title="Room options">⋯</button>' : ''}
    <div class="rv-id">
      <small>Room</small>
      <div class="rv-code">${esc(code)}</div>
      <p id="rv-teacher">Loading…</p>
    </div>
    <div class="rv-seg" role="tablist">
      <button class="rv-tab ${tab === 'exams' ? 'on' : ''}" id="rv-t-exams" data-t="exams">📝 Exams <i id="rv-n"></i></button>
      <button class="rv-tab ${tab === 'chat' ? 'on' : ''}" id="rv-t-chat" data-t="chat">🏆 Progress <i class="rv-dot" id="rv-dot" hidden></i></button>
    </div>
  </div>
  <section id="rv-exams" ${tab === 'exams' ? '' : 'hidden'}>
    <div class="pad">
      <div class="rv-me" id="rv-me"></div>
      <div class="rv-note" id="rv-note"></div>
      <div class="rv-list" id="rv-list"><div class="empty flat">Loading exams…</div></div>
    </div>
  </section>
  <section id="rv-chat" ${tab === 'chat' ? '' : 'hidden'}>
    <div class="pad"><div id="rv-chat-box"></div></div>
  </section>
  <div class="gap-m"></div>`;
  $('#rv-back').onclick = () => go(getToken() ? '#/student' : '#/join');
  const more = $('#rv-more');
  if (more) more.onclick = () => {
    const member = myRooms().includes(code);
    if (!member) return toast('This room is not in your list — tap “＋ Add room”', 'ok');
    showModal('Leave this room?', `You’ll stop seeing <b>${esc((data && data.room.teacher) || 'this teacher')}</b>’s exams and notifications. You can join again any time with the code <b class="mono">${esc(code)}</b>.`, 'Leave room', async () => {
      try {
        const r = await api('/api/students/leave', { method: 'POST', body: JSON.stringify({ token: getToken(), code }) });
        applyHome(r); toast('Left the room', 'ok'); go('#/student'); return true;
      } catch (e) { toast(e.message, 'err'); return false; }
    }, 'Cancel');
  };
  try { localStorage.setItem(lastRoomKey, code); } catch (e) {}

  let data = null, off = 0;
  const alive = () => document.body.contains($('#rv-list'));

  const paintMe = () => {
    const n = getStuName();
    const box = $('#rv-me');
    if (!box) return;
    if (getToken() && n.length >= 2) {
      const pr = getProf() || {};
      const member = myRooms().includes(code);
      box.innerHTML = `<div class="rv-hi"><span class="rv-av">${pr.pfp ? `<img src="${esc(pr.pfp)}" alt="">` : esc(n.charAt(0).toUpperCase())}</span><div><small>${member ? 'In your rooms ✓' : 'Logged in as'}</small><b>${esc(n)}</b></div>${member ? '' : '<button class="btn btn-sm btn-primary rv-add" id="rv-add">＋ Add room</button>'}</div>`;
      const ad = $('#rv-add');
      if (ad) ad.onclick = async () => {
        ad.disabled = true;
        try {
          const r = await api('/api/students/join', { method: 'POST', body: JSON.stringify({ token: getToken(), code }) });
          applyHome(r); toast('✓ Added to your rooms', 'ok'); paintMe();
        } catch (e) { toast(e.message, 'err', 4200); ad.disabled = false; }
      };
    } else if (n.length >= 2) {
      box.innerHTML = `<div class="rv-hi"><span class="rv-av">${esc(n.charAt(0).toUpperCase())}</span><div><small>Joining as</small><b>${esc(n)}</b></div><button class="tp-edit rv-edit" id="rv-edit" title="Change name">✎</button></div>`;
      $('#rv-edit').onclick = () => { setStuName(''); paintMe(); };
    } else {
      box.innerHTML = `<div class="card rv-namecard"><div class="field"><label>Your name</label>
        <input class="input" id="rv-name" maxlength="40" placeholder="Enter your full name" autocomplete="name" value="${esc((getProf() || {}).name || '')}"></div>
        <button class="btn btn-primary" id="rv-name-ok">✓ Continue</button>
        <div class="hint center mt-s">Shown on the leaderboard</div></div>`;
      const ok = () => {
        const v = $('#rv-name').value.trim().replace(/[<>]/g, '').slice(0, 40);
        if (v.length < 2) return toast('Enter your name', 'err');
        setStuName(v); paintMe(); paintExams();
      };
      $('#rv-name-ok').onclick = ok;
      $('#rv-name').addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
    }
  };

  const openExam = async key => {
    const name = getStuName();
    if (name.length < 2) { showTab('exams'); toast('Enter your name first', 'err'); const i = $('#rv-name'); if (i) i.focus(); return; }
    if (getSid(key)) return go('#/exam/' + key);
    try {
      const r = await api('/api/rooms/' + key + '/join', { method: 'POST', body: JSON.stringify({ name, sessionId: getToken() }) });
      setSid(key, r.studentId);
      go('#/exam/' + key);
    } catch (e) { toast(e.message, 'err'); refresh(); }
  };

  function paintExams() {
    if (!data || !alive()) return;
    const exams = data.room.exams || [];
    const now = Date.now() + off;
    $('#rv-teacher').textContent = '👨‍🏫 ' + data.room.teacher + '’s class';
    $('#rv-n').textContent = exams.length ? String(exams.length) : '';
    $('#rv-note').innerHTML = exams.length
      ? `<div class="rv-banner ok"><span>📢</span><div><b>${plural(exams.length, 'exam')} available</b><small>Each exam closes 24 hours after sir adds it</small></div></div>`
      : `<div class="rv-banner wait"><span>⏳</span><div><b>Sir hasn't added an exam yet</b><small>You'll get a notification as soon as he does</small></div></div>`;
    const box = $('#rv-list');
    if (!exams.length) { box.innerHTML = ''; return; }
    box.innerHTML = exams.slice().reverse().map((e, i) => {
      let done = null; try { done = JSON.parse(localStorage.getItem(doneKey(e.key)) || 'null'); } catch (x) {}
      const started = !!getSid(e.key);
      const st = done ? `<span class="rv-pill done">✓ ${bn(done.correct)}/${bn(done.total)}</span>` : started ? '<span class="rv-pill run">In progress</span>' : (now - e.createdAt < 3 * 3600000 ? '<span class="rv-pill new">New</span>' : '');
      const btn = done ? '📋 View result' : started ? '▶ Continue' : '🚀 Start exam';
      return `<div class="rv-card" style="--i:${i}">
        <div class="rv-c-top"><div class="rv-c-ic">📘</div><div class="rv-c-main"><b>${esc(e.title)}</b><small>${plural(e.totalQ, 'question')} · ${Math.round(e.durationSec / 60)} min</small></div>${st}</div>
        <div class="rv-c-foot"><span>⏳ Closes in <b>${leftTxt(e.expAt - now)}</b></span>
          <div class="rv-c-btns">${done || started ? `<button class="btn btn-sm btn-ghost" data-board="${e.key}">🏆</button>` : ''}<button class="btn btn-sm btn-primary" data-open="${e.key}">${btn}</button></div></div>
      </div>`;
    }).join('');
    box.querySelectorAll('[data-open]').forEach(b => { b.onclick = () => openExam(b.dataset.open); });
    box.querySelectorAll('[data-board]').forEach(b => { b.onclick = () => go('#/board/' + b.dataset.board); });
  }

  const chat = chatBox($('#rv-chat-box'), {
    code, name: getStuName, me: () => (getToken() && (getProf() || {}).lid) || '',
    onName: () => paintMe(),
    onNew: () => { if (tab !== 'chat') $('#rv-dot').hidden = false; },
    onOpenExam: k => openExam(k)
  });
  function showTab(t) {
    tab = t;
    $('#rv-exams').hidden = t !== 'exams';
    $('#rv-chat').hidden = t !== 'chat';
    $('#rv-t-exams').classList.toggle('on', t === 'exams');
    $('#rv-t-chat').classList.toggle('on', t === 'chat');
    try { history.replaceState(null, '', '#/r/' + code + (t === 'chat' ? '/chat' : '')); } catch (e) {}
    chat.setActive(t === 'chat');
    if (t === 'chat') $('#rv-dot').hidden = true;
    else paintMe();
  }
  $('#rv-t-exams').onclick = () => showTab('exams');
  $('#rv-t-chat').onclick = () => showTab('chat');

  const refresh = async () => {
    if (!alive()) { clearTimers(); return; }
    try {
      const d = await api('/api/rooms/' + code);
      if (!alive()) return;
      if (d.examKey) { go('#/r/' + d.parent); return; }
      data = d; off = (d.now || Date.now()) - Date.now();
      paintExams();
      if (tab !== 'chat' && d.chatLast > chat.seen()) $('#rv-dot').hidden = false;
    } catch (e) {
      if (e && e.status === 404) {
        try { if (localStorage.getItem(lastRoomKey) === code) localStorage.removeItem(lastRoomKey); } catch (x) {}
        toast('Room not found — check the code', 'err');
        go('#/join');
      }
    }
  };
  paintMe();
  showTab(tab);
  await refresh();
  S.poll = setInterval(() => { if (!document.hidden) refresh(); }, 20000);
}

/* =========================================================
   STUDENT — join (enter the room code once)
========================================================= */
function viewStudentJoin(prefillCode) {
  let last = ''; try { last = localStorage.getItem(lastRoomKey) || ''; } catch (e) {}
  const code = (prefillCode || last || '').toUpperCase();
  app.className = '';
  app.innerHTML = `
  <div class="join-hero">
    <div class="blob b1"></div><div class="blob b2"></div>
    <button class="hero-back" onclick="go(getToken() ? '#/student' : '#/')" title="Back">←</button>
    <span class="em">🚀</span>
    <h2>Enter your room</h2>
    <p>Type the room code your teacher shared</p>
  </div>
  <div class="join-form">
    <div class="card">
      <div class="field">
        <label>Room code</label>
        <input class="input code" id="j-code" placeholder="e.g. ABC123" maxlength="10" value="${esc(code)}" autocomplete="off">
      </div>
      <div class="room-peek" id="room-peek"></div>
      <div class="field">
        <label>Your name</label>
        <input class="input" id="j-name" placeholder="Enter your full name" maxlength="40" autocomplete="name">
      </div>
      <button class="btn btn-primary" id="join-btn">🚪 Enter room</button>
      <div class="hint center mt-s">Your name shows on the leaderboard ✍️</div>
    </div>
  </div>
  <div class="gap-m"></div>
  `;
  const nm0 = getStuName();
  if (nm0) $('#j-name').value = nm0;

  let chkT = null;
  window._checkRoom = async c => {
    const peek = $('#room-peek');
    if (!peek) return;
    try {
      const d = await api('/api/rooms/' + c);
      if (d.examKey) return window._checkRoom(d.parent);
      const n = d.room.exams.length;
      peek.innerHTML = `<div class="exam-tag">👨‍🏫 ${esc(d.room.teacher)} · ${n ? plural(n, 'exam') + ' open' : 'no exam yet'}</div>`;
    } catch (e) { peek.innerHTML = e && e.status === 404 ? '<div class="exam-tag wait">Room not found — check the code</div>' : ''; }
  };
  $('#j-code').addEventListener('input', () => {
    clearTimeout(chkT);
    const v = $('#j-code').value.trim().toUpperCase();
    if (!/^[A-Z0-9]{3,10}$/.test(v)) { $('#room-peek').innerHTML = ''; return; }
    chkT = setTimeout(() => window._checkRoom(v), 350);
  });
  if (code) { setTimeout(() => window._checkRoom && window._checkRoom(code), 10); const nm = $('#j-name'); if (nm && !nm.value) nm.focus(); }

  $('#join-btn').onclick = async () => {
    let c = $('#j-code').value.trim().toUpperCase();
    const name = $('#j-name').value.trim().replace(/[<>]/g, '');
    if (!/^[A-Z0-9]{3,10}$/.test(c)) return toast('Enter a valid room code', 'err');
    if (name.length < 2) return toast('Enter your name', 'err');
    const btn = $('#join-btn');
    btn.disabled = true; btn.textContent = 'Opening…';
    try {
      const d = await api('/api/rooms/' + c);
      if (d.examKey) c = d.parent;
      setStuName(name);
      go('#/r/' + c);
    } catch (e) { toast(e.message, 'err'); btn.disabled = false; btn.textContent = '🚪 Enter room'; }
  };
  ['#j-name', '#j-code'].forEach(s => $(s).addEventListener('keydown', e => { if (e.key === 'Enter') $('#join-btn').click(); }));
}

/* =========================================================
   EXAM
========================================================= */
async function viewExam(code) {
  const myHash = location.hash;
  let sid = getSid(code);
  if (!sid) {
    // not joined yet → open the room (it asks for the name)
    go('#/r/' + code);
    return;
  }

  // resume / start
  let start;
  try {
    start = await api('/api/rooms/' + code + '/start', { method: 'POST', body: JSON.stringify({ studentId: sid }) });
  } catch (e) {
    if (location.hash !== myHash) return; // user already left this page
    if (e.data && e.status === 401) {
      sessionStorage.removeItem(sidKey(code));
      go('#/r/' + code);
      toast('Please join again', 'err');
      return;
    }
    toast(e.message, 'err');
    let lr = ''; try { lr = localStorage.getItem('er_last_room') || ''; } catch (x) {}
    go(lr ? '#/r/' + lr : '#/join');
    return;
  }

  if (location.hash !== myHash) return; // slow network: user navigated away while loading
  if (start.finished) {
    S.result = start.result;
    return renderResult(code, start.result, true);
  }

  S.exam = {
    code, sid,
    questions: start.questions,
    endAt: start.endAt,
    startedAt: start.startedAt,
    durationSec: start.durationSec,
    clockOff: (start.now || Date.now()) - Date.now(),
    name: start.name,
    answers: {},
    cur: 0,
    dirty: false,
    submitting: false
  };
  // load every picture now, so a weak network mid-exam never leaves a question without its figure
  S.exam.questions.forEach(q => { if (q.img) { const im = new Image(); im.src = qImgSrc(q.img, code); } });
  renderExamShell();
  startExamTimers();
}

function renderExamShell() {
  const E = S.exam;
  app.className = '';
  app.innerHTML = `
  <div class="exam-shell">
    <div class="exam-top">
      <div class="row1">
        <span class="room-chip">Room ${esc(E.code)}</span>
        <span class="ex-name">${esc(E.name)}</span>
        <div class="timer" id="timer">⏳ 30:00</div>
      </div>
      <div class="time-bar"><i id="time-fill" style="width:100%"></i></div>
      <div class="progress-label"><span id="p-done">Answered: 0/${bn(E.questions.length)}</span><span id="p-left">Time left</span></div>
    </div>

    <div class="q-card" id="q-card"></div>

    <div class="nav-wrap">
      <div class="nav-legend"><span><i class="lg-done"></i>Answered</span><span><i class="lg-cur"></i>Current</span><span><i class="lg-todo"></i>Not yet</span></div>
      <div class="nav-pad" id="nav-pad"></div>
    </div>

    <div class="exam-bottom">
      <div class="btns">
        <button class="btn btn-next" id="prev-btn">← Previous</button>
        <button class="btn btn-next" id="next-btn">Next →</button>
      </div>
      <button class="btn btn-primary submit-btn" id="submit-btn">✅ Submit Exam</button>
    </div>
  </div>`;

  $('#prev-btn').onclick = () => { if (E.cur > 0) { E.cur--; renderQ('prev'); } };
  $('#next-btn').onclick = () => { if (E.cur < E.questions.length - 1) { E.cur++; renderQ('next'); } };
  $('#submit-btn').onclick = confirmSubmit;
  // swipe left / right on the question card to move between questions
  const qc = $('#q-card');
  let sx = null, sy = null;
  qc.addEventListener('touchstart', e => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; }, { passive: true });
  qc.addEventListener('touchend', e => {
    if (sx === null) return;
    const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    sx = sy = null;
    if (Math.abs(dx) > 60 && Math.abs(dy) < 45) (dx < 0 ? $('#next-btn') : $('#prev-btn')).click();
  }, { passive: true });
  renderQ();

  window.onbeforeunload = () => (S.exam && !S.exam.submitting && (Date.now() + (S.exam.clockOff || 0)) < S.exam.endAt) ? 'Exam in progress! Answers auto-submit when time runs out.' : undefined;
}

function renderQ(dir) {
  const E = S.exam;
  const q = E.questions[E.cur];
  const sel = E.answers[q.id];
  const card = $('#q-card');
  card.innerHTML = `
    <div class="q-num">
      <span class="n">Question ${bn(E.cur + 1)} / ${bn(E.questions.length)}</span>
      ${sel !== undefined ? '<span class="chip ok-chip">✓ Answered</span>' : '<span class="chip muted-chip">Not answered</span>'}
    </div>
    <p class="q-text">${esc(q.q)}</p>
    ${qFigHtml(q.img, E.code, 'in-exam')}
    <div class="opts">
      ${q.options.map((o, i) => `
        <button class="opt ${sel === i ? 'sel' : ''}" data-i="${i}">
          <span class="ab">${ABC[i]}</span><span class="ot">${esc(o)}</span><span class="ck">✓</span>
        </button>`).join('')}
    </div>
    ${E.cur === 0 ? '<div class="q-tip">Tap an option to choose — it jumps to the next question. Tap again to clear · swipe ← → to move.</div>' : ''}`;
  // slide-in animation in the direction of travel
  card.classList.remove('go-next', 'go-prev');
  if (dir) { void card.offsetWidth; card.classList.add(dir === 'prev' ? 'go-prev' : 'go-next'); }

  card.querySelectorAll('.opt').forEach(b => {
    b.onclick = () => {
      const i = +b.dataset.i;
      const fresh = E.answers[q.id] === undefined;
      if (E.answers[q.id] === i) delete E.answers[q.id];
      else E.answers[q.id] = i;
      E.dirty = true;
      renderQ(); renderPad();
      // first answer on this question → glide to the next unanswered-friendly spot
      if (fresh && E.answers[q.id] !== undefined && E.cur < E.questions.length - 1) {
        const at = E.cur;
        setTimeout(() => {
          if (S.exam === E && E.cur === at && !E.submitting && $('#q-card')) { E.cur++; renderQ('next'); }
        }, 420);
      }
    };
  });

  const last = E.cur === E.questions.length - 1;
  $('#prev-btn').disabled = E.cur === 0;
  $('#next-btn').disabled = last;
  $('#next-btn').textContent = last ? 'Last question' : 'Next →';
  $('#next-btn').classList.toggle('go', !last && sel !== undefined);
  renderPad(); updateProgress();
}

/* desktop keyboard: 1-4 / A-D choose, ← → move */
document.addEventListener('keydown', e => {
  if (!S.exam || S.exam.submitting || !$('#q-card') || document.querySelector('.modal-mask')) return;
  const tg = e.target && e.target.tagName;
  if (tg === 'INPUT' || tg === 'TEXTAREA' || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  const idx = ['1', '2', '3', '4'].indexOf(k) >= 0 ? +k - 1 : ['a', 'b', 'c', 'd'].indexOf(k);
  if (idx >= 0) { const o = document.querySelectorAll('#q-card .opt')[idx]; if (o) { e.preventDefault(); o.click(); } return; }
  if (k === 'arrowright') { e.preventDefault(); $('#next-btn').click(); }
  else if (k === 'arrowleft') { e.preventDefault(); $('#prev-btn').click(); }
});

function renderPad() {
  const E = S.exam;
  $('#nav-pad').innerHTML = E.questions.map((q, i) => {
    const cls = i === E.cur ? 'cur' : (E.answers[q.id] !== undefined ? 'done' : '');
    return `<button class="pdot ${cls}" data-i="${i}">${bn(i + 1)}</button>`;
  }).join('');
  $('#nav-pad').querySelectorAll('.pdot').forEach(b => {
    b.onclick = () => { const to = +b.dataset.i; const d = to > E.cur ? 'next' : to < E.cur ? 'prev' : ''; E.cur = to; renderQ(d); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  });
}

function updateProgress() {
  const E = S.exam;
  const done = E.questions.filter(q => E.answers[q.id] !== undefined).length;
  const el = $('#p-done');
  if (el) el.textContent = `Answered: ${bn(done)}/${bn(E.questions.length)}`;
  const sb = $('#submit-btn');
  if (sb && !E.submitting) {
    const all = done === E.questions.length;
    sb.classList.toggle('ready', all);
    sb.textContent = all ? '🎉 All answered — Submit Exam' : '✅ Submit Exam';
  }
}

function startExamTimers() {
  const E = S.exam;

  // clock tick
  const tick = () => {
    if (!S.exam || S.exam.code !== E.code) { clearTimers(); return; }
    const left = Math.max(0, (E.endAt - (Date.now() + (E.clockOff || 0))) / 1000);
    const t = $('#timer'), fill = $('#time-fill'), pl = $('#p-left');
    if (!t) { clearTimers(); return; }
    t.textContent = '⏳ ' + fmtTime(left);
    t.classList.toggle('warn', left <= 300 && left > 60);
    t.classList.toggle('danger', left <= 60);
    if (fill) fill.style.width = (left / E.durationSec * 100).toFixed(2) + '%';
    if (pl) pl.textContent = 'Time left ' + fmtTime(left);
    if (left <= 0) {
      clearTimers();
      doSubmit(true);
    }
  };
  tick();
  S.timer = setInterval(tick, 1000);

  // autosave answers every 20s
  S.saveIv = setInterval(() => {
    if (!S.exam || !S.exam.dirty || S.exam.submitting) return;
    S.exam.dirty = false;
    api('/api/rooms/' + E.code + '/save', {
      method: 'POST',
      body: JSON.stringify({ studentId: E.sid, answers: E.answers })
    }).catch(() => {});
  }, 20000);
}

function confirmSubmit() {
  const E = S.exam;
  const total = E.questions.length;
  const done = E.questions.filter(q => E.answers[q.id] !== undefined).length;
  const undone = total - done;
  const left = fmtTime((E.endAt - (Date.now() + (E.clockOff || 0))) / 1000);
  const firstTodo = E.questions.findIndex(q => E.answers[q.id] === undefined);
  showModal(
    'Submit the exam?',
    `<div class="m-sum">` +
      `<div class="ms-ok"><b>${bn(done)}</b><span>Answered</span></div>` +
      `<div class="ms-bad"><b>${bn(undone)}</b><span>Not answered</span></div>` +
      `<div class="ms-time"><b>${left}</b><span>Time left</span></div>` +
    `</div>` +
    (undone
      ? `<div class="m-warn">⚠️ ${bn(undone)} question${undone > 1 ? 's are' : ' is'} still unanswered. <button type="button" class="m-jump" id="m-jump">Go to question ${bn(firstTodo + 1)} →</button></div>`
      : `<div class="m-note">🎉 Every question answered — nice work!</div>`) +
    `<div class="field mt-m"><label>Your name (shown on the leaderboard)</label>` +
    `<input class="input" id="m-name" maxlength="40" value="${esc(E.name)}"></div>` +
    `<div class="m-note">Once submitted you cannot change answers.</div>`,
    'Yes, submit',
    () => {
      const inp = $('#m-name');
      const nm = inp ? inp.value.trim() : '';
      if (nm.length < 2) { toast('Write a name for the leaderboard', 'err'); return false; }
      E.name = nm;
      doSubmit(false);
    },
    'Let me review'
  );
  const jb = $('#m-jump');
  if (jb) jb.onclick = () => {
    const m = document.querySelector('.modal-mask');
    if (m) m.remove();
    const d = firstTodo > E.cur ? 'next' : 'prev';
    E.cur = firstTodo; renderQ(d);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
}

async function doSubmit(auto) {
  const E = S.exam;
  if (!E || E.submitting) return;
  E.submitting = true;
  clearTimers();
  const btn = $('#submit-btn');
  if (btn) { btn.disabled = true; btn.textContent = auto ? "Time's up — submitting..." : 'Submitting...'; }
  try {
    const r = await api('/api/rooms/' + E.code + '/submit', {
      method: 'POST',
      body: JSON.stringify({ studentId: E.sid, answers: E.answers, name: E.name, sessionId: getToken() })
    });
    if (auto) toast("Time's up! Exam auto-submitted", 'ok');
    else toast('Exam submitted ✓', 'ok');
    S.exam = null;
    renderResult(E.code, r.result, true);
  } catch (e) {
    E.submitting = false;
    if (btn) { btn.disabled = false; btn.textContent = '✅ Submit Exam'; }
    toast(e.message, 'err');
    // maybe already auto-finalized
    if (e.data && e.data.result) { S.exam = null; renderResult(E.code, e.data.result, true); }
    else if (String(e.message).toLowerCase().includes('submit') || String(e.message).toLowerCase().includes('time')) {
      try {
        const rr = await api('/api/rooms/' + E.code + '/result?studentId=' + E.sid);
        if (rr.result) { S.exam = null; renderResult(E.code, rr.result, true); }
      } catch (e2) {}
    }
  }
}

/* =========================================================
   RESULT
========================================================= */
function renderResult(code, res, confetti) {
  clearTimers();
  S.result = res;
  try { localStorage.setItem('er_done_' + code, JSON.stringify({ correct: res.correct, total: res.total })); if (res.room) localStorage.setItem('er_last_room', res.room); } catch (e) {}
  const roomOf = res.room || (function () { try { return localStorage.getItem('er_last_room') || ''; } catch (e) { return ''; } })();
  app.className = '';
  const pct = res.total ? res.correct / res.total : 0;
  const wrongs = res.questions.filter(q => !q.ok);
  const circumference = 2 * Math.PI * 74;

  const grade = pct >= 0.9 ? '🌟 Outstanding!' : pct >= 0.75 ? '🎉 Excellent work!' : pct >= 0.5 ? '👍 Good job!' : pct >= 0.3 ? '💪 Keep practicing' : '📚 Review the solutions below';
  app.innerHTML = `
  <div class="result-hero">
    <div class="blob b1"></div><div class="blob b2"></div>
    <div class="grade">${grade}</div>
    <div class="ring-wrap">
      <svg width="168" height="168" viewBox="0 0 168 168">
        <circle cx="84" cy="84" r="74" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="13"/>
        <circle id="ring" cx="84" cy="84" r="74" fill="none" stroke="url(#rg)" stroke-width="13"
          stroke-linecap="round" stroke-dasharray="${circumference}" stroke-dashoffset="${circumference}"/>
        <defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#fde047"/><stop offset="1" stop-color="#34d399"/>
        </linearGradient></defs>
      </svg>
      <div class="ring-center">
        <div class="score">${bn(res.correct)}<span>/${bn(res.total)}</span></div>
        <div class="of">correct answers</div>
        <div class="pct">${bn(Math.round(pct * 100))}%</div>
      </div>
    </div>
    <div class="pname">🎓 ${esc(res.name)}</div>
    ${res.rank ? `<div class="rank-pill ${res.rank <= 3 ? 'top' + res.rank : ''}">${rankMedal(res.rank, 26)} Rank ${bn(res.rank)}</div>` : ''}
    <div class="pmeta">${res.status === 'auto' ? '⏰ Time expired — auto submitted' : '✅ Exam submitted successfully'} · Room ${esc(code)}</div>
  </div>

  <div class="rstats">
    <div class="rstat"><div class="n">${bn(res.total)}</div><div class="l">Total questions</div></div>
    <div class="rstat good"><div class="n">${bn(res.correct)}</div><div class="l">Correct</div></div>
    <div class="rstat bad"><div class="n">${bn(res.wrong)}</div><div class="l">Wrong</div></div>
    <div class="rstat time"><div class="n">${fmtTime(res.timeTaken)}</div><div class="l">Time taken</div></div>
  </div>

  ${xpCardHtml(res)}

  ${wrongs.length ? `
  <div class="sec-head"><h3>❌ Solutions for wrong answers</h3><span class="muted">${bn(wrongs.length)}</span></div>
  <div class="wrong-list">
    ${wrongs.map(q => wItem(q, false, code)).join('')}
  </div>` : `
  <div class="sec-head"><h3>🎉 Perfect — no mistakes!</h3></div>
  <div class="wrong-list"><div class="w-item ok-item perfect"><div class="pt">${tierBadge('gold', 84, 'live')}</div><b>You answered every question correctly!</b></div></div>`}

  <details class="all-answers">
    <summary>📋 View all answers</summary>
    <div>${res.questions.map(q => wItem(q, true, code)).join('')}</div>
  </details>

  <div class="result-actions">
    <button class="btn btn-primary" onclick="go('#/board/${esc(code)}')">🏆 View Leaderboard</button>
    ${getToken() ? `<button class="btn btn-ghost" onclick="go('#/student')">👤 My account</button>` : ''}
    ${roomOf ? `<button class="btn btn-ghost" onclick="go('#/r/${esc(roomOf)}')">🏫 Back to room ${esc(roomOf)}</button>` : `<button class="btn btn-ghost" onclick="go('#/')">🏠 Back to Home</button>`}
  </div>
  <div class="gap-s"></div>`;

  // animate ring
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const ring = $('#ring');
    if (ring) {
      ring.style.transition = 'stroke-dashoffset 1.1s cubic-bezier(.2,.8,.3,1)';
      ring.style.strokeDashoffset = String(circumference * (1 - pct));
    }
  }));

  if (confetti && res.correct / res.total >= 0.5) fireConfetti();
  if (res.game) {
    if (confetti && !res.game._shown) { res.game._shown = 1; setTimeout(() => animateXp(res), 500); }
    else xpStatic(res);
  }
}

function wItem(q, showAsList, code) {
  const your = q.your !== null && q.your !== undefined ? q.options[q.your] : 'No answer';
  const correct = q.options[q.answer];
  if (q.ok) {
    return `<div class="w-item ok-item">
      <div class="wq"><span class="badge">✓</span><span>${esc(q.q)}</span></div>
      ${qFigHtml(q.img, code, 'in-res')}
      <div class="ans-line correct">Correct answer: ${ABC[q.answer]}. ${esc(correct)}</div>
    </div>`;
  }
  return `<div class="w-item">
    <div class="wq"><span class="badge">✗</span><span>${esc(q.q)}</span></div>
    ${qFigHtml(q.img, code, 'in-res')}
    <div class="ans-line yours">Your answer: ${q.your !== null && q.your !== undefined ? ABC[q.your] + '. ' + esc(your) : esc(your)}</div>
    <div class="ans-line correct">Correct answer: ${ABC[q.answer]}. ${esc(correct)}</div>
    <div class="expl">💡 ${esc(q.explanation)}</div>
  </div>`;
}

/* =========================================================
   STUDENT board
========================================================= */
async function viewBoard(code) {
  app.className = 'wide';
  const sid = getSid(code);
  app.innerHTML = `
  <div class="topbar">
    <button class="back-btn" id="b-back">←</button>
    <div class="logo">🏆</div>
    <div><h1>Leaderboard</h1><div class="sub">Room ${esc(code)} · everyone's results</div></div>
    <div class="spacer"></div>
    <span class="chip live"><span class="live-dot"></span> live</span>
  </div>
  <div class="lb-wrap">
    <div class="card lb-card" id="lb-card"><div class="empty flat">Loading…</div></div>
    <div class="lb-note">⏱️ Time = how long they took · ✅ Correct · ❌ Wrong · ⏰ auto submitted</div>
  </div>
  <div class="result-actions" id="b-actions"></div>
  <div class="gap-m"></div>
  `;

  let lastRoom = ''; try { lastRoom = localStorage.getItem('er_last_room') || ''; } catch (e) {}
  const homeBtn = lastRoom ? `<button class="btn btn-ghost" onclick="go('#/r/${esc(lastRoom)}')">🏫 Back to room</button>` : `<button class="btn btn-ghost" onclick="go('#/')">🏠 Home</button>`;
  $('#b-back').onclick = () => {
    if (S.result) renderResult(code, S.result, false);
    else go(lastRoom ? '#/r/' + lastRoom : '#/');
  };

  // action buttons
  const acts = $('#b-actions');
  if (S.result) {
    acts.innerHTML = `
      <button class="btn btn-ghost" id="see-result">📋 View my result</button>
      ${homeBtn}`;
    $('#see-result').onclick = () => renderResult(code, S.result, false);
  } else {
    acts.innerHTML = homeBtn;
  }

  const refresh = async () => {
    if (!document.body.contains($('#lb-card'))) { clearTimers(); return; }
    try {
      const d = await api('/api/rooms/' + code + '/panel');
      let meName = null;
      if (S.result && S.result.name) meName = S.result.name;
      $('#lb-card').innerHTML = lbTable(d.leaderboard, meName, 'No submissions yet — be the first! 🚀');
    } catch (e) {}
  };
  refresh();
  S.poll = setInterval(refresh, 5000);
}

/* =========================================================
   modal
========================================================= */
function showModal(title, html, okText, onOk, cancelText) {
  const mask = document.createElement('div');
  mask.className = 'modal-mask';
  mask.innerHTML = `
    <div class="modal">
      <h3>${title}</h3>
      <div class="modal-p">${html}</div>
      <button class="btn btn-primary">${okText || 'OK'}</button>
      <button class="btn btn-ghost">${cancelText || 'Cancel'}</button>
    </div>`;
  document.body.appendChild(mask);
  const close = () => mask.remove();
  // onOk runs BEFORE close (so the modal's input can still be read);
  // returning false (or a Promise resolving to false) keeps the modal open
  mask.querySelectorAll('.btn')[0].onclick = () => {
    if (!onOk) return close();
    const r = onOk();
    if (r && typeof r.then === 'function') r.then(v => { if (v !== false) close(); }).catch(() => {});
    else if (r !== false) close();
  };
  mask.querySelectorAll('.btn')[1].onclick = close;
  mask.onclick = e => { if (e.target === mask) close(); };
}

/* =========================================================
   confetti
========================================================= */
function fireConfetti() {
  const c = $('#confetti');
  const ctx = c.getContext && c.getContext('2d');
  if (!ctx) return;
  c.style.display = 'block';
  c.width = innerWidth; c.height = innerHeight;
  const colors = ['#7c3aed', '#db2777', '#f59e0b', '#10b981', '#fde047', '#38bdf8'];
  const parts = [];
  for (let i = 0; i < 120; i++) {
    parts.push({
      x: innerWidth / 2 + (Math.random() - .5) * 160,
      y: innerHeight * 0.32,
      vx: (Math.random() - .5) * 13,
      vy: Math.random() * -13 - 4,
      w: Math.random() * 8 + 5, h: Math.random() * 5 + 4,
      rot: Math.random() * Math.PI, vr: (Math.random() - .5) * .3,
      col: colors[i % colors.length], life: 1
    });
  }
  const t0 = performance.now();
  function frame(t) {
    const el = t - t0;
    ctx.clearRect(0, 0, c.width, c.height);
    parts.forEach(p => {
      p.vy += .35; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      p.life = Math.max(0, 1 - el / 2400);
      ctx.save(); ctx.globalAlpha = p.life;
      ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.col;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    });
    if (el < 2500) requestAnimationFrame(frame);
    else { ctx.clearRect(0, 0, c.width, c.height); c.style.display = 'none'; }
  }
  requestAnimationFrame(frame);
}

/* PWA install prompt capture */
let deferredInstall = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; });

/* ---------- boot ---------- */
window.go = go;
window.setRole = setRole;
if ('serviceWorker' in navigator && window.isSecureContext) window.addEventListener('load', () => { swReg(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.go) location.href = e.data.go; });
window.formatMath = formatMath; // exposed for tests
route();
