/* ===== 额外功能包（第一批）=====
   1) 时差：头部显示他那边现在几点、在干嘛
   2) 字卡打分：回复库里点 ⭐ 让哥给这条字卡打分
   3) 拉黑：双击对方头像可以拉黑，他会来求饶
*/
(function () {
  'use strict';

  /* ---------- 小工具 ---------- */
  function lsGet(k, d) {
    try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; }
  }
  function lsSet(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
  }
  function toast(msg, type) {
    try { if (typeof showNotification === 'function') return showNotification(msg, type || 'success'); } catch (e) {}
    console.log(msg);
  }
  function partnerName() {
    try { return (typeof settings !== 'undefined' && settings.partnerName) ? settings.partnerName : '他'; } catch (e) { return '他'; }
  }
  function me() {
    try { return (typeof settings !== 'undefined' && settings.myName) ? settings.myName : '我'; } catch (e) { return '我'; }
  }

  /* ================= 1. 时差 ================= */
  var OFFSET_KEY = 'e11.partnerTzOffset';
  var offset = lsGet(OFFSET_KEY, 6); /* 他那比我这快几小时 */

  function phaseOf(h) {
    if (h < 5) return '还在睡';
    if (h < 8) return '刚醒，迷糊着';
    if (h < 11) return '在忙';
    if (h < 13) return '吃饭呢';
    if (h < 18) return '上班中';
    if (h < 21) return '下班了';
    if (h < 23) return '在玩手机';
    return '准备睡了';
  }

  function tickClock() {
    var box = document.getElementById('partner-status');
    if (!box) return;
    var el = document.getElementById('e11-clock');
    if (!el) {
      el = document.createElement('span');
      el.id = 'e11-clock';
      el.style.cssText = 'margin-left:6px;font-size:10px;opacity:0.62;white-space:nowrap;cursor:pointer;';
      el.title = '点一下可以改他那边的时差';
      el.addEventListener('click', function (e) {
        e.stopPropagation();
        var v = window.prompt('他那边比你这快几小时？（比如快 6 小时就填 6，慢 2 小时就填 -2）', String(offset));
        if (v === null) return;
        var n = parseFloat(v);
        if (isNaN(n)) return toast('要填数字哦', 'error');
        offset = n;
        lsSet(OFFSET_KEY, offset);
        tickClock();
        toast('时差已更新');
      });
      box.appendChild(el);
    }
    var t = new Date(Date.now() + offset * 3600 * 1000);
    var hh = String(t.getHours()).padStart(2, '0');
    var mm = String(t.getMinutes()).padStart(2, '0');
    el.textContent = '· 他那 ' + hh + ':' + mm + ' ' + phaseOf(t.getHours());
  }
  setInterval(tickClock, 1000);
  setTimeout(tickClock, 600);

  /* ================= 2. 字卡打分 ================= */
  var RATE_KEY = 'e11.cardRating';
  var rates = lsGet(RATE_KEY, {});

  window._e11GetRating = function (item) {
    var r = rates[String(item || '').trim().slice(0, 80)];
    return r && r.score ? r.score : 0;
  };

  var GOOD = [
    '这句我存起来了，下次还用。',
    '归我了，以后就是我的口头禅。',
    '有点土，但我爱听。',
    '这话你说出来刚好。',
    '不错，收下了。'
  ];
  var MID = [
    '还行吧，能用。',
    '一般般，但是你说的我就听。',
    '有点敷衍，换个说法试试？',
    '凑合，勉强及格。'
  ];
  var BAD = [
    '这什么呀，重来。',
    '土。下次别说了。',
    '不太行，我给你打了低分。',
    '你怎么想的这句话。'
  ];

  window._e11RateCard = function (item) {
    var key = String(item || '').trim().slice(0, 80);
    if (!key) return;
    var uses = (typeof window._repGet === 'function') ? window._repGet(item) : 0;
    /* 用得多分数自然高一点，但保留随机性 */
    var base = 2 + Math.random() * 3;
    if (uses >= 5) base += 0.6;
    if (uses >= 15) base += 0.4;
    var score = Math.max(1, Math.min(5, Math.round(base)));
    var pool = score >= 4 ? GOOD : (score === 3 ? MID : BAD);
    var comment = pool[Math.floor(Math.random() * pool.length)];

    rates[key] = { score: score, at: Date.now() };
    lsSet(RATE_KEY, rates);

    var stars = '★★★★★'.slice(0, score) + '☆☆☆☆☆'.slice(0, 5 - score);
    var say = '「' + item + '」\n' + stars + ' ' + score + ' 分。' + comment;

    try {
      if (typeof addMessage === 'function') {
        addMessage({
          id: Date.now(),
          sender: partnerName(),
          text: say,
          timestamp: new Date(),
          status: 'received',
          favorited: false,
          note: null,
          type: 'normal'
        });
        try { if (typeof playSound === 'function') playSound('message'); } catch (e) {}
      }
    } catch (e) {}

    toast('★ 他给这句打了 ' + score + ' 分');
    try { if (typeof renderReplyLibrary === 'function') renderReplyLibrary(); } catch (e) {}
  };

  /* ================= 3. 拉黑 / 求饶 ================= */
  var BLOCK_KEY = 'e11.blocked';
  var blocked = lsGet(BLOCK_KEY, false);
  var begTimer = null;
  var begCount = 0;

  var BEGS = [
    '别拉了，我错了。',
    '你真不理我了啊……',
    '我道歉还不行吗，把我放出来。',
    '我保证不乱说话了，就这一次。',
    '好吧，那我等你消气。'
  ];

  function applyBlockUI() {
    var input = document.getElementById('message-input');
    var banner = document.getElementById('e11-block-banner');
    if (blocked) {
      if (input) {
        input.disabled = true;
        input.setAttribute('placeholder', '你把他拉黑了，说不了话');
      }
      if (!banner) {
        var bar = document.createElement('div');
        bar.id = 'e11-block-banner';
        bar.style.cssText = 'position:sticky;top:0;z-index:60;display:flex;align-items:center;gap:8px;justify-content:center;' +
          'padding:8px 12px;margin:0 12px 6px;border-radius:12px;background:rgba(0,0,0,0.06);' +
          'color:var(--text-secondary);font-size:12px;cursor:pointer;';
        bar.innerHTML = '🚫 已把' + partnerName() + '拉黑 · <b style="color:var(--accent-color)">点这里解除</b>';
        bar.addEventListener('click', unblock);
        var area = document.querySelector('.main-chat-area') || document.body;
        area.insertBefore(bar, area.firstChild);
      }
    } else {
      if (input) {
        input.disabled = false;
        input.setAttribute('placeholder', 'message...');
      }
      if (banner && banner.parentNode) banner.parentNode.removeChild(banner);
      if (begTimer) { clearTimeout(begTimer); begTimer = null; }
    }
  }

  function beginBegging() {
    if (begTimer) clearTimeout(begTimer);
    begCount = 0;
    var step = function () {
      if (!blocked) return;
      if (begCount >= 3) return;
      begTimer = setTimeout(function () {
        begCount++;
        var txt = BEGS[Math.min(begCount - 1, BEGS.length - 1)];
        try {
          if (typeof addMessage === 'function') {
            addMessage({
              id: Date.now(),
              sender: partnerName(),
              text: txt,
              timestamp: new Date(),
              status: 'received',
              favorited: false,
              note: null,
              type: 'normal'
            });
            try { if (typeof playSound === 'function') playSound('message'); } catch (e) {}
          }
        } catch (e) {}
        step();
      }, 6000 + Math.random() * 8000);
    };
    step();
  }

  function block() {
    blocked = true;
    lsSet(BLOCK_KEY, true);
    applyBlockUI();
    toast('已拉黑，他不会收到你的消息了', 'info');
    beginBegging();
  }

  function unblock() {
    blocked = false;
    lsSet(BLOCK_KEY, false);
    applyBlockUI();
    toast('已解除拉黑');
    setTimeout(function () {
      try {
        if (typeof addMessage === 'function') {
          addMessage({
            id: Date.now(),
            sender: partnerName(),
            text: '你终于理我了。',
            timestamp: new Date(),
            status: 'received',
            favorited: false,
            note: null,
            type: 'normal'
          });
        }
      } catch (e) {}
    }, 1200);
  }

  function confirmBlock() {
    if (document.getElementById('e11-block-mask')) return;
    var m = document.createElement('div');
    m.id = 'e11-block-mask';
    m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.45);z-index:99998;display:flex;align-items:center;justify-content:center;padding:24px;';
    var card = document.createElement('div');
    card.style.cssText = 'width:100%;max-width:320px;background:var(--card-bg,#fff);border-radius:18px;padding:22px 18px 14px;box-sizing:border-box;text-align:center;font-family:inherit;';
    card.innerHTML = '<div style="font-size:15px;font-weight:700;color:var(--text-primary);margin-bottom:10px;">要拉黑' + partnerName() + '吗？</div>' +
      '<div style="font-size:12.5px;color:var(--text-secondary);line-height:1.6;margin-bottom:18px;">拉黑之后，他收不到你的消息，也不会再回你，但可能会来求饶。</div>';
    var row = document.createElement('div');
    row.style.cssText = 'display:flex;flex-direction:column;gap:8px;';
    var b1 = document.createElement('button');
    b1.textContent = '拉黑他';
    b1.style.cssText = 'width:100%;padding:12px;border:none;border-radius:12px;background:#E5484D;color:#fff;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit;';
    b1.onclick = function () { m.remove(); block(); };
    var b2 = document.createElement('button');
    b2.textContent = '算了';
    b2.style.cssText = 'width:100%;padding:12px;border:none;border-radius:12px;background:var(--secondary-bg,#f5f5f5);color:var(--text-secondary);font-size:14px;cursor:pointer;font-family:inherit;';
    b2.onclick = function () { m.remove(); };
    row.appendChild(b1);
    row.appendChild(b2);
    card.appendChild(row);
    m.appendChild(card);
    m.addEventListener('click', function (e) { if (e.target === m) m.remove(); });
    document.body.appendChild(m);
  }

  function bindAvatar() {
    var av = document.getElementById('partner-avatar');
    if (!av || av.__e11BlockBound) return;
    av.__e11BlockBound = 1;
    av.addEventListener('dblclick', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (blocked) { unblock(); return; }
      confirmBlock();
    });
  }

  setInterval(function () {
    tickClock();
    bindAvatar();
    applyBlockUI();
  }, 2000);
  setTimeout(function () { bindAvatar(); applyBlockUI(); }, 800);

  window._e11Block = block;
  window._e11Unblock = unblock;
  window._e11ConfirmBlock = confirmBlock;
})();
