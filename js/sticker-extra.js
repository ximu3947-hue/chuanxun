/* 表情库补充：除了传图片，还能粘贴图片链接、导入 .txt / 表情包 .json
   支持选择「导给我」还是「导给哥（对方）」 */
(function () {
  'use strict';

  /* ============ 数据源 ============ */
  function getLib(isPartner) {
    try {
      if (isPartner) {
        if (typeof stickerLibrary !== 'undefined' && Array.isArray(stickerLibrary)) return stickerLibrary;
        if (!Array.isArray(window.stickerLibrary)) window.stickerLibrary = [];
        return window.stickerLibrary;
      }
      if (typeof myStickerLibrary !== 'undefined' && Array.isArray(myStickerLibrary)) return myStickerLibrary;
      if (!Array.isArray(window.myStickerLibrary)) window.myStickerLibrary = [];
      return window.myStickerLibrary;
    } catch (e) {
      return [];
    }
  }

  function save(isPartner) {
    var key = isPartner ? 'stickerLibrary' : 'myStickerLibrary';
    try {
      if (typeof throttledSaveData === 'function') throttledSaveData();
      else if (typeof window.throttledSaveData === 'function') window.throttledSaveData();
    } catch (e) {}
    try {
      if (window.localforage && typeof getStorageKey === 'function') {
        window.localforage.setItem(getStorageKey(key), getLib(isPartner));
      }
    } catch (e) {}
  }

  /* 表情面板的渲染函数在闭包里，只能点 tab 触发重绘 */
  function refresh(isPartner) {
    var tab = isPartner ? 'partner-sticker' : 'my-sticker';
    try {
      var btn = document.querySelector('#user-sticker-picker .combo-tab-btn[data-tab="' + tab + '"]');
      if (btn) { btn.click(); }
    } catch (e) {}
    /* 管理页（回复库 → 表情库）也同步重绘，否则导完还是一片空白 */
    try {
      if (typeof renderReplyLibrary === 'function') renderReplyLibrary();
    } catch (e) {}
  }

  /* ============ 链接识别 ============ */
  var IMG_EXT = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'avif'].join('|');
  var IMG_TAIL = '\\.(?:' + IMG_EXT + ')(?:\\?[^\\s]*)?';

  function splitUrls(text) {
    var src = String(text || '').replace(/\uFEFF/g, '').replace(/\r\n?/g, '\n');
    var out = [], seen = {}, m;

    function push(u) {
      u = String(u || '').trim().replace(/[),，;；。、'"+\]\}】）》»"'`]+$/g, '');
      if (!u || seen[u]) return;
      seen[u] = 1;
      out.push(u);
    }

    var reData = /data:image\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+/gi;
    while ((m = reData.exec(src))) push(m[0]);

    var reHttp = /https?:\/\/[^\s,;，；、|"'<>《》【】（）()\[\]{}]+/gi;
    while ((m = reHttp.exec(src))) push(m[0]);

    var reBare = new RegExp('(?:^|[\\s,;，；、|"\'<>《》【】（）()\\[\\]{}])((?:[a-z0-9-]+\\.)+[a-z]{2,}\\/[^\\s,;，；、|"\'<>《》【】（）()\\[\\]{}]*' + IMG_TAIL + ')', 'gi');
    while ((m = reBare.exec(src))) push('https://' + m[1]);

    return out;
  }

  /* 从各种图片包 JSON 里抽出所有图片地址 */
  function parseStickerJSON(obj) {
    var out = [];
    function pickArr(arr) {
      arr.forEach(function (v) {
        if (typeof v === 'string') { if (v) out.push(v); }
        else if (v && typeof v === 'object') {
          var s = v.url || v.src || v.data || v.value || v.image || v.dataUrl || v.base64;
          if (typeof s === 'string' && s) out.push(s);
        }
      });
    }
    if (Array.isArray(obj)) { pickArr(obj); return out; }
    if (!obj || typeof obj !== 'object') return out;
    var known = ['stickers', 'myStickerLibrary', 'stickerLibrary', 'list', 'items', 'data', 'images', 'stickersList'];
    for (var i = 0; i < known.length; i++) {
      if (Array.isArray(obj[known[i]])) { pickArr(obj[known[i]]); if (out.length) return out; }
    }
    var vals = Object.keys(obj).map(function (k) { return obj[k]; });
    if (vals.length && vals.every(function (v) { return Array.isArray(v); })) {
      vals.forEach(pickArr);
    }
    return out;
  }

  /* 自动识别编码读文本（手机导出的 txt 有时是 UTF-16） */
  function readTextAuto(file, cb) {
    var r = new FileReader();
    r.onload = function () {
      try {
        var buf = r.result;
        var u8 = new Uint8Array(buf);
        var txt;
        if (u8.length > 1 && u8[0] === 0xFF && u8[1] === 0xFE) {
          txt = new TextDecoder('utf-16le').decode(buf);
        } else if (u8.length > 1 && u8[0] === 0xFE && u8[1] === 0xFF) {
          txt = new TextDecoder('utf-16be').decode(buf);
        } else {
          txt = new TextDecoder('utf-8').decode(buf);
        }
        cb(null, txt);
      } catch (e) { cb(e); }
    };
    r.onerror = function () { cb(new Error('文件读取失败')); };
    r.readAsArrayBuffer(file);
  }

  /* ============ 图片压缩 ============ */
  function loadImg(src) {
    return new Promise(function (res, rej) {
      var i = new Image();
      i.onload = function () { res(i); };
      i.onerror = function () { rej(new Error('load fail')); };
      i.src = src;
    });
  }

  function shrinkOne(src, maxW, quality) {
    if (!/^data:image\//i.test(src)) return Promise.resolve(src);
    if (/^data:image\/gif/i.test(src)) return Promise.resolve(src);
    return loadImg(src).then(function (img) {
      var w = img.naturalWidth || img.width;
      var h = img.naturalHeight || img.height;
      if (!w || !h) return src;
      if (w <= maxW && src.length < 30000) return src;
      if (w > maxW) { h = Math.round(h * maxW / w); w = maxW; }
      var c = document.createElement('canvas');
      c.width = w; c.height = h;
      var ctx = c.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      var isPng = /^data:image\/png/i.test(src);
      var out = isPng ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', quality || 0.78);
      return out.length < src.length ? out : src;
    }).catch(function () { return src; });
  }

  /* ============ 写入 ============ */
  function addUrls(urls, isPartner, done) {
    var arr = getLib(isPartner);
    var have = {};
    arr.forEach(function (s) { have[s] = 1; });
    var added = 0;
    urls.forEach(function (u) {
      if (!u || have[u]) return;
      have[u] = 1;
      arr.push(u);
      added++;
    });
    if (added) { save(isPartner); refresh(isPartner); }
    if (done) done(added);
    return added;
  }

  function importMany(urls, isPartner, done) {
    var arr = getLib(isPartner);
    var have = {};
    arr.forEach(function (s) { have[s] = 1; });
    var added = 0, i = 0, total = urls.length;
    if (!total) { done(0, 0); return; }
    toast('开始处理 ' + total + ' 张，稍等一下…', 'info');
    function step() {
      if (i >= total) {
        if (added) { save(isPartner); refresh(isPartner); }
        done(added, total);
        return;
      }
      var u = urls[i++];
      if (!u || have[u]) { setTimeout(step, 0); return; }
      shrinkOne(u, 240, 0.78).then(function (small) {
        if (!have[small]) { have[small] = 1; arr.push(small); added++; }
        if (i % 40 === 0) toast('处理中 ' + i + '/' + total, 'info');
        setTimeout(step, 0);
      });
    }
    step();
  }

  function toast(msg, type) {
    try {
      if (typeof showNotification === 'function') return showNotification(msg, type || 'success');
    } catch (e) {}
    console.log(msg);
  }

  /* ============ 菜单 ============ */
  var target = 'my'; /* 'my' | 'partner' */
  var mask = null;

  function closeMenu() {
    if (mask && mask.parentNode) mask.parentNode.removeChild(mask);
    mask = null;
  }

  function askUrls(who) {
    var isP = who === 'partner';
    var v = window.prompt('把图片链接粘进来（一行一个，空格隔开也行）：\n' + (isP ? '→ 会加到「哥」的表情库' : '→ 会加到「我」的表情库'), '');
    if (!v) return;
    var urls = splitUrls(v);
    if (!urls.length) return toast('没认出链接，要 http 或 https 开头的', 'error');
    var n = addUrls(urls, isP);
    toast(n ? '✓ ' + (isP ? '哥' : '我') + '的表情 +' + n : '这些链接已经在库里了', n ? 'success' : 'warning');
  }

  function pickFile(who) {
    var isP = who === 'partner';
    var inp = document.getElementById('my-sticker-txt-input');
    if (!inp) {
      inp = document.createElement('input');
      inp.type = 'file';
      inp.id = 'my-sticker-txt-input';
      inp.style.display = 'none';
      document.body.appendChild(inp);
      inp.addEventListener('change', function (e) {
        var f = e.target.files && e.target.files[0];
        var toPartner = inp.__toPartner === true;
        inp.value = '';
        if (!f) return;
        readTextAuto(f, function (err, text) {
          if (err) return toast('文件读取失败', 'error');
          var t = String(text || '').trim();
          var urls = [];
          if (t.charAt(0) === '{' || t.charAt(0) === '[') {
            try { urls = parseStickerJSON(JSON.parse(t)); } catch (e2) { urls = []; }
          }
          if (!urls.length) urls = splitUrls(text);
          if (!urls.length) {
            var head = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 46);
            toast('文件里没找到图片地址' + (head ? '，开头是：「' + head + '」' : '（文件是空的）'), 'error');
            return;
          }
          importMany(urls, toPartner, function (n) {
            toast(n ? '✓ ' + (toPartner ? '哥' : '我') + '的表情 +' + n : '这些表情都已经在库里了', n ? 'success' : 'warning');
          });
        });
      });
    }
    inp.accept = '.txt,.text,.csv,.json,text/plain,application/json';
    inp.__toPartner = isP;
    inp.click();
  }

  function segStyle(on) {
    return 'flex:1;padding:9px 0;border:none;border-radius:9px;cursor:pointer;font-size:13px;font-family:inherit;' +
      (on ? 'background:#fff;color:var(--text-primary,#222);font-weight:700;box-shadow:0 1px 4px rgba(0,0,0,0.12);'
          : 'background:transparent;color:var(--text-secondary,#999);');
  }

  function openMenu(defaultTarget) {
    closeMenu();
    target = defaultTarget === 'partner' ? 'partner' : 'my';

    mask = document.createElement('div');
    mask.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.42);z-index:99999;display:flex;align-items:flex-end;justify-content:center;';
    mask.addEventListener('click', function (e) { if (e.target === mask) closeMenu(); });

    var sheet = document.createElement('div');
    sheet.style.cssText = 'width:100%;max-width:520px;background:var(--card-bg,#fff);border-radius:18px 18px 0 0;padding:10px 12px 22px;box-sizing:border-box;font-family:inherit;';

    var title = document.createElement('div');
    title.textContent = '添加表情';
    title.style.cssText = 'text-align:center;font-size:12.5px;color:var(--text-secondary);padding:8px 0 10px;';
    sheet.appendChild(title);

    var seg = document.createElement('div');
    seg.style.cssText = 'display:flex;gap:8px;margin:0 2px 10px;background:var(--secondary-bg,#f5f5f5);border-radius:12px;padding:4px;';
    var btnMy = document.createElement('button');
    var btnPa = document.createElement('button');
    btnMy.type = 'button'; btnMy.textContent = '🙋 导给我';
    btnPa.type = 'button'; btnPa.textContent = '💛 导给哥';
    function paint() {
      btnMy.style.cssText = segStyle(target === 'my');
      btnPa.style.cssText = segStyle(target === 'partner');
    }
    btnMy.addEventListener('click', function () { target = 'my'; paint(); });
    btnPa.addEventListener('click', function () { target = 'partner'; paint(); });
    paint();
    seg.appendChild(btnMy);
    seg.appendChild(btnPa);
    sheet.appendChild(seg);

    function mkBtn(icon, text, sub, fn) {
      var b = document.createElement('button');
      b.type = 'button';
      b.style.cssText = 'display:flex;align-items:center;gap:10px;width:100%;padding:14px 12px;margin-bottom:8px;border:none;border-radius:12px;background:var(--secondary-bg,#f5f5f5);color:var(--text-primary,#222);font-size:14px;cursor:pointer;text-align:left;font-family:inherit;';
      b.innerHTML = '<span style="width:22px;text-align:center;font-size:16px;">' + icon + '</span>' +
        '<span style="flex:1;"><span style="display:block;">' + text + '</span>' +
        (sub ? '<span style="display:block;font-size:11px;color:var(--text-secondary,#999);margin-top:2px;">' + sub + '</span>' : '') + '</span>';
      b.addEventListener('click', function () {
        var who = target;
        closeMenu();
        setTimeout(function () { fn(who); }, 60);
      });
      return b;
    }

    sheet.appendChild(mkBtn('🖼', '从相册选图片', '一次可以选多张', function (who) {
      var inp = document.getElementById(who === 'partner' ? 'sticker-file-input' : 'my-sticker-quick-upload');
      if (inp) inp.click();
    }));
    sheet.appendChild(mkBtn('🔗', '粘贴图片链接', '一行一个，空格隔开也行', askUrls));
    sheet.appendChild(mkBtn('📦', '导入 .txt / .json', '链接文本，或表情包 json', pickFile));

    var cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.textContent = '取消';
    cancel.style.cssText = 'width:100%;padding:13px;border:none;border-radius:12px;background:transparent;color:var(--text-secondary,#888);font-size:14px;cursor:pointer;font-family:inherit;';
    cancel.addEventListener('click', closeMenu);
    sheet.appendChild(cancel);

    mask.appendChild(sheet);
    document.body.appendChild(mask);
  }

  function bind() {
    var btn = document.getElementById('sticker-add-btn');
    if (!btn || btn.__e11ExtraBound) return;
    btn.__e11ExtraBound = 1;
    btn.onclick = function (e) {
      if (e) { e.preventDefault(); e.stopPropagation(); }
      var active = document.querySelector('#user-sticker-picker .combo-tab-btn.active');
      var isPartnerTab = !!(active && active.dataset && active.dataset.tab === 'partner-sticker');
      openMenu(isPartnerTab ? 'partner' : 'my');
    };
  }

  /* 表情库管理页（齿轮进入）里的「导入 / 添加」也接管 */
  function inStickerTab() {
    try {
      var el = document.querySelector('#custom-replies-modal .reply-tab-btn.active');
      if (el && el.dataset && el.dataset.id === 'stickers') return true;
      if (typeof currentSubTab !== 'undefined' && currentSubTab === 'stickers') return true;
    } catch (e) {}
    return false;
  }

  document.addEventListener('click', function (e) {
    if (!inStickerTab()) return;
    var t = e.target && e.target.closest ? e.target.closest('#tb-import-btn, #add-custom-reply') : null;
    if (!t) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    /* 管理页的「表情库」tab 管的就是对方的库，默认导给哥 */
    openMenu('partner');
  }, true);

  window.e11AddStickerMenu = openMenu;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
  setInterval(bind, 1200);
})();
