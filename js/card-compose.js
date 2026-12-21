/* 拼字卡：把多张字卡接成一句话发出去 */
(function () {
    'use strict';

    var PARTS = [];
    var withSpace = false;
    var activeGroup = null;
    var keyword = '';
    var MINN = 1, MAXN = 5;              // 每次最少/最多拼几张
    try {
        var lm = JSON.parse(localStorage.getItem('CHAT_APP_V3_cc_limits') || '{}');
        if (typeof lm.min === 'number' && lm.min >= 1) MINN = lm.min;
        if (typeof lm.max === 'number' && lm.max >= 1) MAXN = lm.max;
    } catch (e) {}
    var MAX_SHOW = 300;

    function el(id) { return document.getElementById(id); }
    function getReplies() {
        try { return (typeof customReplies !== 'undefined' && Array.isArray(customReplies)) ? customReplies : (window._customReplies || []); }
        catch (e) { return window._customReplies || []; }
    }
    function getGroups() {
        var g = window.customReplyGroups;
        return Array.isArray(g) ? g : [];
    }

    /* ---------- 样式 ---------- */
    function injectCSS() {
        if (el('cc-style')) return;
        var s = document.createElement('style');
        s.id = 'cc-style';
        s.textContent = [
            '#cc-mask{position:fixed;inset:0;z-index:99998;background:rgba(0,0,0,.45);backdrop-filter:blur(6px);display:flex;align-items:flex-end;justify-content:center;animation:cc-fade .2s ease}',
            '@keyframes cc-fade{from{opacity:0}to{opacity:1}}',
            '@keyframes cc-up{from{transform:translateY(100%)}to{transform:translateY(0)}}',
            '#cc-sheet{width:100%;max-width:560px;max-height:86vh;background:var(--secondary-bg,#fff);border-radius:22px 22px 0 0;display:flex;flex-direction:column;animation:cc-up .26s cubic-bezier(.22,1,.36,1);box-shadow:0 -10px 40px rgba(0,0,0,.18);overflow:hidden}',
            '#cc-head{display:flex;align-items:center;gap:10px;padding:14px 16px 10px;flex-shrink:0}',
            '#cc-head .t{font-size:16px;font-weight:800;color:var(--text-primary,#333);letter-spacing:1px}',
            '#cc-head .n{font-size:11px;color:var(--text-secondary,#999);padding:2px 8px;border-radius:10px;background:rgba(var(--accent-color-rgb,180,140,100),.12);color:var(--accent-color,#b48c64)}',
            '#cc-close{margin-left:auto;width:30px;height:30px;border:0;border-radius:50%;background:rgba(0,0,0,.05);color:var(--text-secondary,#999);font-size:15px;cursor:pointer}',
            '#cc-search{padding:0 16px 8px;flex-shrink:0}',
            '#cc-search input{width:100%;box-sizing:border-box;padding:10px 12px;border-radius:12px;border:1.5px solid var(--border-color,#eee);background:var(--primary-bg,#fafafa);font-size:13px;color:var(--text-primary,#333);font-family:inherit;outline:none}',
            '#cc-chips{display:flex;gap:8px;overflow-x:auto;padding:2px 16px 10px;flex-shrink:0;-webkit-overflow-scrolling:touch}',
            '#cc-chips::-webkit-scrollbar{display:none}',
            '.cc-chip{flex-shrink:0;padding:6px 12px;border-radius:14px;border:1.5px solid var(--border-color,#eee);background:var(--secondary-bg,#fff);color:var(--text-secondary,#888);font-size:12px;cursor:pointer;white-space:nowrap;font-family:inherit}',
            '.cc-chip.on{border-color:var(--accent-color,#b48c64);color:var(--accent-color,#b48c64);background:rgba(var(--accent-color-rgb,180,140,100),.1);font-weight:700}',
            '#cc-list{flex:1;overflow-y:auto;padding:0 12px 8px;-webkit-overflow-scrolling:touch}',
            '.cc-item{display:flex;align-items:center;gap:8px;padding:10px 12px;margin-bottom:6px;border-radius:12px;background:var(--primary-bg,#fafafa);border:1.5px solid transparent;color:var(--text-primary,#333);font-size:13px;line-height:1.5;cursor:pointer;word-break:break-all}',
            '.cc-item:active{border-color:var(--accent-color,#b48c64);background:rgba(var(--accent-color-rgb,180,140,100),.08)}',
            '.cc-item .add{margin-left:auto;flex-shrink:0;color:var(--accent-color,#b48c64);font-size:15px}',
            '.cc-empty{padding:40px 20px;text-align:center;color:var(--text-secondary,#aaa);font-size:13px}',
            '#cc-bar{flex-shrink:0;border-top:1px solid var(--border-color,#eee);background:var(--secondary-bg,#fff);padding:8px 12px calc(10px + env(safe-area-inset-bottom,0))}',
            '#cc-parts{display:flex;gap:6px;overflow-x:auto;padding:2px 0 8px;min-height:38px;align-items:center;-webkit-overflow-scrolling:touch}',
            '#cc-parts::-webkit-scrollbar{display:none}',
            '.cc-part{flex-shrink:0;display:flex;align-items:center;gap:5px;padding:6px 6px 6px 10px;border-radius:12px;background:rgba(var(--accent-color-rgb,180,140,100),.1);color:var(--text-primary,#333);font-size:12px;max-width:230px}',
            '.cc-part span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
            '.cc-part button{border:0;background:rgba(0,0,0,.06);color:var(--text-secondary,#888);width:18px;height:18px;border-radius:50%;font-size:11px;line-height:1;cursor:pointer;flex-shrink:0}',
            '.cc-hint{color:var(--text-secondary,#aaa);font-size:12px;padding:8px 2px}',
            '#cc-actions{display:flex;gap:8px;align-items:center}',
            '.cc-btn{border:0;border-radius:12px;padding:11px 16px;font-size:13px;font-family:inherit;cursor:pointer;font-weight:700}',
            '.cc-btn.ghost{background:var(--primary-bg,#f5f5f5);color:var(--text-secondary,#888)}',
            '.cc-btn.main{flex:1;background:var(--accent-color,#b48c64);color:#fff}',
            '.cc-btn:disabled{opacity:.45}',
            '#cc-space{display:flex;align-items:center;gap:5px;font-size:11px;color:var(--text-secondary,#999);flex-shrink:0}',
            '#cc-space input{transform:scale(.9)}',
            '#cc-limit{display:flex;align-items:center;gap:6px;padding:0 0 8px;font-size:11px;color:var(--text-secondary,#999)}',
            '#cc-limit b{color:var(--accent-color,#b48c64);font-size:12px}',
            '.cc-step{width:22px;height:22px;border-radius:50%;border:1.5px solid var(--border-color,#e5e5e5);background:var(--secondary-bg,#fff);color:var(--text-secondary,#888);font-size:13px;line-height:1;cursor:pointer;padding:0}',
            '.cc-step:disabled{opacity:.35}',
            '#card-compose-btn.on{background:var(--accent-color,#b48c64)!important;color:#fff!important}'
        ].join('');
        document.head.appendChild(s);
    }

    /* ---------- 面板 ---------- */
    function buildPanel() {
        if (el('cc-mask')) return;
        var mask = document.createElement('div');
        mask.id = 'cc-mask';
        mask.innerHTML = [
            '<div id="cc-sheet">',
            '  <div id="cc-head"><div class="t">拼字卡</div><div class="n" id="cc-count">0 段</div>',
            '    <button id="cc-close">✕</button></div>',
            '  <div id="cc-search"><input id="cc-q" placeholder="搜索字卡…"></div>',
            '  <div id="cc-chips"></div>',
            '  <div id="cc-list"></div>',
            '  <div id="cc-bar">',
            '    <div id="cc-limit">',
            '      <span>最少</span><button class="cc-step" id="cc-min-d">−</button><b id="cc-min-v">1</b><button class="cc-step" id="cc-min-u">+</button>',
            '      <span style="margin-left:6px;">最多</span><button class="cc-step" id="cc-max-d">−</button><b id="cc-max-v">5</b><button class="cc-step" id="cc-max-u">+</button>',
            '      <span style="margin-left:auto;color:#bbb;">张</span>',
            '    </div>',
            '    <div id="cc-parts"></div>',
            '    <div id="cc-actions">',
            '      <label id="cc-space"><input type="checkbox" id="cc-space-cb">空一格</label>',
            '      <button class="cc-btn ghost" id="cc-clear">清空</button>',
            '      <button class="cc-btn ghost" id="cc-save">存成字卡</button>',
            '      <button class="cc-btn ghost" id="cc-send-me">我来发</button>',
            '      <button class="cc-btn main" id="cc-send">让他说</button>',
            '    </div>',
            '  </div>',
            '</div>'
        ].join('');
        document.body.appendChild(mask);

        mask.addEventListener('click', function (e) { if (e.target === mask) closePanel(); });
        el('cc-close').onclick = closePanel;
        el('cc-q').addEventListener('input', function () { keyword = this.value.trim(); renderList(); });
        el('cc-space-cb').onchange = function () { withSpace = this.checked; renderParts(); };
        el('cc-save').onclick = saveAsCard;
        el('cc-min-d').onclick = function () { setLimit('min', MINN - 1); };
        el('cc-min-u').onclick = function () { setLimit('min', MINN + 1); };
        el('cc-max-d').onclick = function () { setLimit('max', MAXN - 1); };
        el('cc-max-u').onclick = function () { setLimit('max', MAXN + 1); };
        el('cc-clear').onclick = function () { PARTS = []; renderParts(); };
        el('cc-send').onclick = function () { sendNow(false); };
        el('cc-send-me').onclick = function () { sendNow(true); };
        renderChips();
        renderList();
        renderParts();
    }

    function renderChips() {
        var box = el('cc-chips');
        if (!box) return;
        var groups = getGroups().filter(function (g) { return g && g.name; });
        var html = '<button class="cc-chip' + (activeGroup === null ? ' on' : '') + '" data-g="">全部</button>';
        groups.forEach(function (g) {
            html += '<button class="cc-chip' + (activeGroup === g.name ? ' on' : '') + '" data-g="' + String(g.name).replace(/"/g, '&quot;') + '">' + g.name + '</button>';
        });
        box.innerHTML = html;
        box.querySelectorAll('.cc-chip').forEach(function (b) {
            b.onclick = function () {
                activeGroup = b.dataset.g || null;
                renderChips(); renderList();
            };
        });
    }

    function currentPool() {
        var all = getReplies();
        var g = getGroups().find(function (x) { return x.name === activeGroup; });
        var pool = (activeGroup && g) ? (g.items || []).filter(function (t) { return all.indexOf(t) >= 0; }) : all;
        if (keyword) pool = pool.filter(function (t) { return String(t).indexOf(keyword) >= 0; });
        return pool;
    }

    function renderList() {
        var box = el('cc-list');
        if (!box) return;
        var pool = currentPool();
        if (!pool.length) {
            box.innerHTML = '<div class="cc-empty">' + (getReplies().length ? '这个分组里没找到字卡' : '还没有字卡') + '</div>';
            return;
        }
        var html = '';
        pool.slice(0, MAX_SHOW).forEach(function (t, i) {
            html += '<div class="cc-item" data-i="' + i + '"><span>' + String(t).replace(/</g, '&lt;') + '</span><span class="add">＋</span></div>';
        });
        if (pool.length > MAX_SHOW) html += '<div class="cc-hint">只显示前 ' + MAX_SHOW + ' 条，用搜索缩小范围</div>';
        box.innerHTML = html;
        box.querySelectorAll('.cc-item').forEach(function (d) {
            d.onclick = function () {
                var t = pool[+d.dataset.i];
                if (t === undefined) return;
                if (PARTS.length >= MAXN) {
                    if (typeof showNotification === 'function') showNotification('最多拼 ' + MAXN + ' 张，先删一张或调高上限', 'info', 1800);
                    return;
                }
                PARTS.push(String(t));
                renderParts();
                d.style.borderColor = 'var(--accent-color,#b48c64)';
                setTimeout(function () { d.style.borderColor = 'transparent'; }, 260);
            };
        });
    }

    function renderParts() {
        var box = el('cc-parts');
        if (!box) return;
        var cnt = el('cc-count');
        if (cnt) cnt.textContent = PARTS.length + ' 段 / ' + joined().length + ' 字';
        var miv = el('cc-min-v'), mav = el('cc-max-v');
        if (miv) miv.textContent = MINN;
        if (mav) mav.textContent = MAXN;
        var md = el('cc-min-d'), mu = el('cc-min-u'), xd = el('cc-max-d'), xu = el('cc-max-u');
        if (md) md.disabled = MINN <= 1;
        if (mu) mu.disabled = MINN >= 10;
        if (xd) xd.disabled = MAXN <= 1;
        if (xu) xu.disabled = MAXN >= 10;
        if (!PARTS.length) {
            box.innerHTML = '<div class="cc-hint">上面点字卡，一张一张接起来（' + MINN + '～' + MAXN + ' 张）</div>';
        } else {
            box.innerHTML = PARTS.map(function (t, i) {
                return '<div class="cc-part"><span>' + String(t).replace(/</g, '&lt;') + '</span><button data-i="' + i + '">✕</button></div>';
            }).join('');
            box.querySelectorAll('.cc-part button').forEach(function (b) {
                b.onclick = function (e) {
                    e.stopPropagation();
                    PARTS.splice(+b.dataset.i, 1);
                    renderParts();
                };
            });
            box.scrollLeft = box.scrollWidth;
        }
        var send = el('cc-send');
        var short = PARTS.length > 0 && PARTS.length < MINN;
        if (send) {
            send.disabled = PARTS.length < MINN;
            send.textContent = short ? ('还差 ' + (MINN - PARTS.length) + ' 张') : '让他说';
        }
        var me = el('cc-send-me');
        if (me) { me.disabled = PARTS.length < MINN; me.textContent = '我来发'; }
        var save = el('cc-save');
        if (save) save.disabled = !PARTS.length;
    }

    function joined() {
        return PARTS.join(withSpace ? ' ' : '');
    }

    function setLimit(which, v) {
        v = Math.max(1, Math.min(10, v));
        if (which === 'min') {
            if (v > MAXN) MAXN = v;
            MINN = v;
        } else {
            if (v < MINN) MINN = v;
            MAXN = v;
        }
        try { localStorage.setItem('CHAT_APP_V3_cc_limits', JSON.stringify({ min: MINN, max: MAXN })); } catch (e) {}
        renderParts();
    }

    function norm(t) {
        return String(t).trim().toLowerCase().replace(/\s+/g, ' ');
    }

    function saveAsCard() {
        var text = joined().trim();
        if (!text) return;
        var pool = getReplies();
        if (pool.some(function (t) { return norm(t) === norm(text); })) {
            alert('这句话已经在字卡库里了，不用再存');
            return;
        }
        try { pool.push(text); } catch (e) { alert('存不进去：' + e.message); return; }
        // 顺手放进当前选中的分组
        if (activeGroup) {
            var g = getGroups().find(function (x) { return x.name === activeGroup; });
            if (g) { if (!Array.isArray(g.items)) g.items = []; g.items.push(text); }
        }
        if (typeof throttledSaveData === 'function') throttledSaveData();
        if (typeof renderReplyLibrary === 'function') renderReplyLibrary();
        renderList();
        if (typeof showNotification === 'function') {
            showNotification('已存成字卡：' + (text.length > 14 ? text.slice(0, 14) + '…' : text), 'success', 1800);
        }
    }

    function sendNow(asMe) {
        var text = joined().trim();
        if (!text) return;
        if (!asMe && typeof addMessage === 'function') {
            // 让他说：作为收到的消息插进来，还装一下打字
            var name = (function () { try { return settings.partnerName || '对方'; } catch (e) { return '对方'; } })();
            try {
                var ti = document.getElementById('typing-indicator-wrapper');
                if (ti) ti.style.display = '';
            } catch (e) {}
            var delay = 500 + Math.random() * 700;
            closePanel();
            setTimeout(function () {
                try {
                    addMessage({
                        id: Date.now(),
                        sender: name,
                        text: text,
                        timestamp: new Date(),
                        status: 'received',
                        favorited: false,
                        note: null,
                        type: 'normal'
                    });
                    if (typeof playSound === 'function') playSound('message');
                    if (typeof window._sendPartnerNotification === 'function') window._sendPartnerNotification(name, text);
                } catch (e) {}
                try {
                    var ti2 = document.getElementById('typing-indicator-wrapper');
                    if (ti2) ti2.style.display = 'none';
                } catch (e) {}
            }, delay);
            PARTS = [];
            renderParts();
            return;
        }
        var input = el('message-input');
        var sendBtn = el('send-btn');
        if (!input || !sendBtn) { alert('找不到输入框'); return; }
        input.value = text;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        sendBtn.click();
        PARTS = [];
        renderParts();
        closePanel();
        if (typeof showNotification === 'function') showNotification('发出去了', 'success', 1600);
    }

    function openPanel() {
        injectCSS();
        buildPanel();
        keyword = ''; activeGroup = null;
        var q = el('cc-q'); if (q) q.value = '';
        var sp = el('cc-space-cb'); if (sp) sp.checked = withSpace;
        renderChips(); renderList(); renderParts();
        el('cc-mask').style.display = 'flex';
        document.body.style.overflow = 'hidden';
    }

    function closePanel() {
        var m = el('cc-mask');
        if (m) m.style.display = 'none';
        document.body.style.overflow = '';
    }

    /* ---------- 输入区按钮 ---------- */
    function mountButton() {
        if (el('card-compose-btn')) return;
        var batch = el('batch-btn');
        if (!batch || !batch.parentNode) return;
        var btn = document.createElement('button');
        btn.id = 'card-compose-btn';
        btn.className = 'input-btn';
        btn.title = '拼字卡';
        btn.innerHTML = '<i class="fas fa-puzzle-piece"></i>';
        btn.style.cssText = 'font-size:15px;';
        btn.addEventListener('click', function (e) {
            e.preventDefault(); e.stopPropagation();
            openPanel();
        });
        batch.parentNode.insertBefore(btn, batch);
    }

    function boot() {
        mountButton();
        // 输入区可能被重绘，兜底再挂一次
        var t = setInterval(function () {
            if (el('card-compose-btn')) { clearInterval(t); return; }
            mountButton();
        }, 1200);
        setTimeout(function () { clearInterval(t); }, 15000);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();

    window.__cardCompose = { open: openPanel, close: closePanel };
})();
