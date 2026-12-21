/* ===== 额外模块（第二批）：钱包 / 记账 / 宝贝 / 概率 =====
   - 全部使用独立存储键，不碰原有字卡、表情、聊天数据
*/
(function () {
  'use strict';

  /* ---------- 工具 ---------- */
  function lsGet(k, d) {
    try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; }
  }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function toast(m, t) { try { if (typeof showNotification === 'function') return showNotification(m, t || 'success'); } catch (e) {} }
  function pn() { try { return (typeof settings !== 'undefined' && settings.partnerName) ? settings.partnerName : '他'; } catch (e) { return '他'; } }
  function money(n) { return '¥' + (Math.round(n * 100) / 100).toFixed(2); }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  /* ---------- 数据 ---------- */
  var WALLET = 'e11.wallet';
  var LEDGER = 'e11.ledger';
  var TREASURE = 'e11.treasures';
  var PROBS = 'e11.probs';

  var wallet = lsGet(WALLET, { mine: 4587.72, his: 9627.00, log: [] });
  var ledger = lsGet(LEDGER, []);
  var treasures = lsGet(TREASURE, []);
  var probs = lsGet(PROBS, {
    proactive: 30,      /* 他主动找你的概率 % */
    pokeChance: 3,      /* 主动拍一拍 % */
    replyDelay: 1.2,    /* 回复延迟倍数 */
    stickerChance: 20   /* 带表情的概率 % */
  });

  function saveWallet() { lsSet(WALLET, wallet); }
  function saveLedger() { lsSet(LEDGER, ledger); }
  function saveTreasure() { lsSet(TREASURE, treasures); }
  function saveProbs() { lsSet(PROBS, probs); }
  window._e11Probs = probs;

  /* ---------- 通用面板 ---------- */
  var maskEl = null;

  function closePanel() {
    if (maskEl && maskEl.parentNode) maskEl.parentNode.removeChild(maskEl);
    maskEl = null;
  }

  function openPanel(title, renderBody) {
    closePanel();
    maskEl = document.createElement('div');
    maskEl.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.42);z-index:9990;display:flex;align-items:flex-end;justify-content:center;';
    maskEl.addEventListener('click', function (e) { if (e.target === maskEl) closePanel(); });

    var sheet = document.createElement('div');
    sheet.style.cssText = 'width:100%;max-width:520px;height:88vh;background:var(--primary-bg,#fff);border-radius:20px 20px 0 0;' +
      'display:flex;flex-direction:column;overflow:hidden;font-family:var(--font-family,inherit);';

    var head = document.createElement('div');
    head.style.cssText = 'display:flex;align-items:center;gap:10px;padding:14px 16px 12px;border-bottom:1px solid var(--border-color);flex-shrink:0;';
    var h = document.createElement('div');
    h.style.cssText = 'flex:1;font-size:16px;font-weight:800;color:var(--text-primary);';
    h.textContent = title;
    var x = document.createElement('button');
    x.textContent = '✕';
    x.style.cssText = 'width:30px;height:30px;border:none;border-radius:50%;background:var(--secondary-bg);color:var(--text-secondary);font-size:14px;cursor:pointer;font-family:inherit;';
    x.onclick = closePanel;
    head.appendChild(h);
    head.appendChild(x);

    var body = document.createElement('div');
    body.style.cssText = 'flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:14px 16px 30px;';
    sheet.appendChild(head);
    sheet.appendChild(body);
    maskEl.appendChild(sheet);
    document.body.appendChild(maskEl);

    renderBody(body);
  }

  function cardEl() {
    var d = document.createElement('div');
    d.style.cssText = 'background:var(--card-bg,#fff);border:1px solid var(--border-color);border-radius:14px;padding:14px;margin-bottom:12px;';
    return d;
  }

  function btnEl(text, primary) {
    var b = document.createElement('button');
    b.textContent = text;
    b.style.cssText = 'padding:10px 16px;border:none;border-radius:11px;font-size:13px;cursor:pointer;font-family:inherit;' +
      (primary ? 'background:var(--accent-color);color:#fff;font-weight:700;' : 'background:var(--secondary-bg);color:var(--text-secondary);');
    return b;
  }

  /* ---------- 钱包 ---------- */
  function renderWallet(body) {
    body.innerHTML = '';

    var top = document.createElement('div');
    top.style.cssText = 'display:flex;gap:10px;margin-bottom:14px;';
    [['我的余额', wallet.mine, 'var(--accent-color)'], [pn() + '的余额', wallet.his, '#C9A227']].forEach(function (it) {
      var c = document.createElement('div');
      c.style.cssText = 'flex:1;border-radius:16px;padding:14px;background:linear-gradient(140deg,rgba(201,162,126,0.18),rgba(201,162,126,0.05));border:1px solid rgba(201,162,126,0.25);';
      c.innerHTML = '<div style="font-size:11px;color:var(--text-secondary);margin-bottom:6px;">' + it[0] + '</div>' +
        '<div style="font-size:20px;font-weight:800;color:' + it[2] + ';letter-spacing:-0.5px;">' + money(it[1]) + '</div>';
      top.appendChild(c);
    });
    body.appendChild(top);

    var acts = document.createElement('div');
    acts.style.cssText = 'display:flex;gap:8px;margin-bottom:16px;';
    var bRed = btnEl('🧧 发红包', true);
    bRed.onclick = function () {
      var amt = window.prompt('发多少给他？（元）', '52.00');
      if (amt === null) return;
      var n = parseFloat(amt);
      if (!n || n <= 0) return toast('金额不对哦', 'error');
      if (n > wallet.mine) return toast('余额不够啦', 'error');
      var note = window.prompt('红包留言（可以不填）', '给你买点好吃的') || '';
      wallet.mine -= n;
      wallet.his += n;
      wallet.log.unshift({ at: Date.now(), type: 'redpacket', amount: n, note: note });
      saveWallet();
      renderWallet(body);
      toast('🧧 红包发出去了');
      setTimeout(function () {
        try {
          if (typeof addMessage === 'function') {
            addMessage({
              id: Date.now(), sender: pn(),
              text: '收到红包啦' + (note ? '：' + note : '') + '，谢谢宝宝 🧧',
              timestamp: new Date(), status: 'received', favorited: false, note: null, type: 'normal'
            });
          }
        } catch (e) {}
      }, 1500);
    };
    var bAdd = btnEl('＋ 充值');
    bAdd.onclick = function () {
      var amt = window.prompt('给自己充多少？', '100');
      if (amt === null) return;
      var n = parseFloat(amt);
      if (!n || n <= 0) return toast('金额不对哦', 'error');
      wallet.mine += n;
      wallet.log.unshift({ at: Date.now(), type: 'topup', amount: n, note: '充值' });
      saveWallet(); renderWallet(body); toast('已充值');
    };
    acts.appendChild(bRed);
    acts.appendChild(bAdd);
    body.appendChild(acts);

    var tb = document.createElement('div');
    tb.style.cssText = 'font-size:12px;font-weight:700;color:var(--text-secondary);margin:0 2px 8px;';
    tb.textContent = '收支明细';
    body.appendChild(tb);

    if (!wallet.log.length) {
      var e = document.createElement('div');
      e.style.cssText = 'text-align:center;padding:28px 0;color:var(--text-secondary);font-size:12.5px;opacity:0.7;';
      e.textContent = '还没有记录，发个红包试试';
      body.appendChild(e);
      return;
    }

    wallet.log.slice(0, 60).forEach(function (it) {
      var c = cardEl();
      c.style.cssText += 'display:flex;align-items:center;gap:10px;padding:12px 14px;';
      var ico = it.type === 'redpacket' ? '🧧' : '💰';
      var sign = it.type === 'topup' ? '+' : '-';
      var who = it.type === 'redpacket' ? '发给' + pn() : '充值';
      c.innerHTML = '<div style="font-size:18px;">' + ico + '</div>' +
        '<div style="flex:1;min-width:0;">' +
          '<div style="font-size:13px;color:var(--text-primary);">' + who + (it.note ? ' · ' + it.note : '') + '</div>' +
          '<div style="font-size:10.5px;color:var(--text-secondary);margin-top:2px;">' + new Date(it.at).toLocaleString('zh-CN', { hour12: false }) + '</div>' +
        '</div>' +
        '<div style="font-size:14px;font-weight:700;color:' + (it.type === 'topup' ? '#2E7D32' : '#E5484D') + ';">' + sign + money(it.amount) + '</div>';
      body.appendChild(c);
    });
  }

  /* ---------- 记账 ---------- */
  function renderLedger(body) {
    body.innerHTML = '';
    var nowMonth = today().slice(0, 7);
    var inSum = 0, outSum = 0;
    ledger.forEach(function (it) {
      if (String(it.date).slice(0, 7) !== nowMonth) return;
      if (it.type === 'income') inSum += it.amount; else outSum += it.amount;
    });

    var top = document.createElement('div');
    top.style.cssText = 'display:flex;gap:10px;margin-bottom:14px;';
    top.innerHTML =
      '<div style="flex:1;border-radius:14px;padding:12px 14px;background:rgba(46,125,50,0.08);border:1px solid rgba(46,125,50,0.2);">' +
        '<div style="font-size:11px;color:var(--text-secondary);">本月收入</div>' +
        '<div style="font-size:17px;font-weight:800;color:#2E7D32;margin-top:3px;">' + money(inSum) + '</div></div>' +
      '<div style="flex:1;border-radius:14px;padding:12px 14px;background:rgba(229,72,77,0.08);border:1px solid rgba(229,72,77,0.2);">' +
        '<div style="font-size:11px;color:var(--text-secondary);">本月支出</div>' +
        '<div style="font-size:17px;font-weight:800;color:#E5484D;margin-top:3px;">' + money(outSum) + '</div></div>';
    body.appendChild(top);

    var add = btnEl('＋ 记一笔', true);
    add.style.cssText += 'width:100%;margin-bottom:16px;';
    add.onclick = function () {
      var type = window.confirm('点「确定」记支出，点「取消」记收入') ? 'expense' : 'income';
      var amt = window.prompt('多少钱？', '');
      if (amt === null) return;
      var n = parseFloat(amt);
      if (!n || n <= 0) return toast('金额不对哦', 'error');
      var note = window.prompt('备注（比如 买菜 / 工资）', '') || '未备注';
      ledger.unshift({ id: Date.now(), date: today(), type: type, amount: n, note: note });
      saveLedger(); renderLedger(body); toast('记好了');
    };
    body.appendChild(add);

    if (!ledger.length) {
      var e = document.createElement('div');
      e.style.cssText = 'text-align:center;padding:28px 0;color:var(--text-secondary);font-size:12.5px;opacity:0.7;';
      e.textContent = '还没有账目';
      body.appendChild(e);
      return;
    }

    ledger.slice(0, 80).forEach(function (it) {
      var c = cardEl();
      c.style.cssText += 'display:flex;align-items:center;gap:10px;padding:12px 14px;';
      c.innerHTML = '<div style="flex:1;min-width:0;">' +
          '<div style="font-size:13px;color:var(--text-primary);">' + it.note + '</div>' +
          '<div style="font-size:10.5px;color:var(--text-secondary);margin-top:2px;">' + it.date + '</div>' +
        '</div>' +
        '<div style="font-size:14px;font-weight:700;color:' + (it.type === 'income' ? '#2E7D32' : '#E5484D') + ';">' +
          (it.type === 'income' ? '+' : '-') + money(it.amount) + '</div>';
      c.onclick = function () {
        if (!window.confirm('删掉这条记账？')) return;
        ledger = ledger.filter(x => x.id !== it.id);
        saveLedger(); renderLedger(body);
      };
      body.appendChild(c);
    });
    var tip = document.createElement('div');
    tip.style.cssText = 'text-align:center;font-size:11px;color:var(--text-secondary);opacity:0.6;margin-top:8px;';
    tip.textContent = '点某一条可以删除';
    body.appendChild(tip);
  }

  /* ---------- 宝贝 ---------- */
  function renderTreasure(body) {
    body.innerHTML = '';
    var add = btnEl('＋ 收藏一句', true);
    add.style.cssText += 'width:100%;margin-bottom:14px;';
    add.onclick = function () {
      var t = window.prompt('想把哪句话收进来？', '');
      if (!t || !t.trim()) return;
      treasures.unshift({ id: Date.now(), type: 'text', text: t.trim(), at: Date.now() });
      saveTreasure(); renderTreasure(body); toast('收进宝贝里了');
    };
    body.appendChild(add);

    if (!treasures.length) {
      var e = document.createElement('div');
      e.style.cssText = 'text-align:center;padding:36px 10px;color:var(--text-secondary);font-size:12.5px;line-height:1.8;opacity:0.75;';
      e.innerHTML = '💎<br>还没有东西被收进来<br><span style="font-size:11px;">把他说过的、你舍不得忘的话，收在这里</span>';
      body.appendChild(e);
      return;
    }

    treasures.forEach(function (it) {
      var c = cardEl();
      c.style.cssText += 'position:relative;';
      c.innerHTML = '<div style="font-size:13px;color:var(--text-primary);line-height:1.7;">' + String(it.text).replace(/</g, '&lt;') + '</div>' +
        '<div style="font-size:10.5px;color:var(--text-secondary);margin-top:8px;">' + new Date(it.at).toLocaleDateString('zh-CN') + '</div>' +
        '<div style="position:absolute;top:8px;right:10px;font-size:14px;opacity:0.25;">💎</div>';
      c.onclick = function () {
        if (!window.confirm('从宝贝里移出？')) return;
        treasures = treasures.filter(x => x.id !== it.id);
        saveTreasure(); renderTreasure(body);
      };
      body.appendChild(c);
    });
  }

  /* ---------- 概率 ---------- */
  var PROB_GROUPS = [
    { g: '聊天', items: [
      { k: 'replySpeed', n: '回复速度', d: '发完消息，他大概隔多久回你', def: 8, unit: '分', step: 1, min: 1, max: 60 },
      { k: 'readNoReply', n: '消息已读未回', d: '看到了，却先不回你', def: 12 },
      { k: 'proactive', n: '主动找你', d: '你安静一会儿，他会先开口', def: 50 },
      { k: 'voiceChance', n: '发语音', d: '偶尔想让你的耳朵听见他', def: 62 },
      { k: 'letterChance', n: '主动写信', d: '用写的方式，说说不出口的', def: 50 },
      { k: 'doubleMsg', n: '连发两条', d: '一句话不够，还要补一句', def: 30 },
      { k: 'delayReply', n: '隔一会儿再回', d: '故意晾你一下，看你急不急', def: 30 },
      { k: 'callIn', n: '主动来电', d: '忽然想听听你的声音', def: 25 },
      { k: 'hangUp', n: '主动挂断', d: '说完了，就先挂了', def: 10 },
      { k: 'stickerChance', n: '回你一张表情', d: '从表情库里随手抽一张发你', def: 20 },
      { k: 'pokeChance', n: '顺手拍一拍', d: '每次回你时顺手拍一下', def: 3, max: 30 }
    ]},
    { g: '提醒', items: [
      { k: 'wakeOK', n: '接受起床提醒', d: '你叫他，他会不会爬起来', def: 70 },
      { k: 'lunchOK', n: '接受午饭提醒', d: '到点被你念一句就去吃', def: 65 },
      { k: 'dinnerOK', n: '接受晚饭提醒', d: '晚上也会乖乖吃饭', def: 78 },
      { k: 'statusReport', n: '主动汇报状态', d: '在吃饭、在忙、在路上，他会说', def: 40 }
    ]},
    { g: '小动作', items: [
      { k: 'actCute', n: '跟你撒娇', d: '偶尔会软下来，不像平时', def: 44 },
      { k: 'happyReply', n: '高兴到秒回', d: '你说了他爱听的', def: 53 },
      { k: 'typingShow', n: '显示正在输入', d: '打字给你看，让你等一等', def: 54 },
      { k: 'noReply', n: '他还不回消息', d: '故意拖着，让你多想', def: 43 },
      { k: 'cleanReply', n: '回得干干净净', d: '不回废话，一句就完', def: 53 },
      { k: 'keepMood', n: '偷偷收下你的心情', d: '你发的每一条，他都存着', def: 60 },
      { k: 'payForYou', n: '替你付钱', d: '商城里的东西，他偷偷买单', def: 60 },
      { k: 'giftReply', n: '收到礼物回应你', d: '收到你送的，会说一句', def: 70 },
      { k: 'giftDone', n: '礼物送达成功', d: '寄出去的东西，会不会到他手上', def: 30 },
      { k: 'urgeYou', n: '反过来催你', d: '你不回，他开始念', def: 20 },
      { k: 'callAccept', n: '他接你的电话', d: '你打过去，他会不会接', def: 79 },
      { k: 'youCall', n: '你主动打给他', d: '你有多想听见他', def: 16 },
      { k: 'sendCard', n: '他主动发字卡', d: '不说话，直接甩一张卡给你', def: 26 }
    ]}
  ];

  // 一次性对齐成录屏里的默认概率
  (function migrateProbs() {
    if (probs.__v === 2) return;
    PROB_GROUPS.forEach(function (g) {
      g.items.forEach(function (it) {
        probs[it.k] = it.def;
      });
    });
    if (!probs.replyDelay) probs.replyDelay = 1;
    probs.replySpeed = 8;
    probs.__v = 2;
    saveProbs();
  })();

  function probVal(it) {
    var v = probs[it.k];
    if (typeof v !== 'number') {
      if (it.k === 'replySpeed') return 8;
      return it.def;
    }
    return v;
  }

  function renderProbs(body) {
    body.innerHTML = '';
    var intro = document.createElement('div');
    intro.className = 'e11p-sub';
    intro.style.cssText = 'font-size:11.5px;color:#a89a86;line-height:1.7;margin-bottom:6px;padding:0 2px;';
    intro.textContent = '点 ＋ / － 改他的概率，改完立刻生效。';
    body.appendChild(intro);

    PROB_GROUPS.forEach(function (grp) {
      var h = document.createElement('div');
      h.className = 'e11p-prob-grp';
      h.textContent = grp.g;
      body.appendChild(h);

      grp.items.forEach(function (it) {
        var row = document.createElement('div');
        row.className = 'e11p-prob';
        var v = probVal(it);
        var unit = it.unit || '%';
        row.innerHTML = '<div class="nm"><b>' + it.n + '</b><i>' + it.d + '</i></div>' +
          '<button class="adj minus">－</button>' +
          '<span class="pct' + (it.unit ? ' speed' : '') + '">' + v + unit + '</span>' +
          '<button class="adj plus">＋</button>';
        var pctEl = row.querySelector('.pct');
        function apply(delta) {
          var cur = probVal(it);
          var nv;
          if (it.k === 'replySpeed') {
            nv = Math.max(1, Math.min(60, cur + delta));
            probs.replyDelay = Math.max(0.3, Math.min(3, nv / 8));
          } else {
            var mx = it.max || 100;
            nv = Math.max(0, Math.min(mx, cur + delta));
            probs[it.k] = nv;
          }
          if (it.k !== 'replySpeed') probs[it.k] = nv;
          if (it.k === 'replySpeed') probs.replySpeed = nv;
          saveProbs();
          pctEl.textContent = nv + unit;
        }
        row.querySelector('.plus').onclick = function () { apply(it.unit ? 1 : 5); };
        row.querySelector('.minus').onclick = function () { apply(it.unit ? -1 : -5); };
        body.appendChild(row);
      });
    });

    var tip = document.createElement('div');
    tip.className = 'e11p-hint';
    tip.textContent = '改完点右上角关掉就行，他会照这个来';
    body.appendChild(tip);
  }

  /* ---------- 入口：设置面板里加一行 ---------- */
  function ensureEntry() {
    var modal = document.getElementById('custom-replies-modal');
    if (!modal) return;
    var sidebar = modal.querySelector('.modal-sidebar');
    if (!sidebar || sidebar.__e11Modules) return;
    sidebar.__e11Modules = 1;

    var items = [
      { key: 'wallet', icon: '👛', label: '钱包', fn: function () { openPanel('钱包', renderWallet); } },
      { key: 'ledger', icon: '📒', label: '记账', fn: function () { openPanel('记账', renderLedger); } },
      { key: 'treasure', icon: '💎', label: '宝贝', fn: function () { openPanel('宝贝', renderTreasure); } },
      { key: 'probs', icon: '🎲', label: '概率', fn: function () { openPanel('他的行为概率', renderProbs); } }
    ];

    items.forEach(function (it) {
      var b = document.createElement('button');
      b.className = 'sidebar-btn';
      b.setAttribute('data-major', 'e11-' + it.key);
      b.innerHTML = '<span style="font-size:15px;">' + it.icon + '</span><span>' + it.label + '</span>';
      b.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        it.fn();
      }, true);
      sidebar.appendChild(b);
    });
  }

  setTimeout(ensureEntry, 1200);
  setInterval(ensureEntry, 2000);


  /* ---------- 他主动找你 ---------- */
  var _repCache = null;
  function getReplies(cb) {
    if (_repCache !== null) return cb(_repCache);
    try {
      if (window.localforage && typeof getStorageKey === 'function') {
        window.localforage.getItem(getStorageKey('customReplies')).then(function (v) {
          _repCache = Array.isArray(v)
            ? v.filter(function (x) { return typeof x === 'string' && x.trim() && x.indexOf('data:image') !== 0 && x.length < 300; })
            : [];
          cb(_repCache);
        }).catch(function () { _repCache = []; cb([]); });
        return;
      }
    } catch (e) {}
    _repCache = [];
    cb([]);
  }

  var FALLBACK = ['在干嘛。', '想你了。', '怎么不理我。', '我等你半天了。', '宝宝？'];
  var lastProactiveAt = 0;

  function checkProactive() {
    try {
      if (document.hidden) return;
      if (localStorage.getItem('e11.blocked') === 'true') return;
      var now = Date.now();
      if (now - lastProactiveAt < 240000) return;
      var p = (probs.proactive || 0) / 100;
      if (p <= 0) return;
      if (Math.random() > p * 0.5) return;

      var last = 0;
      try {
        if (typeof messages !== 'undefined' && Array.isArray(messages) && messages.length) {
          var m = messages[messages.length - 1];
          last = new Date(m.timestamp || m.time || 0).getTime() || 0;
        }
      } catch (e) {}
      if (last && now - last < 150000) return;

      lastProactiveAt = now;
      getReplies(function (pool) {
        var list = (pool && pool.length) ? pool : FALLBACK;
        var txt = list[Math.floor(Math.random() * list.length)];
        try {
          if (typeof addMessage === 'function') {
            addMessage({
              id: Date.now(), sender: pn(), text: txt,
              timestamp: new Date(), status: 'received', favorited: false, note: null, type: 'normal'
            });
            try { if (typeof playSound === 'function') playSound('message'); } catch (e) {}
          }
        } catch (e) {}
      });
    } catch (e) {}
  }
  setInterval(checkProactive, 40000);

  window._e11OpenWallet = function () { openPanel('钱包', renderWallet); };
  window._e11OpenLedger = function () { openPanel('记账', renderLedger); };
  window._e11OpenTreasure = function () { openPanel('宝贝', renderTreasure); };
  window._e11RenderProbs = renderProbs;
  window._e11OpenProbs = function () {
    if (window.E11Pages && window.E11Pages.has('probs')) return window.E11Pages.open('probs');
    openPanel('概率', renderProbs);
  };
})();
