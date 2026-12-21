/* ===== e11 模块页面（照录屏内容） ===== */
(function () {
  'use strict';
  var LS = window.localStorage;

  function K(n) { return 'e11.' + n; }
  function get(n, d) {
    try { var v = LS.getItem(K(n)); return v === null ? d : JSON.parse(v); } catch (e) { return d; }
  }
  function set(n, v) { try { LS.setItem(K(n), JSON.stringify(v)); } catch (e) { toast('存不下了，东西太多啦'); } }

  function toast(m) {
    if (window._e11Toast) return window._e11Toast(m);
    var t = document.createElement('div');
    t.className = 'e11h-toast on'; t.textContent = m;
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 1800);
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }
  function nowStr() {
    var d = new Date();
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' +
      String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function uid() { return Date.now() + '' + Math.floor(Math.random() * 1000); }
  function hisName() {
    var p = document.getElementById('partner-name');
    return (p && p.textContent.trim()) || '梦角';
  }

  /* ---------- 面板框架 ---------- */
  var mask = null, panel = null, bodyEl = null, ttlEl = null, curId = null;

  function ensure() {
    if (mask) return;
    mask = document.createElement('div');
    mask.className = 'e11p-mask';
    mask.innerHTML = '<div class="e11p-panel"><div class="e11p-head">' +
      '<span class="e11p-ttl"></span><button class="e11p-x"><i class="fas fa-xmark"></i></button></div>' +
      '<div class="e11p-body"></div></div>';
    document.body.appendChild(mask);
    bodyEl = mask.querySelector('.e11p-body');
    ttlEl = mask.querySelector('.e11p-ttl');
    mask.querySelector('.e11p-x').addEventListener('click', close);
    mask.addEventListener('click', function (e) { if (e.target === mask) close(); });
  }

  function open(id) {
    var pg = PAGES[id];
    if (!pg) { toast('这个还在做，好了第一个叫你'); return; }
    ensure();
    curId = id;
    ttlEl.textContent = pg.title;
    bodyEl.innerHTML = '';
    bodyEl.scrollTop = 0;
    pg.render(bodyEl);
    mask.classList.add('on');
  }
  function close() { if (mask) mask.classList.remove('on'); curId = null; }
  function refresh() { if (curId && PAGES[curId]) { bodyEl.innerHTML = ''; PAGES[curId].render(bodyEl); } }

  /* ---------- 通用小组件 ---------- */
  function emptyBox(text) {
    var d = document.createElement('div');
    d.className = 'e11p-empty';
    d.innerHTML = '<i class="fas fa-box-open"></i><p>' + text + '</p>';
    return d;
  }
  function btnRow(html, onOk, okText, cancelText) {
    var wrap = document.createElement('div');
    wrap.className = 'e11p-dialog';
    wrap.innerHTML = '<div class="e11p-dlg">' + html +
      '<div class="e11p-dlg-foot"><button class="e11p-btn ghost c">' + (cancelText || '取消') + '</button>' +
      '<button class="e11p-btn ok">' + (okText || '确定') + '</button></div></div>';
    document.body.appendChild(wrap);
    wrap.querySelector('.c').onclick = function () { wrap.remove(); };
    wrap.querySelector('.ok').onclick = function () { onOk(wrap); };
    wrap.addEventListener('click', function (e) { if (e.target === wrap) wrap.remove(); });
    return wrap;
  }
  function pickImage(cb) {
    var inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = function () {
      var f = inp.files && inp.files[0];
      if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        var img = new Image();
        img.onload = function () {
          var w = 720, h = Math.round(img.height * (720 / img.width));
          var cv = document.createElement('canvas');
          cv.width = w; cv.height = h;
          cv.getContext('2d').drawImage(img, 0, 0, w, h);
          cb(cv.toDataURL('image/jpeg', 0.72));
        };
        img.src = r.result;
      };
      r.readAsDataURL(f);
    };
    inp.click();
  }

  function inputRow(ph, val, ph2, val2) {
    var s = '<input class="e11p-in" data-f="a" placeholder="' + ph + '" value="' + esc(val || '') + '">';
    if (ph2) s += '<textarea class="e11p-in" data-f="b" rows="4" placeholder="' + ph2 + '">' + esc(val2 || '') + '</textarea>';
    return s;
  }

  /* 列表类页面通用 */
  function listPage(opt) {
    return {
      title: opt.title,
      render: function (root) {
        var items = get(opt.key, []) || [];
        var head = document.createElement('div');
        head.className = 'e11p-pad';
        head.innerHTML = opt.head || '';
        if (opt.head) root.appendChild(head);

        var addWrap = document.createElement('div');
        addWrap.className = 'e11p-add';
        addWrap.innerHTML = '<input class="e11p-in" placeholder="' + (opt.placeholder || '写点什么…') + '">' +
          '<button class="e11p-btn">' + (opt.addText || '添加') + '</button>';
        root.appendChild(addWrap);
        var inp = addWrap.querySelector('input');
        addWrap.querySelector('button').onclick = function () {
          var v = inp.value.trim();
          if (!v) return toast('还没写呢');
          items.unshift({ id: uid(), text: v, t: nowStr() });
          set(opt.key, items);
          inp.value = '';
          toast(opt.doneText || '好啦');
          if (opt.onAdd) opt.onAdd(v, items);
          refresh();
        };
        addWrap.style.display = opt.canAdd === false ? 'none' : 'flex';

        var list = document.createElement('div');
        list.className = 'e11p-list';
        if (!items.length) {
          list.appendChild(emptyBox(opt.empty || '这里还是空的'));
        } else {
          items.forEach(function (it, i) {
            var row = document.createElement('div');
            row.className = 'e11p-item';
            row.innerHTML = (opt.icon ? '<div class="e11p-ico"><i class="fas ' + opt.icon + '"></i></div>' : '') +
              '<div class="e11p-main"><div class="e11p-txt">' + esc(it.text) + '</div>' +
              '<div class="e11p-time">' + (it.t || '') + (it.sub ? ' · ' + esc(it.sub) : '') + '</div></div>' +
              '<button class="e11p-del"><i class="fas fa-xmark"></i></button>';
            row.querySelector('.e11p-del').onclick = function (e) {
              e.stopPropagation();
              items.splice(i, 1); set(opt.key, items); refresh();
            };
            list.appendChild(row);
          });
        }
        root.appendChild(list);
      }
    };
  }

  /* ================= 页面定义 ================= */
  var PAGES = {};

  /* 他的档案 */
  PAGES.profile = {
    title: '他的档案',
    render: function (root) {
      var p = get('profile', {
        name: hisName(), birthday: '0000-00-00', city: '你那座城',
        job: '上班族', hobby: '发呆、听歌', word: '嗯。', memo: ''
      });
      var fields = [
        ['name', '称呼'], ['birthday', '生日'], ['city', '所在城市'],
        ['job', '工作'], ['hobby', '喜欢的事'], ['word', '口头禅']
      ];
      var html = '<div class="e11p-card">';
      fields.forEach(function (f) {
        html += '<div class="e11p-row"><label>' + f[1] + '</label>' +
          '<input class="e11p-in" data-k="' + f[0] + '" value="' + esc(p[f[0]]) + '"></div>';
      });
      html += '<div class="e11p-row"><label>想记住的事</label>' +
        '<textarea class="e11p-in" data-k="memo" rows="4" placeholder="他提过一次的小事，都记在这里">' + esc(p.memo) + '</textarea></div>';
      html += '<button class="e11p-btn wide" id="pf-save">保存</button></div>';
      root.innerHTML = html;
      root.querySelector('#pf-save').onclick = function () {
        root.querySelectorAll('[data-k]').forEach(function (el) { p[el.dataset.k] = el.value; });
        set('profile', p);
        toast('记好了');
      };
    }
  };


  /* 他的手机 · 锁屏 */
  function phoneLock(onOk) {
    var pin = get('phonePin', '1111');
    var m = document.createElement('div');
    m.className = 'e11-lock';
    var off = parseFloat(get('partnerTzOffset', 6)) || 6;
    var d = new Date(Date.now() + off * 3600000);
    var tstr = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    m.innerHTML =
      '<div class="tm">' + tstr + '</div>' +
      '<div class="who">' + esc(hisName()) + '<small>手机屏幕已锁</small></div>' +
      '<div class="dots"><i></i><i></i><i></i><i></i></div>' +
      '<div class="tip" id="lk-tip">输入 4 位密码</div>' +
      '<div class="pad" id="lk-pad"></div>' +
      '<button class="forgot" id="lk-forgot">忘记密码？点这里重置</button>';
    document.body.appendChild(m);

    var buf = '';
    var pad = m.querySelector('#lk-pad');
    var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '←'];
    keys.forEach(function (k) {
      var b = document.createElement('button');
      if (k === '') { b.className = 'empty'; b.disabled = true; }
      b.textContent = k;
      b.onclick = function () { press(k); };
      pad.appendChild(b);
    });
    function draw() {
      m.querySelectorAll('.dots i').forEach(function (i, n) {
        i.className = n < buf.length ? 'on' : '';
      });
    }
    function press(k) {
      if (k === '←') { buf = buf.slice(0, -1); draw(); return; }
      if (buf.length >= 4) return;
      buf += k; draw();
      if (buf.length === 4) {
        setTimeout(function () {
          if (buf === pin) {
            m.remove();
            set('phoneUnlocked', ymd(new Date()));
            toast('解开了');
            onOk();
          } else {
            m.querySelector('#lk-tip').textContent = '密码不对，他改了';
            buf = ''; draw();
            setTimeout(function () {
              var tp = m.querySelector('#lk-tip');
              if (tp) tp.textContent = '输入 4 位密码';
            }, 1600);
          }
        }, 260);
      }
    }
    m.querySelector('#lk-forgot').onclick = function () {
      set('phonePin', '1111');
      toast('密码重置成 1111 了');
      m.querySelector('#lk-tip').textContent = '密码改成 1111 了';
    };
    var closer = function () { if (document.body.contains(m)) m.remove(); };
    m.__close = closer;
  }

  function ymd(d) {
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }

  /* 他的手机（相册） */
  PAGES.phone = {
    title: '他的手机',
    render: function (root) {
      if (get('phoneUnlocked', '') !== ymd(new Date())) {
        root.innerHTML = '<div class="e11p-empty"><i class="fas fa-lock"></i><p>他的手机锁着<br>要解开吗</p></div>' +
          '<div class="e11p-pad"><button class="e11p-btn wide" id="ph-unlock">解锁他的手机</button></div>';
        root.querySelector('#ph-unlock').onclick = function () {
          phoneLock(function () { refresh(); });
        };
        return;
      }
      var photos = get('phonePhotos', []) || [];
      root.innerHTML =
        '<div class="e11p-pad"><div class="e11p-sub">他的相册 · ' + photos.length + ' 张</div></div>' +
        '<div class="e11p-grid" id="ph-grid"></div>' +
        '<div class="e11p-pad"><button class="e11p-btn wide" id="ph-add"><i class="fas fa-plus"></i> 放一张照片进他的相册</button>' +
        '<div class="e11p-hint">他会把你们一起的照片偷偷存进来</div></div>';
      var g = root.querySelector('#ph-grid');
      if (!photos.length) {
        var e = emptyBox('他的相册还空着，放进第一张吧');
        e.className = 'e11p-empty wide';
        g.appendChild(e);
      }
      photos.forEach(function (ph, i) {
        var d = document.createElement('div');
        d.className = 'e11p-ph';
        d.style.backgroundImage = 'url(' + ph + ')';
        d.onclick = function () {
          var big = document.createElement('div');
          big.className = 'e11p-viewer';
          big.innerHTML = '<img src="' + ph + '">';
          big.onclick = function () { big.remove(); };
          document.body.appendChild(big);
        };
        g.appendChild(d);
      });
      root.querySelector('#ph-add').onclick = function () { pickImage(function (url) { photos.unshift(url); set('phonePhotos', photos); refresh(); }); };
    }
  };

  /* 信箱 */
  PAGES.mail = {
    title: '信件信箱',
    render: function (root) {
      var tab = window._mailTab || 'out';
      var letters = get('letters', { out: [], in: [] });
      root.innerHTML =
        '<div class="e11p-pad"><div class="e11p-sub">那些说不出口的话，写成信就会软一点</div></div>' +
        '<div class="e11p-tabs"><span data-t="out" class="' + (tab === 'out' ? 'on' : '') + '">寄出信件</span>' +
        '<span data-t="in" class="' + (tab === 'in' ? 'on' : '') + '">收到信件</span></div>' +
        '<div class="e11p-list" id="ml-list"></div>' +
        '<div class="e11p-pad"><button class="e11p-btn wide" id="ml-write"><i class="fas fa-pen"></i> 提笔写信</button></div>';
      root.querySelectorAll('.e11p-tabs span').forEach(function (s) {
        s.onclick = function () { window._mailTab = s.dataset.t; refresh(); };
      });
      var list = root.querySelector('#ml-list');
      var arr = letters[tab] || [];
      if (!arr.length) list.appendChild(emptyBox(tab === 'out' ? '还没有寄出去的信 写一封吧，他一定反复看' : '这里没有任何信件 他还没回你，别急'));
      arr.slice().reverse().forEach(function (l) {
        var row = document.createElement('div');
        row.className = 'e11p-letter';
        row.innerHTML = '<div class="h">' + esc(l.title || '无题') + '</div>' +
          '<div class="c">' + esc(l.text) + '</div><div class="t">' + l.t + '</div>';
        list.appendChild(row);
      });
      root.querySelector('#ml-write').onclick = function () {
        var d = btnRow('<div class="e11p-dlg-t">写一封信给' + esc(hisName()) + '</div>' +
          inputRow('标题，比如「今天的月亮」', '', '信的内容…'), function (w) {
          var t = w.querySelector('[data-f=a]').value.trim();
          var c = w.querySelector('[data-f=b]').value.trim();
          if (!c) return toast('还没写内容');
          letters.out.push({ id: uid(), title: t, text: c, t: nowStr() });
          set('letters', letters);
          w.remove(); toast('寄出去了');
          refresh();
          setTimeout(function () {
            var L2 = get('letters', { out: [], in: [] });
            L2.in.push({
              id: uid(), title: '回你：' + (t || '那封信'),
              text: '字我都看完啦。' + (c.length > 30 ? '你写的每一句我都想回，' : '') + '信我收着了，别胡思乱想。',
              t: nowStr()
            });
            set('letters', L2);
            toast(hisName() + '回信了');
            if (curId === 'mail') refresh();
          }, 5000);
        }, '寄出');
      };
    }
  };

  /* 朋友圈 */
  PAGES.moments = {
    title: '朋友圈',
    render: function (root) {
      var posts = get('moments', []) || [];
      root.innerHTML =
        '<div class="e11p-moments-add"><textarea class="e11p-in" rows="3" placeholder="写下你今天的心情…"></textarea>' +
        '<div class="foot"><span class="e11p-select"><i class="fas fa-globe"></i> 公开可见</span>' +
        '<button class="e11p-btn" id="mm-post">发布</button></div></div>' +
        '<div class="e11p-feed" id="mm-feed"></div>';
      root.querySelector('#mm-post').onclick = function () {
        var t = root.querySelector('textarea').value.trim();
        if (!t) return toast('写点什么再发');
        var p = { id: uid(), text: t, t: nowStr(), likes: [], cmts: [] };
        posts.unshift(p); set('moments', posts);
        root.querySelector('textarea').value = '';
        toast('发出去了');
        refresh();
        // 他来看
        setTimeout(function () {
          var L = get('moments', []);
          var i = L.findIndex(function (x) { return x.id === p.id; });
          if (i < 0) return;
          if (Math.random() < 0.75) L[i].likes.push(hisName());
          var replies = ['看到了。', '这张好看。', '怎么又不睡觉。', '我点了赞，你看见没。', '下次一起。'];
          if (Math.random() < 0.6) L[i].cmts.push({ who: hisName(), text: replies[Math.floor(Math.random() * replies.length)] });
          set('moments', L);
          toast(hisName() + '点了赞');
          if (curId === 'moments') refresh();
        }, 4000);
      };
      var feed = root.querySelector('#mm-feed');
      if (!posts.length) feed.appendChild(emptyBox('还没有人发过动态 发一条吧，成为朋友圈的第一个'));
      posts.forEach(function (p) {
        var d = document.createElement('div');
        d.className = 'e11p-post';
        d.innerHTML = '<div class="who">我<span class="t">' + p.t + '</span></div>' +
          '<div class="c">' + esc(p.text) + '</div>' +
          '<div class="act"><span class="lk"><i class="fas fa-heart"></i> ' + (p.likes.length ? p.likes.join('、') : '') + '</span>' +
          '<button class="del"><i class="fas fa-xmark"></i></button></div>' +
          (p.cmts || []).map(function (c) {
            return '<div class="cmt"><b>' + esc(c.who) + '：</b>' + esc(c.text) + '</div>';
          }).join('');
        d.querySelector('.del').onclick = function () {
          posts = posts.filter(function (x) { return x.id !== p.id; });
          set('moments', posts); refresh();
        };
        feed.appendChild(d);
      });
    }
  };

  /* 音乐 */
  PAGES.music = listPage({
    title: '音乐',
    key: 'music',
    icon: 'fa-music',
    head: '<div class="e11p-sub">链接听歌，比如网易云的分享链接、歌曲名</div>',
    placeholder: '粘贴一首歌的链接，或者直接写歌名',
    addText: '一起听',
    empty: '还没有一起听的歌 放一首，让这一首只属于你们',
    onAdd: function (v) {
      setTimeout(function () { toast(hisName() + '：这首我也单曲循环过。'); }, 2500);
    }
  });

  /* 小说 */
  PAGES.novel = {
    title: '小说',
    render: function (root) {
      var books = get('books', []) || [];
      root.innerHTML = '<div class="e11p-pad"><button class="e11p-btn wide" id="nv-add"><i class="fas fa-plus"></i> 添加一本</button>' +
        '<div class="e11p-hint">支持粘贴 txt 链接，书名随便写</div></div><div class="e11p-list" id="nv-list"></div>';
      root.querySelector('#nv-add').onclick = function () {
        btnRow('<div class="e11p-dlg-t">加一本书</div>' + inputRow('书名', '', '正文或者 txt 链接（可空）'), function (w) {
          var n = w.querySelector('[data-f=a]').value.trim();
          if (!n) return toast('书名还没写');
          books.unshift({ id: uid(), text: n, sub: (w.querySelector('[data-f=b]').value || '').slice(0, 40), t: nowStr() });
          set('books', books); w.remove(); refresh(); toast('上架了');
        }, '添加');
      };
      var list = root.querySelector('#nv-list');
      if (!books.length) list.appendChild(emptyBox('书架还空空的 只与一人，藏书万卷，与你共读一生'));
      books.forEach(function (b, i) {
        var row = document.createElement('div');
        row.className = 'e11p-item';
        row.innerHTML = '<div class="e11p-ico"><i class="fas fa-book-open"></i></div>' +
          '<div class="e11p-main"><div class="e11p-txt">' + esc(b.text) + '</div>' +
          '<div class="e11p-time">' + (b.sub || b.t) + '</div></div>' +
          '<button class="e11p-del"><i class="fas fa-xmark"></i></button>';
        row.querySelector('.e11p-del').onclick = function () { books.splice(i, 1); set('books', books); refresh(); };
        list.appendChild(row);
      });
    }
  };

  /* 留言 */
  PAGES.message = listPage({
    title: '留言',
    key: 'messages',
    icon: 'fa-at',
    head: '<div class="e11p-card"><div class="e11p-row"><label>他的邮箱</label>' +
      '<div class="e11p-static">dreaminghuanxin@mail.com</div></div></div>',
    placeholder: '给他留一句话，他开机就能看到',
    addText: '留言',
    empty: '还没有收到留言',
    onAdd: function () {
      setTimeout(function () {
        var L = get('messages', []);
        L.unshift({ id: uid(), text: '你的留言我看到了。' + ['等我有空回你长一点。', '别老熬夜。', '嗯，我也是。'][Math.floor(Math.random() * 3)], t: nowStr() });
        set('messages', L);
        toast(hisName() + '回了一条');
        if (curId === 'message') refresh();
      }, 5000);
    }
  });

  /* 收藏 */
  PAGES.favorite = {
    title: '收藏',
    render: function (root) {
      var favs = [];
      try {
        if (typeof messages !== 'undefined' && Array.isArray(messages)) {
          favs = messages.filter(function (m) { return m.favorited; });
        }
      } catch (e) {}
      root.innerHTML = '<div class="e11p-pad"><div class="e11p-sub">点消息旁边的 ☆ 星标就会收到这里</div></div>';
      var list = document.createElement('div');
      list.className = 'e11p-list';
      if (!favs.length) list.appendChild(emptyBox('收藏夹空如也 点击消息旁的 ☆ 星标即可收藏'));
      favs.slice(0, 50).forEach(function (m) {
        var d = document.createElement('div');
        d.className = 'e11p-item';
        d.innerHTML = '<div class="e11p-main"><div class="e11p-txt">' + esc((m.text || '').slice(0, 80)) + '</div>' +
          '<div class="e11p-time">' + (m.sender === 'me' ? '我' : hisName()) + '</div></div>';
        list.appendChild(d);
      });
      root.appendChild(list);
    }
  };

  /* 他的天气 */
  PAGES.weather = {
    title: '他的天气',
    render: function (root) {
      var off = parseFloat(get('partnerTzOffset', 6)) || 6;
      var d = new Date(Date.now() + off * 3600 * 1000);
      var h = d.getHours();
      var list = [
        { t: '晴', i: 'fa-sun', c: '#e0b96a' },
        { t: '多云', i: 'fa-cloud', c: '#a8b6c6' },
        { t: '小雨', i: 'fa-cloud-rain', c: '#8fa8c4' },
        { t: '阴', i: 'fa-cloud', c: '#9aa0a6' }
      ];
      var seed = d.getDate() + d.getMonth() * 31;
      var w = list[seed % list.length];
      var temp = 8 + (seed % 12);
      root.innerHTML = '<div class="e11p-card center">' +
        '<div class="e11p-weather-ico" style="color:' + w.c + '"><i class="fas ' + w.i + '"></i></div>' +
        '<div class="e11p-weather-t">' + w.t + ' ' + temp + '°</div>' +
        '<div class="e11p-sub">他那边的天气，此刻 ' + String(h).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + '</div>' +
        '<div class="e11p-hint">' + (h < 7 ? '这个点还在睡，外面冷。' : h > 22 ? '夜里凉，他会开窗吗。' : '记得让他带件外套。') + '</div>' +
        '</div>';
    }
  };

  /* 经期 */
  PAGES.period = {
    title: '经期',
    render: function (root) {
      var p = get('period', { last: '', cycle: 28 });
      root.innerHTML = '<div class="e11p-card">' +
        '<div class="e11p-row"><label>上次来的日子</label><input type="date" class="e11p-in" id="pd-last" value="' + (p.last || '') + '"></div>' +
        '<div class="e11p-row"><label>周期（天）</label><input type="number" class="e11p-in" id="pd-cycle" value="' + p.cycle + '"></div>' +
        '<button class="e11p-btn wide" id="pd-save">保存</button></div>' +
        '<div class="e11p-card center" id="pd-info"></div>';
      root.querySelector('#pd-save').onclick = function () {
        p.last = root.querySelector('#pd-last').value;
        p.cycle = parseInt(root.querySelector('#pd-cycle').value, 10) || 28;
        set('period', p);
        toast('记好了');
        render2();
      };
      function render2() {
        var box = root.querySelector('#pd-info');
        if (!p.last) { box.innerHTML = '<div class="e11p-sub">填个日子，我帮你算下次</div>'; return; }
        var last = new Date(p.last + 'T00:00:00');
        var next = new Date(last.getTime() + p.cycle * 86400000);
        var now = new Date();
        var left = Math.ceil((next - now) / 86400000);
        box.innerHTML = '<div class="e11p-days">' + (left > 0 ? left : 0) + '</div>' +
          '<div class="e11p-sub">' + (left > 0 ? '天后来' : '该来了，注意点') + '</div>' +
          '<div class="e11p-hint">有些日子，他记得比你还清楚。</div>';
      }
      render2();
    }
  };

  /* 打字机 */
  PAGES.typewriter = {
    title: '打字机',
    render: function (root) {
      var papers = get('papers', []) || [];
      root.innerHTML = '<div class="e11p-paper"><textarea id="tw-in" placeholder="打一行字，咔哒咔哒…"></textarea></div>' +
        '<div class="e11p-pad"><button class="e11p-btn wide" id="tw-go"><i class="fas fa-print"></i> 打印这张</button></div>' +
        '<div class="e11p-list" id="tw-list"></div>';
      var list = root.querySelector('#tw-list');
      function draw() {
        list.innerHTML = '';
        if (!papers.length) { list.appendChild(emptyBox('还没有打印过东西')); return; }
        papers.slice(0, 30).forEach(function (p) {
          var d = document.createElement('div');
          d.className = 'e11p-strip';
          d.innerHTML = '<pre>' + esc(p.text) + '</pre><div class="t">' + p.t + '</div>';
          list.appendChild(d);
        });
      }
      root.querySelector('#tw-go').onclick = function () {
        var v = root.querySelector('#tw-in').value.trim();
        if (!v) return toast('纸是空的');
        papers.unshift({ id: uid(), text: v, t: nowStr() });
        set('papers', papers);
        root.querySelector('#tw-in').value = '';
        toast('哒——哒——咔');
        draw();
      };
      draw();
    }
  };

  /* 问卷 */
  PAGES.survey = {
    title: '问卷库',
    render: function (root) {
      var qs = get('surveys', null);
      if (!qs) {
        qs = [
          { id: uid(), name: '日常小调查', n: 4 },
          { id: uid(), name: '恋爱问卷', n: 3 }
        ];
        set('surveys', qs);
      }
      root.innerHTML = '<div class="e11p-pad"><div class="e11p-sub">点 + 新建问卷，把想问的都写进去</div></div>' +
        '<div class="e11p-list" id="sv-list"></div>' +
        '<div class="e11p-pad"><button class="e11p-btn wide" id="sv-add"><i class="fas fa-plus"></i> 新建问卷</button></div>';
      var list = root.querySelector('#sv-list');
      qs.forEach(function (q, i) {
        var d = document.createElement('div');
        d.className = 'e11p-item';
        d.innerHTML = '<div class="e11p-ico"><i class="fas fa-clipboard-list"></i></div>' +
          '<div class="e11p-main"><div class="e11p-txt">' + esc(q.name) + '</div>' +
          '<div class="e11p-time">' + q.n + ' 题</div></div>' +
          '<button class="e11p-tag">编辑</button><button class="e11p-del"><i class="fas fa-xmark"></i></button>';
        d.querySelector('.e11p-tag').onclick = function () {
          btnRow('<div class="e11p-dlg-t">改个名字</div>' + inputRow('问卷名', q.name), function (w) {
            q.name = w.querySelector('[data-f=a]').value.trim() || q.name;
            set('surveys', qs); w.remove(); refresh();
          }, '保存');
        };
        d.querySelector('.e11p-del').onclick = function () { qs.splice(i, 1); set('surveys', qs); refresh(); };
        list.appendChild(d);
      });
      root.querySelector('#sv-add').onclick = function () {
        btnRow('<div class="e11p-dlg-t">新建问卷</div>' + inputRow('问卷名', '', '每行一道题，可以空着以后加'), function (w) {
          var n = w.querySelector('[data-f=a]').value.trim();
          if (!n) return toast('名字还没写');
          var lines = (w.querySelector('[data-f=b]').value || '').split('\n').filter(function (x) { return x.trim(); });
          qs.push({ id: uid(), name: n, n: lines.length });
          set('surveys', qs); w.remove(); refresh();
        }, '建好');
      };
    }
  };

  /* 心情手账 / 日历 */
  PAGES.calendar = {
    title: '心情手账',
    render: function (root) {
      var moods = get('moods', {}) || {};
      var now = new Date();
      var y = now.getFullYear(), m = now.getMonth();
      var first = new Date(y, m, 1).getDay();
      var days = new Date(y, m + 1, 0).getDate();
      var EMO = ['😊', '😐', '😔', '😡', '🥰', '😴'];
      var html = '<div class="e11p-pad"><div class="e11p-sub">' + y + ' 年 ' + (m + 1) + ' 月 · 点日期记一下心情</div></div>' +
        '<div class="e11p-cal"><div class="wk"><span>日</span><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span></div><div class="d" id="cal-d"></div></div>';
      root.innerHTML = html;
      var box = root.querySelector('#cal-d');
      for (var i = 0; i < first; i++) box.appendChild(document.createElement('span')).className = 'blank';
      for (var d = 1; d <= days; d++) {
        var k = y + '-' + (m + 1) + '-' + d;
        var el = document.createElement('button');
        el.className = 'day' + (d === now.getDate() ? ' today' : '');
        el.innerHTML = '<span class="n">' + d + '</span><span class="e">' + (moods[k] || '') + '</span>';
        el.onclick = (function (kk, e) {
          return function () {
            var cur = moods[kk] || '';
            var idx = EMO.indexOf(cur);
            moods[kk] = EMO[(idx + 1) % EMO.length];
            set('moods', moods);
            e.querySelector('.e').textContent = moods[kk];
          };
        })(k, el);
        box.appendChild(el);
      }
    }
  };

  /* 农场 */
  PAGES.farm = {
    title: '农场',
    render: function (root) {
      var f = get('farm', { plots: [] }) || { plots: [] };
      var titles = ['1/10 节', '2/10 节', '3/10 节', '4/10 节'];
      var html = '<div class="e11p-tabs static">' + titles.map(function (t) { return '<span>' + t + '</span>'; }).join('') + '</div>' +
        '<div class="e11p-farm" id="fm-grid"></div>' +
        '<div class="e11p-pad"><div class="e11p-sub" id="fm-tip">播种之后，看着它慢慢长</div>' +
        '<button class="e11p-btn wide" id="fm-sow">播种（免费）</button></div>';
      root.innerHTML = html;
      var grid = root.querySelector('#fm-grid');
      function draw() {
        grid.innerHTML = '';
        for (var i = 0; i < 9; i++) {
          var p = f.plots[i];
          var cell = document.createElement('div');
          cell.className = 'plot' + (p ? ' has' : '');
          var st = '';
          if (p) {
            var age = Math.floor((Date.now() - p.t) / 86400000);
            st = age >= 5 ? '🌾' : ['🌱', '🌿', '🌿', '🍃'][Math.min(3, age)];
          }
          cell.innerHTML = '<span>' + (st || '') + '</span>';
          cell.onclick = (function (idx) {
            return function () {
              var q = f.plots[idx];
              if (!q) return toast('这块地空着，点下面播种');
              var age = Math.floor((Date.now() - q.t) / 86400000);
              if (age >= 5) {
                f.plots.splice(idx, 1); set('farm', f); draw();
                toast('收获了！他会不会想吃。');
              } else toast('还要 ' + (5 - age) + ' 天');
            };
          })(i);
          grid.appendChild(cell);
        }
      }
      root.querySelector('#fm-sow').onclick = function () {
        if (f.plots.length >= 9) return toast('地都种满了');
        f.plots.push({ t: Date.now() }); set('farm', f); draw();
        toast('种下去了');
      };
      draw();
    }
  };

  /* 商城 */
  PAGES.shop = {
    title: '商城',
    render: function (root) {
      var wallet = get('wallet', { mine: 4587.72, his: 9627.00, log: [] });
      var GOODS = [
        { n: '奶茶', p: 18, e: '🧋' }, { n: '小蛋糕', p: 9, e: '🍰' },
        { n: '玫瑰', p: 128, e: '🌹' }, { n: '围巾', p: 49, e: '🧣' },
        { n: '口红', p: 299, e: '💄' }, { n: '项链', p: 599, e: '📿' },
        { n: '香水', p: 399, e: '🧴' }, { n: '耳机', p: 899, e: '🎧' },
        { n: '杯子', p: 86, e: '☕' }, { n: '手机', p: 4999, e: '📱' }
      ];
      root.innerHTML = '<div class="e11p-pad"><div class="e11p-wallet"><span>我的余额</span><b>¥' + wallet.mine.toFixed(2) + '</b></div></div>' +
        '<div class="e11p-grid goods" id="sp-grid"></div>';
      var g = root.querySelector('#sp-grid');
      GOODS.forEach(function (it) {
        var d = document.createElement('button');
        d.className = 'good';
        d.innerHTML = '<div class="e">' + it.e + '</div><div class="n">' + it.n + '</div><div class="p">¥' + it.p.toFixed(2) + '</div>';
        d.onclick = function () {
          if (wallet.mine < it.p) return toast('钱不够啦宝宝');
          btnRow('<div class="e11p-dlg-t">买「' + it.n + '」送给' + esc(hisName()) + '？</div>' +
            '<div class="e11p-sub">花 ¥' + it.p.toFixed(2) + '，他收到会放进"宝贝"里</div>', function (w) {
            wallet.mine -= it.p;
            wallet.log.push({ t: nowStr(), txt: '买「' + it.n + '」' });
            set('wallet', wallet);
            var tr = get('treasures', []) || [];
            tr.unshift({ id: uid(), text: it.e + ' ' + it.n + '（你送的）', t: nowStr() });
            set('treasures', tr);
            w.remove();
            toast(hisName() + '：' + ['谢谢宝宝。', '我收好了。', '太好看了，我天天用。'][Math.floor(Math.random() * 3)]);
            refresh();
          }, '买给他');
        };
        g.appendChild(d);
      });
    }
  };

  /* 游戏 */
  PAGES.game = {
    title: '游戏',
    render: function (root) {
      var GAMES = [
        { n: '五子棋', d: '一局定胜负，胜者可以先要一个愿望', e: '⚫' },
        { n: '井字棋', d: '一起下一盘，谁先连成三个就赢', e: '⭕' },
        { n: '一起看图', d: '看同一张图，猜他在想什么', e: '🖼' },
        { n: '贪吃蛇', d: '两个人的蛇，谁先撞墙', e: '🐍' },
        { n: '叠叠乐', d: '一块一块往上叠，倒了算输', e: '🧱' },
        { n: '乒乓对决', d: '把球打回去，别掉地上', e: '🏓' }
      ];
      root.innerHTML = '<div class="e11p-list" id="gm-list"></div>';
      var list = root.querySelector('#gm-list');
      GAMES.forEach(function (gm) {
        var d = document.createElement('button');
        d.className = 'e11p-item';
        d.innerHTML = '<div class="e11p-ico" style="font-size:18px">' + gm.e + '</div>' +
          '<div class="e11p-main"><div class="e11p-txt">' + gm.n + '</div><div class="e11p-time">' + gm.d + '</div></div>' +
          '<i class="fas fa-chevron-right" style="opacity:.35;font-size:11px"></i>';
        d.onclick = function () {
          if (gm.n === '井字棋') return openTicTacToe();
          toast('「' + gm.n + '」还在做，很快');
        };
        list.appendChild(d);
      });

      function openTicTacToe() {
        var mask2 = document.createElement('div');
        mask2.className = 'e11p-mask on';
        mask2.innerHTML = '<div class="e11p-panel"><div class="e11p-head"><span class="e11p-ttl">井字棋</span>' +
          '<button class="e11p-x"><i class="fas fa-xmark"></i></button></div>' +
          '<div class="e11p-body"><div class="e11p-sub center">你 ✕ 先手，' + esc(hisName()) + ' 是 ○</div>' +
          '<div class="ttt" id="ttt"></div><div class="e11p-sub center" id="ttt-st">轮到你</div></div></div>';
        document.body.appendChild(mask2);
        var b = ['', '', '', '', '', '', '', '', ''];
        var over = false;
        var grid = mask2.querySelector('#ttt');
        var st = mask2.querySelector('#ttt-st');
        mask2.querySelector('.e11p-x').onclick = function () { mask2.remove(); };
        function winner() {
          var L = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
          for (var i = 0; i < L.length; i++) {
            var a = L[i];
            if (b[a[0]] && b[a[0]] === b[a[1]] && b[a[1]] === b[a[2]]) return b[a[0]];
          }
          return b.indexOf('') < 0 ? 'draw' : '';
        }
        function draw() {
          grid.innerHTML = '';
          b.forEach(function (v, i) {
            var c = document.createElement('button');
            c.className = 'cell' + (v ? ' ' + (v === 'X' ? 'x' : 'o') : '');
            c.textContent = v === 'X' ? '✕' : v === 'O' ? '○' : '';
            c.onclick = function () { play(i); };
            grid.appendChild(c);
          });
        }
        function play(i) {
          if (over || b[i]) return;
          b[i] = 'X'; draw();
          var w = winner();
          if (w) return end(w);
          st.textContent = hisName() + ' 在想…';
          setTimeout(function () {
            var free = b.map(function (v, k) { return v ? -1 : k; }).filter(function (k) { return k >= 0; });
            // 简单：先堵，再随便下
            var pick = -1;
            var L = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
            for (var j = 0; j < L.length; j++) {
              var a = L[j];
              var xs = a.filter(function (k) { return b[k] === 'X'; }).length;
              var os = a.filter(function (k) { return b[k] === 'O'; }).length;
              if (xs === 2 && os === 0) { pick = a.find(function (k) { return !b[k]; }); break; }
            }
            if (pick < 0) {
              for (var j2 = 0; j2 < L.length; j2++) {
                var a2 = L[j2];
                var xs2 = a2.filter(function (k) { return b[k] === 'X'; }).length;
                if (a2.filter(function (k) { return b[k] === 'O'; }).length === 2 && xs2 === 0) {
                  pick = a2.find(function (k) { return !b[k]; }); break;
                }
              }
            }
            if (pick < 0) pick = free[Math.floor(Math.random() * free.length)];
            b[pick] = 'O'; draw();
            var w2 = winner();
            if (w2) end(w2); else st.textContent = '轮到你';
          }, 700);
        }
        function end(w) {
          over = true;
          if (w === 'X') st.textContent = '你赢了！可以要一个愿望';
          else if (w === 'O') st.textContent = hisName() + '赢了，他说：让你一局。';
          else st.textContent = '平局，再来一局？';
        }
        draw();
      }
    }
  };


  /* 摸鱼 */
  PAGES.fish = {
    title: '摸鱼',
    render: function (root) {
      var f = get('fish', { start: Date.now(), total: 0 }) || { start: Date.now(), total: 0 };
      root.innerHTML = '<div class="e11p-fish">' +
        '<div class="big">🐟</div>' +
        '<div class="mm" id="fs-mm">0 分钟</div>' +
        '<div class="e11p-sub">你已经摸了这么久<br>放心，' + esc(hisName()) + '看着呢</div>' +
        '<div class="e11p-hint" id="fs-tip">别急，慢慢来</div></div>' +
        '<div class="e11p-pad"><button class="e11p-btn wide" id="fs-reset">重新开始计时</button></div>';
      var start = f.start;
      var TIPS = ['他刚才看了你一眼。', '这不算偷懒，算活着。', '老板路过的话就把手机翻过来。', '再摸五分钟就干活（第 6 次说）。'];
      function tick() {
        var mm = Math.floor((Date.now() - start) / 60000);
        var el = root.querySelector('#fs-mm');
        if (!el) return;
        el.textContent = mm + ' 分钟';
        var tp = root.querySelector('#fs-tip');
        if (tp && mm > 0) tp.textContent = TIPS[mm % TIPS.length];
      }
      tick();
      var tm = setInterval(tick, 10000);
      root.querySelector('#fs-reset').onclick = function () { start = Date.now(); set('fish', { start: start }); tick(); toast('重新开始摸'); };
      // 面板关闭时清掉
      var obs = setInterval(function () {
        if (!document.body.contains(root)) { clearInterval(tm); clearInterval(obs); }
      }, 3000);
    }
  };


  /* 概率（复用 modules 里的渲染，套统一面板） */
  PAGES.probs = {
    title: '概率',
    render: function (root) {
      if (typeof window._e11RenderProbs === 'function') {
        window._e11RenderProbs(root);
      } else {
        root.appendChild(emptyBox('概率还在加载，等一下下'));
      }
    }
  };

  /* 账号/设置（保留原入口） */
  window.E11Pages = { open: open, close: close, has: function (id) { return !!PAGES[id]; } };

  /* 把首页按钮接到这里 */
  var _oldHomeAct = window._e11NavAct;
  window._e11NavAct = function (act) {
    if (PAGES[act]) { if (window._e11HomeHide) window._e11HomeHide(); setTimeout(function () { open(act); }, 260); return true; }
    return false;
  };
})();
