/* Trợ lý onthpt.Mr + form đăng ký + đếm ngược hạn key */
(function () {
  if (window.__MR_WIDGET__) return;
  window.__MR_WIDGET__ = true;

  var AI_ENDPOINT = 'https://text.pollinations.ai/openai';
  /* Nếu thầy muốn đăng ký tự gửi thẳng về Telegram: điền token bot + chat_id vào đây */
  var MR_TG = { bot: '', chat: '' };
  var LS_KEYS = 'onthpt.keys.v2';
  var LS_REG = 'onthpt.regs.v1';
  var LS_HIST = 'onthpt.bot.hist.v1';
  var SCOPE = { H: 'HSA', T: 'TSA', A: 'HSA + TSA' };

  var SITE_KNOW = [
    'onthpt.Mr là web luyện đề tốt nghiệp THPT theo cấu trúc mới 2025-2026 cho các môn: Toán, Vật lí, Hóa học, Sinh học, Lịch sử, Địa lí, GD kinh tế & pháp luật, Tiếng Anh, Ngữ văn, và các đề đánh giá năng lực HSA/TSA.',
    'Mỗi đề làm bài có đồng hồ, chấm điểm từng câu, xem lời giải và bài làm mẫu, lưu lịch sử làm bài trên máy.',
    'Đề đánh giá năng lực (HSA/TSA) cần key để mở khoá. Key có dạng ZAKA-<H/T/A>-<yymmdd>-<3 số>-<6 ký tự>, nhập ở mục "Nhập key" (#/khoa). Hạn dùng của key nằm trong chính mã key.',
    'HSA: 150 phút, 3 phần (Tư duy định lượng, Tư duy định tính, Khoa học). TSA: 4 phần (Tư duy Toán học, Đọc hiểu, Khoa học, Tiếng Anh).',
    'Đề tốt nghiệp THPT 2026: Toán 90 phút, Ngữ văn 120 phút, các môn khác 50 phút; gồm phần trắc nghiệm nhiều lựa chọn, đúng-sai và trả lời ngắn tuỳ môn.'
  ].join(' ');

  /* ---------------- utils ---------------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function el(tag, cls, txt) { var d = document.createElement(tag); if (cls) d.className = cls; if (txt != null) d.textContent = txt; return d; }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function readKeys() {
    try { var a = JSON.parse(localStorage.getItem(LS_KEYS) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function readRegs() {
    try { var a = JSON.parse(localStorage.getItem(LS_REG) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function fmt(ms) {
    if (ms <= 0) return 'Đã hết hạn';
    var s = Math.floor(ms / 1000);
    var d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
    if (d > 0) return d + ' ngày ' + pad(h) + ':' + pad(m) + ':' + pad(sec);
    return pad(h) + ':' + pad(m) + ':' + pad(sec);
  }
  function bestKey() {
    var ks = readKeys().filter(function (k) { return k && k.expiresAt; });
    if (!ks.length) return null;
    ks.sort(function (a, b) { return new Date(b.expiresAt) - new Date(a.expiresAt); });
    var now = Date.now();
    var live = ks.filter(function (k) { return new Date(k.expiresAt).getTime() > now; });
    return live[0] || ks[0];
  }
  function mask(code) {
    if (!code || code.length < 10) return code || '';
    return code.slice(0, 9) + '••••-' + code.slice(-3);
  }

  /* ---------------- shadow host ---------------- */
  var host = el('div');
  host.id = 'mr-widget-host';
  host.style.cssText = 'position:fixed;inset:auto auto 0 0;z-index:2147483000;';
  document.documentElement.appendChild(host);
  var sh = host.attachShadow({ mode: 'open' });

  var css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = '/assets/mr-widget.css';
  sh.appendChild(css);

  var root = el('div', 'mr-root');
  sh.appendChild(root);

  root.innerHTML = [
    '<div class="mr-stack">',
    '  <button class="mr-pill mr-keypill" id="mrKeyPill" type="button" hidden><span class="mr-emoji">🔑</span><span class="mr-keytxt" id="mrKeyTxt"></span></button>',
    '  <button class="mr-pill mr-regpill" id="mrRegBtn" type="button"><span class="mr-emoji">📝</span><span>Đăng ký học</span></button>',
    '  <button class="mr-fab" id="mrFab" type="button" aria-label="Mở trợ lý học tập">',
    '    <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">',
    '      <rect x="4" y="7" width="16" height="12" rx="4"></rect><path d="M12 3v4"></path><circle cx="9" cy="13" r="1.2" fill="currentColor" stroke="none"></circle><circle cx="15" cy="13" r="1.2" fill="currentColor" stroke="none"></circle><path d="M9.5 16.4h5"></path>',
    '    </svg>',
    '    <span class="mr-fabdot" id="mrDot">1</span>',
    '  </button>',
    '</div>',

    '<section class="mr-panel" id="mrPanel" hidden aria-label="Trợ lý học tập">',
    '  <header class="mr-head">',
    '    <div class="mr-ava">🎓</div>',
    '    <div class="mr-hinfo"><b>Trợ lý Mr.Chung</b><span><i class="mr-live"></i>Trực 24/7 · hỏi gì cũng trả lời</span></div>',
    '    <button class="mr-ico" id="mrChatClose" type="button" aria-label="Đóng">✕</button>',
    '  </header>',
    '  <div class="mr-msgs" id="mrMsgs"></div>',
    '  <div class="mr-chips" id="mrChips"></div>',
    '  <form class="mr-form" id="mrForm">',
    '    <input id="mrInput" type="text" autocomplete="off" placeholder="Hỏi về đề thi, cách học, key…" maxlength="500" />',
    '    <button type="submit" id="mrSend" aria-label="Gửi">',
    '      <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12 2-12 2z"/></svg>',
    '    </button>',
    '  </form>',
    '</section>',

    '<div class="mr-keycard" id="mrKeyCard" hidden>',
    '  <div class="mr-kc-head"><b>Hạn dùng key</b><button class="mr-ico" id="mrKcClose" type="button">✕</button></div>',
    '  <div class="mr-kc-body" id="mrKcBody"></div>',
    '</div>',

    '<div class="mr-modal" id="mrModal" hidden>',
    '  <div class="mr-modal-box" role="dialog" aria-label="Form đăng ký">',
    '    <div class="mr-modal-head"><b>Đăng ký học</b><button class="mr-ico" id="mrModalClose" type="button">✕</button></div>',
    '    <div class="mr-modal-body" id="mrModalBody"></div>',
    '  </div>',
    '</div>'
  ].join('');

  var panel = $('#mrPanel', root), msgs = $('#mrMsgs', root), input = $('#mrInput', root);
  var keyPill = $('#mrKeyPill', root), keyTxt = $('#mrKeyTxt', root), keyCard = $('#mrKeyCard', root), keyBody = $('#mrKcBody', root);
  var modal = $('#mrModal', root), modalBody = $('#mrModalBody', root);

  /* ---------------- key countdown ---------------- */
  function tick() {
    var k = bestKey();
    if (!k) { keyPill.hidden = true; if (!keyCard.hidden) renderKeyCard(null); return; }
    var left = new Date(k.expiresAt).getTime() - Date.now();
    keyPill.hidden = false;
    keyTxt.textContent = left > 0 ? 'còn ' + fmt(left) : 'đã hết hạn';
    keyPill.classList.toggle('is-warn', left > 0 && left < 7 * 864e5);
    keyPill.classList.toggle('is-dead', left <= 0);
    if (!keyCard.hidden) renderKeyCard(k);
  }

  function renderKeyCard(k) {
    if (!k) { keyBody.innerHTML = '<p class="mr-muted">Chưa có key nào được nhập trên máy này.</p><a class="mr-link" href="#/khoa">Nhập key ngay →</a>'; return; }
    var left = new Date(k.expiresAt).getTime() - Date.now();
    var exp = new Date(k.expiresAt);
    var total = Math.max(new Date(k.expiresAt).getTime() - new Date(k.startedAt || (Date.now() - 30 * 864e5)).getTime(), 1);
    var pct = Math.max(0, Math.min(100, left / total * 100));
    keyBody.innerHTML = [
      '<div class="mr-kc-code">' + mask(k.code) + '</div>',
      '<div class="mr-kc-row"><span>Gói</span><b>' + (SCOPE[k.scope] || k.scope || '—') + '</b></div>',
      '<div class="mr-kc-row"><span>Hết hạn</span><b>' + exp.toLocaleDateString('vi-VN') + ' ' + pad(exp.getHours()) + ':' + pad(exp.getMinutes()) + '</b></div>',
      '<div class="mr-kc-count ' + (left > 0 ? (left < 7 * 864e5 ? 'warn' : 'ok') : 'dead') + '">' + (left > 0 ? 'Còn lại ' + fmt(left) : 'Key đã hết hạn') + '</div>',
      '<div class="mr-bar"><i style="width:' + pct.toFixed(1) + '%"></i></div>',
      '<a class="mr-link" href="#/khoa">Quản lý key →</a>'
    ].join('');
  }

  keyPill.addEventListener('click', function () { keyCard.hidden = !keyCard.hidden; renderKeyCard(bestKey()); });
  $('#mrKcClose', root).addEventListener('click', function () { keyCard.hidden = true; });
  window.addEventListener('storage', function (e) { if (!e.key || e.key === LS_KEYS) tick(); });
  setInterval(tick, 1000); tick();

  /* ---------------- chat ---------------- */
  var history = [];
  try { history = JSON.parse(sessionStorage.getItem(LS_HIST) || '[]'); } catch (e) { history = []; }
  if (!Array.isArray(history)) history = [];

  var CHIPS = ['Web có gì?', 'Cách nhập key?', 'Đề Toán mấy phần?', 'Lộ trình ôn 3 tháng', 'Mẹo phòng thi'];

  function paintChips() {
    var box = $('#mrChips', root);
    box.innerHTML = '';
    CHIPS.forEach(function (c) {
      var b = el('button', 'mr-chip', c);
      b.type = 'button';
      b.addEventListener('click', function () { send(c); });
      box.appendChild(b);
    });
  }

  function push(role, text) {
    history.push({ r: role, t: text });
    if (history.length > 40) history = history.slice(-40);
    try { sessionStorage.setItem(LS_HIST, JSON.stringify(history)); } catch (e) {}
    paintMsg(role, text);
  }

  function paintMsg(role, text) {
    var row = el('div', 'mr-msg ' + (role === 'user' ? 'me' : 'bot'));
    var bub = el('div', 'mr-bub');
    bub.innerHTML = text
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
      .replace(/\n/g, '<br>');
    row.appendChild(bub);
    msgs.appendChild(row);
    msgs.scrollTop = msgs.scrollHeight;
  }

  function typing(on) {
    var t = $('#mrTyping', root);
    if (on && !t) {
      var row = el('div', 'mr-msg bot');
      row.id = 'mrTyping';
      row.innerHTML = '<div class="mr-bub mr-typing"><i></i><i></i><i></i></div>';
      msgs.appendChild(row);
      msgs.scrollTop = msgs.scrollHeight;
    } else if (!on && t) { t.remove(); }
  }

  function openPanel() {
    panel.hidden = false; $('#mrDot', root).hidden = true;
    setTimeout(function () { input.focus(); }, 120);
    if (!msgs.childElementCount) {
      push('bot', 'Chào bạn 👋 Mình là trợ lý học tập của thầy Mr.Chung.\nHỏi mình về **đề thi, cách ôn, cách nhập key** hay **lộ trình học** đều được nhé.');
      paintChips();
    }
  }
  $('#mrFab', root).addEventListener('click', function () {
    if (panel.hidden) { keyCard.hidden = true; openPanel(); } else { panel.hidden = true; }
  });
  $('#mrChatClose', root).addEventListener('click', function () { panel.hidden = true; });

  function ctxLine() {
    var k = bestKey();
    if (!k) return 'Học sinh chưa nhập key.';
    var left = new Date(k.expiresAt).getTime() - Date.now();
    return 'Học sinh đang có key gói ' + (SCOPE[k.scope] || k.scope) + ', ' + (left > 0 ? 'còn ' + fmt(left) : 'đã hết hạn') + '.';
  }

  function localAnswer(q) {
    var t = q.toLowerCase();
    var k = bestKey();
    if (/key|mã|khoá|khoa/.test(t)) {
      if (/hết hạn|hạn|bao lâu|còn/.test(t)) {
        if (!k) return 'Bạn chưa nhập key nên chưa có hạn dùng. Vào mục **Nhập key** (#/khoa) dán mã là xong.';
        var left = new Date(k.expiresAt).getTime() - Date.now();
        return left > 0
          ? 'Key của bạn là gói **' + (SCOPE[k.scope] || k.scope) + '**, còn **' + fmt(left) + '** (hết hạn ' + new Date(k.expiresAt).toLocaleString('vi-VN') + ').'
          : 'Key của bạn **đã hết hạn** ngày ' + new Date(k.expiresAt).toLocaleDateString('vi-VN') + '. Bạn liên hệ thầy để gia hạn nhé.';
      }
      return 'Key dùng để mở khoá đề đánh giá năng lực HSA/TSA. Cách nhập: mở mục **Nhập key** (hoặc bấm #/khoa), dán mã dạng ZAKA-…, hệ thống tự nhận gói và hạn dùng. Key H = HSA, T = TSA, A = cả hai.';
    }
    if (/toán/.test(t) && /phần|cấu trúc|bao nhiêu câu|mấy/.test(t))
      return 'Đề Toán tốt nghiệp THPT theo cấu trúc 2026: **90 phút**, 3 phần — trắc nghiệm nhiều lựa chọn, trắc nghiệm đúng–sai, và trả lời ngắn. Trên web mỗi đề đều ghi rõ số câu và thang điểm từng phần ở đầu đề.';
    if (/hsa/.test(t)) return 'HSA (ĐHQG Hà Nội): **150 phút**, 3 phần — Tư duy định lượng (Toán), Tư duy định tính (Văn – Xã hội), Khoa học (Lí – Hoá – Sinh – Sử – Địa). Điểm mỗi câu bằng nhau, làm nhanh phần chắc trước.';
    if (/tsa/.test(t)) return 'TSA (Bách khoa Hà Nội): 4 phần — Tư duy Toán học, Tư duy đọc hiểu, Tư duy khoa học, Tư duy tiếng Anh. Mỗi phần 60 phút, làm trên máy, không trừ điểm câu sai nên đừng bỏ trống.';
    if (/lộ trình|ôn|học sao|3 tháng|kế hoạch/.test(t))
      return 'Lộ trình 3 tháng gọn:\n**Tháng 1** – học lại lý thuyết theo chuyên đề, mỗi ngày 1 đề ngắn để quen dạng.\n**Tháng 2** – mỗi tuần 3–4 đề đủ giờ, chấm điểm rồi ghi lại các câu sai theo chuyên đề.\n**Tháng 3** – tuần 1–2 thi thử đúng giờ, tuần 3 chỉ ôn lại sổ tay lỗi, tuần 4 giữ sức, ngủ đủ.';
    if (/mẹo|phòng thi|kinh nghiệm|áp lực/.test(t))
      return 'Mẹo phòng thi: đọc hết đề 1 lượt trong 2 phút, làm câu dễ trước, câu nào quá 90 giây thì đánh dấu bỏ qua; phần đúng–sai chọn được ý nào chắc thì tích ý đó; cuối giờ luôn dành 3 phút tô lại đáp án và kiểm tra thông tin cá nhân.';
    if (/đăng ký|học thêm|lớp/.test(t)) return 'Bạn bấm nút **📝 Đăng ký học** ở góc dưới bên trái, điền tên – số Zalo – môn cần học, thầy sẽ liên hệ lại.';
    if (/giá|học phí|bao nhiêu tiền|key bao nhiêu/.test(t)) return 'Học phí và giá key tuỳ gói, bạn để lại thông tin ở form **Đăng ký học**, thầy sẽ báo giá và tư vấn gói phù hợp.';
    if (/chấm điểm|cách tính điểm|thang điểm|bao nhiêu điểm/.test(t)) return 'Mỗi đề ghi rõ thang điểm ở đầu bài: phần trắc nghiệm nhiều lựa chọn thường 0,25 điểm/câu, phần đúng–sai tính theo số ý đúng, phần trả lời ngắn chấm theo đáp án. Làm xong bấm nộp, hệ thống chấm từng câu và hiện lời giải ngay.';
    if (/kết quả|lịch sử|đã làm|bài đã làm/.test(t)) return 'Mọi lần làm bài được lưu ở mục **Kết quả** trên thanh menu, kèm điểm, thời gian và danh sách câu sai để bạn ôn lại.';
    if (/mất gốc|yếu|kém|không biết gì/.test(t)) return 'Mất gốc thì đi theo thứ tự: chọn 1 chuyên đề dễ ăn điểm (VD hàm số, đọc hiểu), học lại lý thuyết 30 phút rồi làm 10 câu cơ bản, sai đâu ghi vào sổ tay lỗi. Mỗi ngày 2 chuyên đề nhỏ, 10 ngày là thấy khác hẳn.';
    if (/bao lâu|mấy tháng|kịp không|2 tháng|1 tháng/.test(t)) return 'Còn 1 tháng: chỉ ôn chuyên đề chiếm nhiều điểm và luyện đề đúng giờ, bỏ phần quá khó. Còn 2–3 tháng: vừa học lý thuyết vừa làm đề xen kẽ. Điều quan trọng là mỗi tuần đều có đề chấm điểm để biết mình tiến bộ đến đâu.';
    if (/xem lời giải|giải thích|lời giải/.test(t)) return 'Sau khi nộp bài, mỗi câu đều có nút xem **giải thích** và một số câu có **bài làm mẫu** để bạn so cách trình bày.';
    if (/nhập key|kích hoạt|mở khoá|mở khóa/.test(t)) return 'Vào mục **Nhập key** trên menu, dán mã key thầy gửi (dạng ZAKA-…), bấm xác nhận. Key đúng gói là mở được kho đề HSA/TSA tương ứng cho tới ngày hết hạn ghi trong mã.';
    return 'Mình chưa rõ ý bạn lắm. Bạn thử hỏi cụ thể hơn nhé, ví dụ: "đề Toán mấy phần", "key hết hạn khi nào", "lộ trình ôn 3 tháng" hoặc "cách chấm điểm trên web".';
  }

  var SYSTEM_PROMPT = [
    'Bạn là trợ lý học tập tên "Trợ lý Mr.Chung" của website luyện thi onthpt.Mr (tiếng Việt).',
    'Nhiệm vụ: tư vấn ôn thi tốt nghiệp THPT 2026 và luyện thi đánh giá năng lực HSA/TSA, giải đáp cách dùng website, động viên học sinh.',
    'Phong cách: thân thiện, xưng "mình" gọi "bạn", câu ngắn gọn, chia ý rõ ràng, tổng cộng dưới 160 từ, chỉ dùng tiếng Việt.',
    'Kiến thức về web: ' + SITE_KNOW,
    'Không bịa điểm chuẩn hay thông tin cá nhân. Nếu câu hỏi ngoài phạm vi học tập, trả lời ngắn rồi hướng về việc ôn thi.'
  ].join(' ');

  function askAI(q) {
    var msgs = [{ role: 'system', content: SYSTEM_PROMPT + ' Ngữ cảnh: ' + ctxLine() }];
    history.slice(-8).forEach(function (m) {
      if (!m || !m.t) return;
      msgs.push({ role: m.r === 'user' ? 'user' : 'assistant', content: m.t });
    });
    if (!msgs.length || msgs[msgs.length - 1].content !== q) msgs.push({ role: 'user', content: q });

    var ctrl = new AbortController();
    var to = setTimeout(function () { ctrl.abort(); }, 22000);
    return fetch(AI_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'openai', messages: msgs, temperature: 0.6 }),
      signal: ctrl.signal
    }).then(function (r) {
      if (!r.ok) throw new Error('bad');
      return r.json();
    }).then(function (j) {
      var txt = j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
      if (!txt) throw new Error('empty');
      return txt.trim();
    }).finally(function () { clearTimeout(to); });
  }

  var busy = false;
  function send(text) {
    var q = String(text || input.value || '').trim();
    if (!q || busy) return;
    input.value = '';
    push('user', q);
    busy = true; typing(true);
    askAI(q).then(function (a) {
      typing(false); busy = false; push('bot', a);
    }).catch(function () {
      typing(false); busy = false; push('bot', localAnswer(q));
    });
  }

  $('#mrForm', root).addEventListener('submit', function (e) { e.preventDefault(); send(); });
  panel.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a');
    if (a) { panel.hidden = true; }
  });

  if (history.length) {
    history.forEach(function (m) { if (m && m.t) paintMsg(m.r === 'user' ? 'user' : 'bot', m.t); });
  }

  /* ---------------- registration ---------------- */
  var SUBJECTS = ['Toán', 'Vật lí', 'Hóa học', 'Sinh học', 'Lịch sử', 'Địa lí', 'GD KT&PL', 'Tiếng Anh', 'Ngữ văn', 'HSA', 'TSA'];
  var picked = {};

  function openModal() {
    modal.hidden = false;
    modalBody.innerHTML = [
      '<p class="mr-sub">Điền thông tin để thầy tư vấn lộ trình và gói key phù hợp. Thông tin chỉ dùng để liên hệ lại.</p>',
      '<label class="mr-lb">Họ và tên <span>*</span></label><input class="mr-in" id="rgName" type="text" placeholder="Nguyễn Văn A" maxlength="60" />',
      '<label class="mr-lb">Số điện thoại / Zalo <span>*</span></label><input class="mr-in" id="rgPhone" type="tel" inputmode="numeric" placeholder="09xxxxxxxx" maxlength="15" />',
      '<div class="mr-row2">',
      '  <div><label class="mr-lb">Đang học lớp</label><select class="mr-in" id="rgGrade"><option>12</option><option>11</option><option>10</option><option>Thi lại / tự do</option></select></div>',
      '  <div><label class="mr-lb">Điểm mục tiêu</label><input class="mr-in" id="rgTarget" type="text" placeholder="VD: 8.5" maxlength="10" /></div>',
      '</div>',
      '<label class="mr-lb">Môn / kỳ thi cần học</label>',
      '<div class="mr-tags" id="rgTags"></div>',
      '<label class="mr-lb">Ghi chú cho thầy</label><textarea class="mr-in mr-ta" id="rgNote" rows="3" placeholder="Ví dụ: mất gốc phần hình không gian, cần học cấp tốc 2 tháng…" maxlength="400"></textarea>',
      '<div class="mr-err" id="rgErr" hidden></div>',
      '<button class="mr-submit" id="rgSubmit" type="button">Gửi đăng ký</button>',
      '<p class="mr-mini">Bấm gửi là bạn đồng ý để thầy liên hệ qua số điện thoại ở trên.</p>'
    ].join('');

    var tags = $('#rgTags', modalBody);
    SUBJECTS.forEach(function (s) {
      var b = el('button', 'mr-tag' + (picked[s] ? ' on' : ''), s);
      b.type = 'button';
      b.addEventListener('click', function () {
        picked[s] = !picked[s];
        b.classList.toggle('on', picked[s]);
      });
      tags.appendChild(b);
    });
    $('#rgSubmit', modalBody).addEventListener('click', submitReg);
  }

  function err(m) {
    var e = $('#rgErr', modalBody);
    e.hidden = !m; e.textContent = m || '';
  }

  function submitReg() {
    var name = ($('#rgName', modalBody).value || '').trim();
    var phone = ($('#rgPhone', modalBody).value || '').replace(/[^\d+]/g, '');
    var grade = $('#rgGrade', modalBody).value;
    var target = ($('#rgTarget', modalBody).value || '').trim();
    var note = ($('#rgNote', modalBody).value || '').trim();
    var subs = Object.keys(picked).filter(function (k) { return picked[k]; });

    if (name.length < 2) return err('Bạn nhập họ tên giúp mình nhé.');
    if (!/^(\+?84|0)\d{8,10}$/.test(phone)) return err('Số điện thoại chưa đúng, bạn nhập lại giúp mình (VD: 0912345678).');
    if (!subs.length) return err('Chọn ít nhất 1 môn hoặc kỳ thi bạn cần học.');

    err('');
    var code = 'MR-' + Math.random().toString(36).slice(2, 7).toUpperCase();
    var rec = { code: code, name: name, phone: phone, grade: grade, target: target, subjects: subs, note: note, at: new Date().toISOString() };

    var list = readRegs(); list.unshift(rec);
    try { localStorage.setItem(LS_REG, JSON.stringify(list.slice(0, 200))); } catch (e) {}

    fetch(location.origin + '/api/collections/registrations/records', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(rec)
    }).catch(function () {});

    if (MR_TG.bot && MR_TG.chat) {
      var tgText = ['🎓 ĐĂNG KÝ MỚI', 'Họ tên: ' + name, 'SĐT/Zalo: ' + phone, 'Lớp: ' + grade,
        'Mục tiêu: ' + (target || '—'), 'Môn: ' + subs.join(', '), 'Ghi chú: ' + (note || '—'), 'Mã: ' + code].join('\n');
      fetch('https://api.telegram.org/bot' + MR_TG.bot + '/sendMessage', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: MR_TG.chat, text: tgText })
      }).catch(function () {});
    }

    modalBody.innerHTML = [
      '<div class="mr-done">',
      '  <div class="mr-done-ico">✅</div>',
      '  <h4>Đã gửi đăng ký!</h4>',
      '  <p>Thầy sẽ liên hệ với <b>' + name.replace(/</g, '&lt;') + '</b> qua số <b>' + phone + '</b> trong thời gian sớm nhất.</p>',
      '  <div class="mr-code">Mã đăng ký: <b>' + code + '</b></div>',
      '  <button class="mr-btn-line" id="rgCopy" type="button">📋 Sao chép nội dung gửi thầy</button>',
      '  <button class="mr-submit" id="rgClose2" type="button">Xong</button>',
      '</div>'
    ].join('');
    var summary = ['ĐĂNG KÝ HỌC - onthpt.Mr', 'Họ tên: ' + name, 'SĐT/Zalo: ' + phone, 'Lớp: ' + grade,
      'Mục tiêu: ' + (target || '—'), 'Môn: ' + subs.join(', '), 'Ghi chú: ' + (note || '—'), 'Mã: ' + code].join('\n');
    $('#rgCopy', modalBody).addEventListener('click', function () {
      var btn = this;
      var done = function () { btn.textContent = '✅ Đã sao chép, dán vào Zalo gửi thầy nhé'; };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(summary).then(done).catch(function () {});
      } else {
        var ta = el('textarea'); ta.value = summary; modalBody.appendChild(ta); ta.select();
        try { document.execCommand('copy'); done(); } catch (e) {}
        ta.remove();
      }
    });
    $('#rgClose2', modalBody).addEventListener('click', function () { modal.hidden = true; });
  }

  $('#mrRegBtn', root).addEventListener('click', function () { openModal(); });
  $('#mrModalClose', root).addEventListener('click', function () { modal.hidden = true; });
  modal.addEventListener('click', function (e) { if (e.target === modal) modal.hidden = true; });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { modal.hidden = true; keyCard.hidden = true; } });
})();
