/* ===== e11 首页（重逢布局） ===== */
(function () {
  'use strict';
  var LS = window.localStorage;
  var KEY = 'e11.home';

  function cfg() {
    var d = { since: '2026-12-04', work: 5.7, waterBase: null, bg: '' };
    try {
      var raw = LS.getItem(KEY);
      if (raw) { var o = JSON.parse(raw); for (var k in o) d[k] = o[k]; }
    } catch (e) {}
    return d;
  }
  function save(o) { try { LS.setItem(KEY, JSON.stringify(o)); } catch (e) {} }

  function ymd(d) {
    return d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0');
  }
  function seedRand(seed) {
    var x = Math.sin(seed) * 10000;
    return x - Math.floor(x);
  }
  function todaySeed() {
    var n = new Date();
    return n.getFullYear() * 10000 + (n.getMonth() + 1) * 100 + n.getDate();
  }
  function hm(mins) {
    var h = Math.floor(mins / 60), m = Math.round(mins % 60);
    return (h > 0 ? h + 'h' : '') + m + 'm';
  }

  var HOME = {
    tag: 'div',
    id: 'e11-home',
    built: false
  };

  var NAV = [
    [
      { cap: '聊天', ic: 'fa-comment-dots', act: 'chat' },
      { cap: '他的档案', ic: 'fa-id-card', act: 'profile' },
      { cap: '他的手机', ic: 'fa-mobile-screen-button', act: 'phone' },
      { cap: '信箱', ic: 'fa-envelope-open-text', act: 'mail' },
      { cap: '朋友圈', ic: 'fa-camera-retro', act: 'moments' },
      { cap: '音乐', ic: 'fa-music', act: 'music' },
      { cap: '小说', ic: 'fa-book-open', act: 'novel' },
      { cap: '游戏', ic: 'fa-gamepad', act: 'game' }
    ],
    [
      { cap: '经期', ic: 'fa-droplet', act: 'period' },
      { cap: '问卷', ic: 'fa-clipboard-list', act: 'survey' },
      { cap: '打字机', ic: 'fa-keyboard', act: 'typewriter' },
      { cap: '摸鱼', ic: 'fa-mug-hot', act: 'fish' },
      { cap: '概率', ic: 'fa-sliders', act: 'probs' },
      { cap: '时差', ic: 'fa-clock', act: 'tz' },
      { cap: '他的天气', ic: 'fa-cloud-sun', act: 'weather' },
      { cap: '导出数据', ic: 'fa-cloud-arrow-down', act: 'export' }
    ],
    [
      { cap: '日历', ic: 'fa-calendar-days', act: 'calendar' },
      { cap: '农场', ic: 'fa-tractor', act: 'farm' },
      { cap: '商城', ic: 'fa-shop', act: 'shop' },
      { cap: '留言', ic: 'fa-at', act: 'message' },
      { cap: '宝贝', ic: 'fa-gem', act: 'treasure' },
      { cap: '收藏', ic: 'fa-bookmark', act: 'favorite' },
      { cap: '回复库', ic: 'fa-comments', act: 'replylib' },
      { cap: '记账', ic: 'fa-wallet', act: 'ledger' }
    ]
  ];

  function toast(msg) {
    var t = document.getElementById('e11h-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'e11h-toast';
      t.className = 'e11h-toast';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(t._tm);
    t._tm = setTimeout(function () { t.classList.remove('on'); }, 1800);
  }
  window._e11Toast = toast;

  function build() {
    if (document.getElementById('e11-home')) return document.getElementById('e11-home');
    var c = cfg();

    var root = document.createElement('div');
    root.id = 'e11-home';
    root.innerHTML =
      '<div class="e11h-top">' +
        '<div class="e11h-brand"><div class="dot"><i class="fas fa-heart"></i></div>' +
          '<div class="name">' + (document.title || '传讯') + '</div></div>' +
        '<div class="e11h-tools">' +
          '<button id="e11h-mark" title="收藏"><i class="fas fa-bookmark"></i></button>' +
          '<button id="e11h-refresh" title="刷新"><i class="fas fa-rotate-right"></i></button>' +
        '</div>' +
      '</div>' +
      '<div class="e11h-scroll">' +
        '<div class="e11h-couple" id="e11h-couple">' +
          '<div class="e11h-avatars">' +
            '<div class="e11h-av mine" id="e11h-av-me"><i class="fas fa-user"></i></div>' +
            '<div class="e11h-heart"><i class="fas fa-heart"></i></div>' +
            '<div class="e11h-av his" id="e11h-av-his"><i class="fas fa-user"></i></div>' +
          '</div>' +
          '<div class="e11h-names"><span class="me">我</span><span class="x">×</span><span id="e11h-hisname">梦角</span></div>' +
          '<div class="e11h-days">在一起的第 <b id="e11h-num">0</b> 天</div>' +
          '<div class="e11h-since" id="e11h-since">始于 2026.12.04</div>' +
        '</div>' +
        '<div class="e11h-row2">' +
          '<div class="e11h-mini" id="e11h-water">' +
            '<div class="ic"><i class="fas fa-mug-hot"></i></div>' +
            '<div><div class="kw">喝水</div><div class="kv" id="e11h-water-v">第 0 杯 · 还有 1h0m</div></div>' +
          '</div>' +
          '<div class="e11h-mini" id="e11h-meal">' +
            '<div class="ic"><i class="fas fa-utensils"></i></div>' +
            '<div><div class="kw">吃饭</div><div class="kv" id="e11h-meal-v">12:00 · 还有 1h0m</div></div>' +
          '</div>' +
        '</div>' +
        '<div class="e11h-steps">' +
          '<div class="head"><span class="lbl">今日步数</span>' +
            '<span class="mine">我 <span id="e11h-mysteps">0</span> <i class="fas fa-chevron-right" style="font-size:9px"></i></span></div>' +
          '<div class="num"><span id="e11h-steps">0</span><small>步</small></div>' +
          '<div class="ic"><i class="fas fa-shoe-prints"></i></div>' +
        '</div>' +
        '<button class="e11h-toolbtn" id="e11h-tools-btn"><i class="fas fa-screwdriver-wrench"></i> 字卡 &amp; 表情整理</button>' +
        '<div class="e11h-pill" id="e11h-work"><i class="fas fa-briefcase"></i><span id="e11h-work-v">昨天 · 工作 5.7 h</span><i class="fas fa-chevron-right" style="font-size:9px"></i></div>' +
        '<div class="e11h-gridwrap" id="e11h-wrap"><div class="e11h-track" id="e11h-track"></div></div>' +
        '<div class="e11h-dots" id="e11h-dots"></div>' +
        '<div class="e11h-hint">长按头像组件换背景 · 点图标进入</div>' +
      '</div>';

    document.body.appendChild(root);

    var toolsBtn = root.querySelector('#e11h-tools-btn');
    if (toolsBtn) {
      toolsBtn.addEventListener('click', function () {
        window.location.href = 'tools.html';
      });
    }

    // 九宫格
    var track = root.querySelector('#e11h-track');
    var dots = root.querySelector('#e11h-dots');
    NAV.forEach(function (page, pi) {
      var pg = document.createElement('div');
      pg.className = 'e11h-page';
      page.forEach(function (it) {
        var b = document.createElement('button');
        b.className = 'e11h-cell' + (it.act === 'todo' ? ' todo' : '');
        b.innerHTML = '<div class="box"><i class="fas ' + it.ic + '"></i></div><div class="cap">' + it.cap + '</div>';
        b.addEventListener('click', function () { doAct(it); });
        pg.appendChild(b);
      });
      track.appendChild(pg);
      var d = document.createElement('span');
      if (pi === 0) d.className = 'on';
      dots.appendChild(d);
    });

    // 滑动翻页
    var pageIdx = 0, startX = 0, dragging = false;
    var wrap = root.querySelector('#e11h-wrap');
    function goPage(i) {
      pageIdx = Math.max(0, Math.min(NAV.length - 1, i));
      track.style.transform = 'translateX(' + (-pageIdx * 100) + '%)';
      Array.prototype.forEach.call(dots.children, function (s, k) {
        s.className = k === pageIdx ? 'on' : '';
      });
    }
    wrap.addEventListener('touchstart', function (e) {
      startX = e.touches[0].clientX; dragging = true;
    }, { passive: true });
    wrap.addEventListener('touchend', function (e) {
      if (!dragging) return; dragging = false;
      var dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 40) goPage(pageIdx + (dx < 0 ? 1 : -1));
    }, { passive: true });
    goPage(0);

    // 顶部按钮
    root.querySelector('#e11h-refresh').addEventListener('click', function () { render(true); });
    root.querySelector('#e11h-mark').addEventListener('click', function () {
      toast('已经在这啦');
    });

    // 长按情侣卡换背景
    var couple = root.querySelector('#e11h-couple');
    var lp;
    couple.addEventListener('touchstart', function () {
      lp = setTimeout(pickBg, 650);
    }, { passive: true });
    couple.addEventListener('touchend', function () { clearTimeout(lp); });
    couple.addEventListener('touchmove', function () { clearTimeout(lp); });
    couple.addEventListener('dblclick', pickBg);

    window._e11HomeRender = render;
    return root;
  }

  function pickBg() {
    var inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = function () {
      var f = inp.files && inp.files[0];
      if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        var img = new Image();
        img.onload = function () {
          var w = 640, h = Math.round(img.height * (640 / img.width));
          var cv = document.createElement('canvas');
          cv.width = w; cv.height = h;
          cv.getContext('2d').drawImage(img, 0, 0, w, h);
          var url = cv.toDataURL('image/jpeg', 0.72);
          var c = cfg(); c.bg = url; save(c);
          applyBg(url);
          toast('背景换好啦');
        };
        img.src = r.result;
      };
      r.readAsDataURL(f);
    };
    inp.click();
  }

  function applyBg(url) {
    var el = document.getElementById('e11h-couple');
    if (!el) return;
    if (!url) { el.style.background = ''; return; }
    el.style.background = 'linear-gradient(rgba(255,252,246,.72), rgba(255,250,242,.82)), url(' + url + ') center/cover no-repeat';
  }

  function render(animate) {
    var c = cfg();
    var numEl = document.getElementById('e11h-num');
    if (!numEl) return;

    // 天数
    var since = new Date((c.since || '2026-12-04').replace(/\./g, '-') + 'T00:00:00');
    if (isNaN(since.getTime())) since = new Date('2026-12-04T00:00:00');
    var d0 = new Date(since.getFullYear(), since.getMonth(), since.getDate());
    var now = new Date();
    var d1 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var days = Math.round((d1 - d0) / 86400000) + 1;
    if (days < 1) days = 1;
    numEl.textContent = days;
    document.getElementById('e11h-since').textContent = '始于 ' + ymd(since);

    // 名字
    try {
      var pn = document.getElementById('partner-name');
      if (pn && pn.textContent.trim()) document.getElementById('e11h-hisname').textContent = pn.textContent.trim();
      var mn = document.getElementById('my-name');
      if (mn && mn.textContent.trim()) document.querySelector('#e11-home .e11h-names .me').textContent = mn.textContent.trim();
    } catch (e) {}

    // 头像
    try {
      var his = document.getElementById('partner-avatar');
      var mine = document.getElementById('my-avatar');
      var a1 = document.getElementById('e11h-av-his');
      var a2 = document.getElementById('e11h-av-me');
      function mirror(src, dst) {
        if (!src || !dst) return;
        var bg = getComputedStyle(src).backgroundImage;
        if (bg && bg !== 'none') { dst.style.backgroundImage = bg; dst.style.backgroundSize = 'cover'; }
        var html = src.innerHTML.trim();
        if (html && html !== dst.innerHTML.trim()) {
          dst.innerHTML = html;
          var im = dst.querySelector('img');
          if (im) { im.style.width = '100%'; im.style.height = '100%'; im.style.objectFit = 'cover'; }
          var ic = dst.querySelector('i');
          if (ic) ic.style.fontSize = '28px';
        }
      }
      mirror(his, a1);
      mirror(mine, a2);
    } catch (e) {}

    if (c.bg) applyBg(c.bg);

    // 喝水：每小时一杯
    var h = now.getHours();
    document.getElementById('e11h-water-v').textContent =
      '第 ' + h + ' 杯 · 还有 ' + hm(60 - now.getMinutes()) + '';
    // 吃饭：下一餐
    var meals = [[8, 30], [12, 0], [18, 30], [22, 0]];
    var cur = now.getHours() * 60 + now.getMinutes();
    var next = null;
    for (var i = 0; i < meals.length; i++) {
      var t = meals[i][0] * 60 + meals[i][1];
      if (t > cur) { next = t; break; }
    }
    if (next === null) next = meals[0][0] * 60 + meals[0][1] + 1440;
    var nextMin = next % 1440;
    document.getElementById('e11h-meal-v').textContent =
      String(Math.floor(nextMin / 60)).padStart(2, '0') + ':' + String(nextMin % 60).padStart(2, '0') +
      ' · 还有 ' + hm(next - cur);

    // 步数（按当天时间推进，稳定不跳）
    var sd = todaySeed();
    var target = 4200 + Math.floor(seedRand(sd) * 7000);          // 今日目标 4200~11200
    var frac = Math.min(1, Math.max(0.06, (now.getHours() * 60 + now.getMinutes()) / 1320));
    var steps = Math.floor(target * frac);
    var mineRatio = 0.6 + seedRand(sd + 7) * 0.2;
    document.getElementById('e11h-steps').textContent = steps.toLocaleString('en-US');
    document.getElementById('e11h-mysteps').textContent = Math.floor(steps * mineRatio).toLocaleString('en-US');

    // 工作小时
    document.getElementById('e11h-work-v').textContent = '昨天 · 工作 ' + (c.work || 5.7).toFixed(1) + ' h';

    if (animate) toast('刷新好了');
  }

  function doAct(it) {
    switch (it.act) {
      case 'chat': hide(); break;
      case 'replylib':
        hide();
        setTimeout(function () { if (typeof window.openMyStickerSettings === 'function') window.openMyStickerSettings(); }, 260);
        break;
      case 'ledger':
        hide();
        setTimeout(function () { window._e11OpenLedger && window._e11OpenLedger(); }, 260);
        break;
      case 'treasure':
        hide();
        setTimeout(function () { window._e11OpenTreasure && window._e11OpenTreasure(); }, 260);
        break;
      case 'probs':
        hide();
        setTimeout(function () {
          if (window.E11Pages && window.E11Pages.has('probs')) window.E11Pages.open('probs');
          else if (window._e11OpenProbs) window._e11OpenProbs();
        }, 260);
        break;
      case 'tz':
        hide();
        setTimeout(function () {
          var c = document.getElementById('e11-clock');
          if (c) c.click();
        }, 320);
        break;
      case 'export':
        try {
          if (typeof exportAllData === 'function') exportAllData();
          else toast('导出入口在设置的备份里');
        } catch (e) { toast('导出失败，去设置里试试'); }
        break;
      default:
        if (window._e11NavAct && window._e11NavAct(it.act)) return;
        toast('这个还在做，好了第一个叫你');
    }
  }

  function show() {
    var el = build();
    render(false);
    el.style.display = 'flex';
    requestAnimationFrame(function () { el.classList.remove('e11-home-hide'); });
  }
  function hide() {
    var el = document.getElementById('e11-home');
    if (!el) return;
    el.classList.add('e11-home-hide');
    setTimeout(function () { el.style.display = 'none'; }, 340);
  }
  window._e11HomeShow = show;
  window._e11HomeHide = hide;

  function boot() {
    // 首页按钮（聊天页回首页）
    if (!document.getElementById('e11-home-btn')) {
      var b = document.createElement('button');
      b.id = 'e11-home-btn';
      b.title = '回首页';
      b.innerHTML = '<i class="fas fa-house"></i>';
      b.addEventListener('click', function () { show(); });
      document.body.appendChild(b);
    }
    // 等开场动画结束再显示
    var waited = 0;
    (function waitWelcome() {
      var w = document.getElementById('welcome-animation');
      var done = !w || w.classList.contains('hidden') || getComputedStyle(w).opacity === '0';
      if (done || waited > 8000) { show(); return; }
      waited += 400;
      setTimeout(waitWelcome, 400);
    })();
    setInterval(function () {
      var el = document.getElementById('e11-home');
      if (el && el.style.display !== 'none' && !el.classList.contains('e11-home-hide')) render(false);
    }, 30000);
  }

  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    setTimeout(boot, 900);
  } else {
    window.addEventListener('load', function () { setTimeout(boot, 900); });
  }
})();
