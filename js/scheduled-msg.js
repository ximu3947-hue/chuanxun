/* 定时消息：到点让他自己发一句（从指定分组抽） */
(function () {
    'use strict';

    var KEY = 'CHAT_APP_V3_schedMsgs';
    var TICK = 20000;

    function load() {
        try {
            var a = JSON.parse(localStorage.getItem(KEY) || '[]');
            return Array.isArray(a) ? a : [];
        } catch (e) { return []; }
    }
    function save(list) {
        try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {}
    }
    function todayKey() {
        var d = new Date();
        return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
    }
    function nowHM() {
        var d = new Date();
        return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    }
    function partnerName() {
        try { return (typeof settings !== 'undefined' && settings.partnerName) || '对方'; } catch (e) { return '对方'; }
    }
    function groups() {
        return Array.isArray(window.customReplyGroups) ? window.customReplyGroups : [];
    }
    function replies() {
        try { return (typeof customReplies !== 'undefined' && Array.isArray(customReplies)) ? customReplies : (window._customReplies || []); }
        catch (e) { return window._customReplies || []; }
    }

    function pickText(item) {
        var all = replies().map(function (t) { return String(t || '').trim(); }).filter(Boolean);
        var pool = all;
        if (item.groupId && item.groupId !== 'all') {
            var g = groups().find(function (x) { return String(x.id) === String(item.groupId) || x.name === item.groupId; });
            if (g && Array.isArray(g.items)) {
                var inGroup = g.items.filter(function (t) { return all.indexOf(t) >= 0; });
                if (inGroup.length) pool = inGroup;
            }
        }
        if (!pool.length) return '';
        // 避开最近用过的句子
        var recent = [];
        try {
            recent = (((typeof messages !== 'undefined' ? messages : []) || [])).slice(-12).map(function (m) { return m.text; });
        } catch (e) {}
        var fresh = pool.filter(function (t) { return recent.indexOf(t) < 0; });
        if (fresh.length) pool = fresh;

        // 太短的单字尽量不单独发
        var normal = pool.filter(function (t) { return t.length >= 2; });
        if (normal.length) pool = normal;
        return pool[Math.floor(Math.random() * pool.length)];
    }

    function fire(item) {
        var text = pickText(item);
        if (!text) return false;
        if (typeof addMessage !== 'function') return false;
        try {
            addMessage({
                id: Date.now(),
                sender: partnerName(),
                text: text,
                timestamp: new Date(),
                status: 'received',
                favorited: false,
                note: null,
                type: 'normal'
            });
        } catch (e) { return false; }
        try { if (typeof playSound === 'function') playSound('message'); } catch (e) {}
        try { if (typeof window._sendPartnerNotification === 'function') window._sendPartnerNotification(partnerName(), text); } catch (e) {}
        try {
            if (typeof showNotification === 'function') {
                showNotification('他按点发来一句：' + (text.length > 14 ? text.slice(0, 14) + '…' : text), 'info', 2600);
            }
        } catch (e) {}
        return true;
    }

    function toMin(hm) {
        var p = String(hm || '').split(':');
        return (+p[0] || 0) * 60 + (+p[1] || 0);
    }

    function tick() {
        var list = load();
        var day = todayKey();
        var cur = toMin(nowHM());
        var changed = false;
        list.forEach(function (item) {
            if (!item.enabled) return;
            var target = toMin(item.time);
            var diff = cur - target;
            if (diff < 0) diff += 1440;          // 跨午夜
            if (diff > 30) return;                // 只补 30 分钟内的，太久就不补
            var stamp = day + ' ' + item.time;
            if (item.lastFired === stamp) return;
            if (fire(item)) { item.lastFired = stamp; changed = true; }
        });
        if (changed) save(list);
    }

    /* ---------------- 面板 ---------------- */
    function el(id) { return document.getElementById(id); }

    function css() {
        if (el('sm-style')) return;
        var s = document.createElement('style');
        s.id = 'sm-style';
        s.textContent = [
            '#sm-mask{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.45);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:18px}',
            '#sm-sheet{width:100%;max-width:460px;max-height:84vh;background:var(--secondary-bg,#fff);border-radius:20px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.25)}',
            '#sm-head{display:flex;align-items:center;padding:16px 18px 8px;flex-shrink:0}',
            '#sm-head .t{font-size:16px;font-weight:800;color:var(--text-primary,#333)}',
            '#sm-head .sub{font-size:11px;color:var(--text-secondary,#aaa);margin-left:8px}',
            '#sm-head button{margin-left:auto;width:28px;height:28px;border:0;border-radius:50%;background:rgba(0,0,0,.05);color:var(--text-secondary,#999);cursor:pointer}',
            '#sm-body{flex:1;overflow-y:auto;padding:4px 18px 10px}',
            '.sm-item{display:flex;align-items:center;gap:10px;padding:12px;margin-bottom:8px;border-radius:14px;background:var(--primary-bg,#fafafa);border:1px solid var(--border-color,#f0f0f0)}',
            '.sm-time{font-size:17px;font-weight:800;color:var(--text-primary,#333);font-variant-numeric:tabular-nums;letter-spacing:.5px}',
            '.sm-meta{flex:1;min-width:0;font-size:11px;color:var(--text-secondary,#999);margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
            '.sm-toggle{width:40px;height:22px;border-radius:11px;border:0;background:#ddd;position:relative;cursor:pointer;flex-shrink:0;transition:.2s}',
            '.sm-toggle.on{background:var(--accent-color,#b48c64)}',
            '.sm-toggle i{position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:50%;background:#fff;transition:.2s}',
            '.sm-toggle.on i{left:20px}',
            '.sm-del{border:0;background:transparent;color:#ef4444;font-size:12px;cursor:pointer;padding:4px}',
            '#sm-form{padding:10px 18px calc(14px + env(safe-area-inset-bottom,0));border-top:1px solid var(--border-color,#eee);flex-shrink:0;background:var(--secondary-bg,#fff)}',
            '#sm-form .row{display:flex;gap:8px;align-items:center;margin-bottom:8px}',
            '#sm-form input[type=time]{padding:9px 10px;border-radius:10px;border:1.5px solid var(--border-color,#e5e5e5);background:var(--primary-bg,#fafafa);font-size:14px;font-family:inherit;color:var(--text-primary,#333)}',
            '#sm-form select{flex:1;padding:9px 10px;border-radius:10px;border:1.5px solid var(--border-color,#e5e5e5);background:var(--primary-bg,#fafafa);font-size:13px;font-family:inherit;color:var(--text-primary,#333)}',
            '#sm-add{width:100%;border:0;border-radius:12px;padding:12px;background:var(--accent-color,#b48c64);color:#fff;font-size:14px;font-weight:700;font-family:inherit;cursor:pointer}',
            '#sm-each{font-size:11px;color:var(--text-secondary,#999);margin-top:8px;line-height:1.6}'
        ].join('');
        document.head.appendChild(s);
    }

    function open() {
        css();
        var mask = el('sm-mask');
        if (!mask) {
            mask = document.createElement('div');
            mask.id = 'sm-mask';
            mask.innerHTML = '<div id="sm-sheet">' +
                '<div id="sm-head"><div class="t">定时消息</div><div class="sub">到点他自己发一句</div><button id="sm-close">✕</button></div>' +
                '<div id="sm-body"></div>' +
                '<div id="sm-form">' +
                '  <div class="row"><input type="time" id="sm-time" value="23:30"><select id="sm-group"></select></div>' +
                '  <button id="sm-add">＋ 加一条</button>' +
                '  <div id="sm-each">页面开着的时候生效；时间一到从他的字卡里抽一句发过来。</div>' +
                '</div></div>';
            document.body.appendChild(mask);
            mask.addEventListener('click', function (e) { if (e.target === mask) close(); });
            el('sm-close').onclick = close;
            el('sm-add').onclick = addItem;
        }
        render();
        mask.style.display = 'flex';
    }
    function close() {
        var m = el('sm-mask');
        if (m) m.style.display = 'none';
    }

    function render() {
        var body = el('sm-body');
        var sel = el('sm-group');
        if (!body) return;
        var list = load();
        if (!list.length) {
            body.innerHTML = '<div style="text-align:center;padding:34px 10px;color:var(--text-secondary,#aaa);font-size:13px;line-height:1.8;">还没有定时消息<br><span style="font-size:11px;">比如设个 23:30，从「日常关心」里抽一句晚安</span></div>';
        } else {
            list.sort(function (a, b) { return (a.time || '').localeCompare(b.time || ''); });
            body.innerHTML = list.map(function (it, i) {
                var g = groups().find(function (x) { return String(x.id) === String(it.groupId); });
                var gname = (it.groupId === 'all' || !it.groupId) ? '全部字卡' : (g ? g.name : '分组已不存在（用全部）');
                return '<div class="sm-item" data-id="' + it.id + '">' +
                    '<div style="flex:1;min-width:0;"><div class="sm-time">' + (it.time || '--:--') + '</div>' +
                    '<div class="sm-meta">' + gname + (it.enabled ? '' : ' · 已关') + '</div></div>' +
                    '<button class="sm-toggle ' + (it.enabled ? 'on' : '') + '" data-act="toggle"><i></i></button>' +
                    '<button class="sm-del" data-act="del">删除</button></div>';
            }).join('');
            body.querySelectorAll('.sm-item').forEach(function (row) {
                var id = row.dataset.id;
                row.querySelector('[data-act=toggle]').onclick = function () {
                    var l = load();
                    var it = l.find(function (x) { return x.id === id; });
                    if (it) { it.enabled = !it.enabled; save(l); render(); }
                };
                row.querySelector('[data-act=del]').onclick = function () {
                    var l = load();
                    var it = l.find(function (x) { return x.id === id; });
                    if (it) { l.splice(l.indexOf(it), 1); save(l); render(); }
                };
            });
        }
        if (sel) {
            var opts = '<option value="all">全部字卡</option>';
            groups().forEach(function (g) {
                opts += '<option value="' + String(g.id) + '">' + g.name + '</option>';
            });
            sel.innerHTML = opts;
        }
    }

    function addItem() {
        var t = el('sm-time').value;
        var g = el('sm-group').value;
        if (!/^\d{2}:\d{2}$/.test(t)) { alert('先选个时间'); return; }
        var list = load();
        if (list.some(function (x) { return x.time === t && String(x.groupId) === String(g); })) {
            alert('这个时间已经有了一条'); return;
        }
        list.push({ id: 'sm' + Date.now(), time: t, groupId: g, enabled: true, lastFired: '' });
        save(list);
        render();
    }

    window.openSchedMsgPanel = open;

    setInterval(tick, TICK);
    setTimeout(tick, 4000);
    window.__schedMsgFire = function (id) { // 方便预览
        var l = load(); var it = l.find(function (x) { return x.id === id; });
        if (it) fire(it);
    };
})();
