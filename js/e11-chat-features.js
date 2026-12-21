/* ===== e11 聊天内的玩法：查岗 / 黄牌 / 偷字卡 ===== */
(function () {
  'use strict';
  var LS = window.localStorage;

  function K(n) { return 'e11.' + n; }
  function get(n, d) { try { var v = LS.getItem(K(n)); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function set(n, v) { try { LS.setItem(K(n), JSON.stringify(v)); } catch (e) {} }
  function pn() {
    try { return (typeof settings !== 'undefined' && settings.partnerName) ? settings.partnerName : '梦角'; } catch (e) { return '梦角'; }
  }
  function toast(m) { if (window._e11Toast) window._e11Toast(m); }
  function tstr() {
    var d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function probs() {
    return get('probs', { chkPass: 70, cardSteal: 26 });
  }

  function sys(text) {
    try {
      if (typeof addMessage === 'function') {
        addMessage({ id: Date.now() + Math.random(), text: text, timestamp: new Date(), type: 'system' });
      }
    } catch (e) {}
  }
  function heSays(text, delay) {
    setTimeout(function () {
      try {
        if (typeof addMessage === 'function') {
          addMessage({
            id: Date.now(), sender: pn(), text: text, timestamp: new Date(),
            status: 'received', favorited: false, note: null, type: 'normal'
          });
        }
      } catch (e) {}
    }, delay || 900);
  }

  /* ---------- 他的状态池 ---------- */
  var STATUS = [
    { k: '位置', v: ['在你楼下那家便利店', '公司楼下抽烟', '地铁上，快到站了', '在家躺着'] },
    { k: '状态', v: ['正在吃饭。', '在忙，手上有事。', '刚洗完澡。', '在跟人说话，不太方便。'] },
    { k: '手机', v: ['相册最后一张是你们一起拍的。', '聊天置顶只有你一个。', '电量 12%，这人从来不充电。'] }
  ];
  var DENY = [
    '他把手机扣在桌上了。',
    '他装没看见。',
    '他回你：等下再说。',
    '他把相册关掉了。'
  ];

  function rand(a) { return a[Math.floor(Math.random() * a.length)]; }

  function check(kind) {
    sys('你查看了「' + pn() + '」的：' + kind);
    var p = probs();
    var pass = p.chkPass === undefined ? 70 : p.chkPass;
    var ok = Math.random() * 100 < pass;
    setTimeout(function () {
      if (ok) {
        var g = STATUS.filter(function (s) { return s.k === kind; })[0] || STATUS[1];
        sys('查岗通过 · ' + kind + '｜' + rand(g.v) + '（' + tstr() + '）');
      } else {
        sys('查岗被拒绝 · ' + rand(DENY));
        heSays(rand(['别查了。', '…你就不能信我一次。', '我没什么好藏的。', '等下给你看。']), 1200);
      }
    }, 1400);
  }

  /* ---------- 叫他起床 ---------- */
  function wakeUp() {
    var p = probs();
    var ok = Math.random() * 100 < (p.wakeOK === undefined ? 70 : p.wakeOK);
    sys('你给「' + pn() + '」发了起床提醒。');
    setTimeout(function () {
      if (ok) {
        sys('起床提醒 · 已接受｜他爬起来了，说了一句「醒了」。');
        heSays(rand(['醒了醒了。', '……几点了。', '起来了，你别念叨。']), 900);
      } else {
        sys('起床提醒 · 被拒绝｜他点了点头，继续睡了。');
      }
    }, 1300);
  }

  /* ---------- 黄牌 ---------- */
  function yellowCard() {
    sys('你向「' + pn() + '」出示了一张黄牌警告。');
    heSays(rand(['……我错了。', '好好好，我改。', '别生气，你说什么都对。', '我这就安静。']), 1100);
    set('yellow', (get('yellow', 0) || 0) + 1);
  }

  /* ---------- 偷字卡 ---------- */
  function stealCard() {
    if (!window.localforage || typeof getStorageKey !== 'function') return toast('字卡还没加载好');
    window.localforage.getItem(getStorageKey('customReplies')).then(function (v) {
      var pool = (v || []).filter(function (x) {
        return typeof x === 'string' && x.trim() && x.indexOf('data:image') !== 0 && x.length < 120;
      });
      if (!pool.length) return toast('你的字卡库是空的，他没得偷');
      var pick = pool[Math.floor(Math.random() * pool.length)];
      var stolen = get('stolen', []) || [];
      stolen.unshift({ text: pick, t: tstr() });
      set('stolen', stolen.slice(0, 100));
      sys('「' + pn() + '」偷偷拿走了你的一张字卡。');
      heSays(pick, 1300);
      setTimeout(function () {
        sys('他在自己的字卡库里存下了：「' + pick.slice(0, 18) + (pick.length > 18 ? '…' : '') + '」');
      }, 3000);
    }).catch(function () { toast('字卡读不出来'); });
  }

  /* ---------- 长按头像菜单 ---------- */
  var menuEl = null;
  function closeMenu() { if (menuEl) { menuEl.remove(); menuEl = null; } }

  function showMenu() {
    if (get('blocked', false)) return toast('先解除了拉黑再说');
    closeMenu();
    var items = [
      { t: '查他的位置', i: 'fa-location-dot', fn: function () { check('位置'); } },
      { t: '查他的状态', i: 'fa-heart-pulse', fn: function () { check('状态'); } },
      { t: '查他的手机', i: 'fa-mobile-screen-button', fn: function () { check('手机'); } },
      { t: '叫他起床', i: 'fa-bell', fn: wakeUp },
      { t: '出示黄牌警告', i: 'fa-square', fn: yellowCard },
      { t: '看他偷了你哪些字卡', i: 'fa-hand', fn: function () { showStolen(); } }
    ];
    menuEl = document.createElement('div');
    menuEl.className = 'e11cm-mask';
    menuEl.innerHTML = '<div class="e11cm">' +
      '<div class="e11cm-h">' + pn() + '<span>· ' + tstr() + '</span></div>' +
      items.map(function (it, i) {
        return '<button data-i="' + i + '"><i class="fas ' + it.i + '"></i>' + it.t + '</button>';
      }).join('') +
      '<button class="cancel">取消</button></div>';
    document.body.appendChild(menuEl);
    menuEl.addEventListener('click', function (e) {
      if (e.target === menuEl) return closeMenu();
      var b = e.target.closest('button');
      if (!b) return;
      if (b.classList.contains('cancel')) return closeMenu();
      var idx = parseInt(b.dataset.i, 10);
      closeMenu();
      if (items[idx]) items[idx].fn();
    });
  }

  function showStolen() {
    var arr = get('stolen', []) || [];
    var m = document.createElement('div');
    m.className = 'e11p-mask on';
    m.innerHTML = '<div class="e11p-panel"><div class="e11p-head"><span class="e11p-ttl">他偷走的字卡</span>' +
      '<button class="e11p-x"><i class="fas fa-xmark"></i></button></div><div class="e11p-body" id="st-body"></div></div>';
    document.body.appendChild(m);
    m.querySelector('.e11p-x').onclick = function () { m.remove(); };
    var body = m.querySelector('#st-body');
    if (!arr.length) {
      body.innerHTML = '<div class="e11p-empty"><i class="fas fa-hand"></i><p>他还什么都没偷<br>长按他的头像，可以看他会拿走哪张</p></div>';
      return;
    }
    arr.forEach(function (s) {
      var d = document.createElement('div');
      d.className = 'e11p-item';
      d.innerHTML = '<div class="e11p-main"><div class="e11p-txt">' + s.text.replace(/[&<>]/g, '') + '</div>' +
        '<div class="e11p-time">' + s.t + '</div></div>';
      body.appendChild(d);
    });
  }
  window._e11ShowStolen = showStolen;
  window._e11StealCard = stealCard;

  /* ---------- 绑定 ---------- */
  function bind() {
    var av = document.getElementById('partner-avatar');
    if (!av || av.__e11cm) return;
    av.__e11cm = 1;
    var tm = null, moved = false;
    function start(e) {
      moved = false;
      tm = setTimeout(function () { if (!moved) showMenu(); }, 550);
    }
    function cancel() { clearTimeout(tm); }
    av.addEventListener('touchstart', start, { passive: true });
    av.addEventListener('touchmove', function () { moved = true; cancel(); }, { passive: true });
    av.addEventListener('touchend', cancel);
    av.addEventListener('touchcancel', cancel);
    // 桌面端：右键也能开
    av.addEventListener('contextmenu', function (e) { e.preventDefault(); showMenu(); });
  }

  function boot() {
    bind();
    setInterval(bind, 3000);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 1500); });
  } else setTimeout(boot, 1500);
})();
