/* Trang quản trị onthpt.Mr — đếm ngược hạn key + danh sách đăng ký */
(function () {
  if (window.__MR_ADMIN__) return; window.__MR_ADMIN__ = true;

  var LS_KEYS = 'onthpt.admin.keys';
  var LS_REG = 'onthpt.admin.regs';
  var SCOPE = { H: 'HSA', T: 'TSA', A: 'HSA + TSA' };

  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function readKeys() {
    try { var a = JSON.parse(localStorage.getItem(LS_KEYS) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function readRegs() {
    try { var a = JSON.parse(localStorage.getItem(LS_REG) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function saveRegs(a) { try { localStorage.setItem(LS_REG, JSON.stringify(a)); } catch (e) {} }
  function fmt(ms) {
    if (ms <= 0) return 'Đã hết hạn';
    var s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
    if (d > 0) return d + 'n ' + pad(h) + ':' + pad(m) + ':' + pad(sec);
    return pad(h) + ':' + pad(m) + ':' + pad(sec);
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }

  var style = document.createElement('style');
  style.textContent = [
    '.mrA-card{background:linear-gradient(180deg,#0e131d,#121826);border:1px solid #232c40;border-radius:16px;padding:16px 18px;margin:0 0 18px;font-family:"Be Vietnam Pro",system-ui,sans-serif;color:#e8edf7}',
    '.mrA-head{display:flex;align-items:center;gap:10px;margin-bottom:12px;flex-wrap:wrap}',
    '.mrA-head h3{margin:0;font-size:15px}',
    '.mrA-stats{display:flex;gap:8px;flex-wrap:wrap;margin-left:auto}',
    '.mrA-stat{font-size:11.5px;padding:5px 10px;border-radius:999px;border:1px solid #232c40;background:rgba(255,255,255,.03);color:#8b97ad}',
    '.mrA-stat b{color:#e8edf7}',
    '.mrA-stat.ok{border-color:rgba(34,197,94,.4);color:#86efac}',
    '.mrA-stat.warn{border-color:rgba(249,115,22,.45);color:#fdba74}',
    '.mrA-stat.dead{border-color:rgba(239,68,68,.4);color:#fca5a5}',
    '.mrA-tbl{width:100%;border-collapse:collapse;font-size:12.5px}',
    '.mrA-tbl th{text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.5px;color:#8b97ad;font-weight:600;padding:8px 6px;border-bottom:1px solid #232c40}',
    '.mrA-tbl td{padding:9px 6px;border-bottom:1px solid rgba(35,44,64,.55);vertical-align:middle}',
    '.mrA-code{font-family:ui-monospace,Menlo,monospace;font-size:11.5px;color:#cbd5e1}',
    '.mrA-cd{font-variant-numeric:tabular-nums;font-weight:700;font-size:13px}',
    '.mrA-cd.ok{color:#4ade80}.mrA-cd.warn{color:#fb923c}.mrA-cd.dead{color:#f87171}',
    '.mrA-bar{height:5px;border-radius:999px;background:#1b2333;overflow:hidden;margin-top:6px;min-width:80px}',
    '.mrA-bar i{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,#fb923c,#f97316)}',
    '.mrA-empty{color:#8b97ad;font-size:12.5px;padding:10px 2px}',
    '.mrA-btn{background:rgba(249,115,22,.14);border:1px solid rgba(249,115,22,.5);color:#fb923c;border-radius:9px;padding:8px 12px;font:600 12px/1 inherit;cursor:pointer}',
    '.mrA-btn:hover{background:rgba(249,115,22,.24)}',
    '.mrA-btn.ghost{background:rgba(255,255,255,.03);border-color:#232c40;color:#8b97ad}',
    '.mrA-tools{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px}',
    '.mrA-ta{width:100%;min-height:74px;border-radius:11px;border:1px solid #232c40;background:#0a0e16;color:#e8edf7;padding:10px 12px;font:12.5px/1.5 inherit;outline:none;margin-bottom:9px}',
    '.mrA-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}',
    '@media(max-width:600px){.mrA-tbl .mrA-hide{display:none}}'
  ].join('\n');
  document.head.appendChild(style);

  /* ---------- bảng đếm ngược ---------- */
  var card = document.createElement('div');
  card.className = 'mrA-card';
  card.id = 'mrACountdown';
  card.innerHTML = [
    '<div class="mrA-head">',
    '  <h3>⏳ Đếm ngược hạn key</h3>',
    '  <div class="mrA-stats" id="mrAStats"></div>',
    '</div>',
    '<div id="mrARows"></div>'
  ].join('');

  function renderCountdown() {
    var keys = readKeys().slice().sort(function (a, b) { return new Date(a.expiresAt) - new Date(b.expiresAt); });
    var now = Date.now();
    var live = 0, soon = 0, dead = 0;
    keys.forEach(function (k) {
      var left = new Date(k.expiresAt).getTime() - now;
      if (left > 0) { live++; if (left < 7 * 864e5) soon++; } else dead++;
    });
    var st = document.getElementById('mrAStats');
    if (st) st.innerHTML = '<span class="mrA-stat">Tổng <b>' + keys.length + '</b></span>' +
      '<span class="mrA-stat ok">Còn hạn <b>' + live + '</b></span>' +
      '<span class="mrA-stat warn">≤ 7 ngày <b>' + soon + '</b></span>' +
      '<span class="mrA-stat dead">Hết hạn <b>' + dead + '</b></span>';

    var box = document.getElementById('mrARows');
    if (!box) return;
    if (!keys.length) {
      box.innerHTML = '<div class="mrA-empty">Chưa có key nào. Tạo key ở phía trên, bảng sẽ tự hiện đồng hồ đếm ngược tại đây.</div>';
      return;
    }
    var rows = keys.map(function (k) {
      var exp = new Date(k.expiresAt);
      var left = exp.getTime() - now;
      var cls = left <= 0 ? 'dead' : (left < 7 * 864e5 ? 'warn' : 'ok');
      var pct = Math.max(0, Math.min(100, left / (30 * 864e5) * 100));
      return '<tr>' +
        '<td class="mrA-code">' + esc(k.code) + '</td>' +
        '<td class="mrA-hide">' + esc(SCOPE[k.scope] || k.scope || '—') + '</td>' +
        '<td class="mrA-hide">' + exp.toLocaleDateString('vi-VN') + '</td>' +
        '<td><div class="mrA-cd ' + cls + '" data-exp="' + exp.getTime() + '">' + fmt(left) + '</div><div class="mrA-bar"><i style="width:' + pct.toFixed(1) + '%"></i></div></td>' +
        '</tr>';
    }).join('');
    box.innerHTML = '<table class="mrA-tbl"><thead><tr><th>Key</th><th class="mrA-hide">Gói</th><th class="mrA-hide">Hết hạn</th><th>Còn lại (cập nhật mỗi giây)</th></tr></thead><tbody>' + rows + '</tbody></table>';
  }

  function tickCells() {
    var cells = document.querySelectorAll('.mrA-cd[data-exp]');
    for (var i = 0; i < cells.length; i++) {
      var exp = +cells[i].getAttribute('data-exp');
      if (!exp) continue;
      var left = exp - Date.now();
      cells[i].textContent = fmt(left);
      var cls = left <= 0 ? 'dead' : (left < 7 * 864e5 ? 'warn' : 'ok');
      if (cells[i].className !== 'mrA-cd ' + cls) cells[i].className = 'mrA-cd ' + cls;
    }
  }

  /* ---------- danh sách đăng ký ---------- */
  var regCard = document.createElement('div');
  regCard.className = 'mrA-card';
  regCard.id = 'mrARegs';
  regCard.innerHTML = [
    '<div class="mrA-head">',
    '  <h3>📝 Đăng ký học</h3>',
    '  <div class="mrA-stats"><span class="mrA-stat" id="mrARegCount">0 đăng ký</span></div>',
    '</div>',
    '<textarea class="mrA-ta" id="mrAImport" placeholder="Dán nội dung đăng ký học sinh gửi (tin nhắn hoặc mã JSON) rồi bấm Nhập."></textarea>',
    '<div class="mrA-row">',
    '  <button class="mrA-btn" id="mrAImportBtn" type="button">Nhập vào danh sách</button>',
    '  <button class="mrA-btn ghost" id="mrAExportBtn" type="button">Xuất CSV</button>',
    '  <button class="mrA-btn ghost" id="mrAClearBtn" type="button">Xoá hết</button>',
    '</div>',
    '<div id="mrARegList" style="margin-top:14px"></div>'
  ].join('');

  function renderRegs() {
    var regs = readRegs();
    var cnt = document.getElementById('mrARegCount');
    if (cnt) cnt.innerHTML = regs.length + ' đăng ký';
    var box = document.getElementById('mrARegList');
    if (!box) return;
    if (!regs.length) { box.innerHTML = '<div class="mrA-empty">Chưa có đăng ký nào.</div>'; return; }
    box.innerHTML = '<table class="mrA-tbl"><thead><tr><th>Học sinh</th><th>Liên hệ</th><th class="mrA-hide">Môn / kỳ thi</th><th class="mrA-hide">Ghi chú</th><th></th></tr></thead><tbody>' +
      regs.map(function (r, i) {
        return '<tr>' +
          '<td>' + esc(r.name) + '<div class="mrA-code">' + esc(r.grade || '') + (r.target ? ' · mục tiêu ' + esc(r.target) : '') + '</div></td>' +
          '<td><a href="tel:' + esc(r.phone) + '" style="color:#fb923c;text-decoration:none">' + esc(r.phone) + '</a><div class="mrA-code">' + esc((r.at || '').slice(0, 10)) + '</div></td>' +
          '<td class="mrA-hide">' + esc(((r.subjects || []).join(', ')) || '—') + '</td>' +
          '<td class="mrA-hide">' + esc(r.note || '—') + '</td>' +
          '<td style="text-align:right"><button class="mrA-btn ghost" data-del="' + i + '" type="button">Xoá</button></td>' +
          '</tr>';
      }).join('') + '</tbody></table>';

    var dels = box.querySelectorAll('[data-del]');
    for (var i = 0; i < dels.length; i++) {
      dels[i].addEventListener('click', function () {
        var idx = +this.getAttribute('data-del');
        var arr = readRegs(); arr.splice(idx, 1); saveRegs(arr); renderRegs();
      });
    }
  }

  function parseImport(txt) {
    txt = String(txt || '').trim();
    if (!txt) return null;
    try {
      var j = JSON.parse(txt);
      if (Array.isArray(j)) return j;
      if (j && j.name) return [j];
    } catch (e) {}
    var g = function (re) { var m = txt.match(re); return m ? m[1].trim() : ''; };
    var rec = {
      name: g(/H(?:ọ|o) (?:và )?t(?:ê|e)n\s*[:\-]\s*(.+)/i),
      phone: g(/(?:S(?:Đ|D)T|Zalo|(?:điện|dien) tho(?:ạ|a)i)\s*[:\-]\s*([\d+\s.]{8,15})/i),
      grade: g(/L(?:ớ|o)p\s*[:\-]\s*(.+)/i),
      target: g(/m(?:ụ|u)c ti(?:ê|e)u\s*[:\-]\s*(.+)/i),
      subjects: [g(/M(?:ô|o)n\s*[:\-]\s*(.+)/i)].filter(Boolean),
      note: g(/Ghi ch(?:ú|u)\s*[:\-]\s*(.+)/i),
      at: new Date().toISOString()
    };
    if (!rec.name && !rec.phone) return null;
    return [rec];
  }

  function place() {
    var t = document.querySelector('table');
    var cardBox = t ? (t.closest('div.card') || t.parentElement) : null;
    if (cardBox && cardBox.parentElement) {
      var parent = cardBox.parentElement;
      if (card.nextElementSibling !== cardBox) parent.insertBefore(card, cardBox);
      if (regCard.previousElementSibling !== cardBox && cardBox.nextElementSibling !== regCard) {
        parent.insertBefore(regCard, cardBox.nextSibling);
      }
      return;
    }
    var host = document.querySelector('main') || document.body;
    if (host) {
      if (!card.isConnected) host.appendChild(card);
      if (!regCard.isConnected) host.appendChild(regCard);
    }
  }

  function bindOnce() {
    var imp = document.getElementById('mrAImportBtn');
    if (!imp || imp.dataset.bound) return;
    imp.dataset.bound = '1';

    imp.addEventListener('click', function () {
      var txt = document.getElementById('mrAImport').value;
      var rows = parseImport(txt);
      if (!rows) { alert('Chưa đọc được nội dung đăng ký. Bạn dán lại giúp mình nhé.'); return; }
      var arr = readRegs();
      rows.forEach(function (r) { arr.unshift(r); });
      saveRegs(arr);
      document.getElementById('mrAImport').value = '';
      renderRegs();
    });

    document.getElementById('mrAExportBtn').addEventListener('click', function () {
      var regs = readRegs();
      var head = ['Họ tên', 'SĐT/Zalo', 'Lớp', 'Mục tiêu', 'Môn', 'Ghi chú', 'Ngày'];
      var lines = [head.join(',')].concat(regs.map(function (r) {
        return [r.name, r.phone, r.grade, r.target, (r.subjects || []).join(' / '), r.note, (r.at || '').slice(0, 10)]
          .map(function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }).join(',');
      }));
      var blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'dang-ky-onthpt-' + new Date().toISOString().slice(0, 10) + '.csv';
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 3000);
    });

    document.getElementById('mrAClearBtn').addEventListener('click', function () {
      if (!confirm('Xoá toàn bộ danh sách đăng ký trên máy này?')) return;
      saveRegs([]); renderRegs();
    });

    renderRegs();
  }

  var lastKeySig = '';
  function refresh() {
    var sig = JSON.stringify(readKeys().map(function (k) { return k.code + k.expiresAt; }));
    if (sig !== lastKeySig) { lastKeySig = sig; renderCountdown(); }
  }

  function boot() {
    place(); renderCountdown(); bindOnce();
    setInterval(function () { place(); bindOnce(); refresh(); tickCells(); }, 1000);
    window.addEventListener('storage', function (e) {
      if (e.key === LS_KEYS) { lastKeySig = ''; renderCountdown(); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
