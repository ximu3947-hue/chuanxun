/* 场景切换：哄我 / 吃醋 / 在忙 —— 一键换他的字卡池和脾气 */
(function () {
    'use strict';

    var KEY = 'CHAT_APP_V3_scene';
    var SCENES = [
        {
            key: 'default', name: '默认', icon: '🌙', tip: '按原样回你',
            groups: null, prob: {}
        },
        {
            key: 'soothe', name: '哄我', icon: '🤗', tip: '挑安抚、关心的句子，话说得多一点',
            groups: ['情绪表达', '日常关心', '表示肯定', '称呼类', '动作描写'],
            prob: { r2: 90, r3: 99, quote: 45, sticker: 35, poke: 8, persona: 10 }
        },
        {
            key: 'jealous', name: '吃醋', icon: '💢', tip: '挑吃醋、拒绝、追问的句子',
            groups: ['吃醋占有欲', '表示否定', '疑问不确定', '称呼类'],
            prob: { r2: 82, r3: 94, quote: 30, sticker: 10, persona: 20 }
        },
        {
            key: 'busy', name: '在忙', icon: '⏳', tip: '只回短句、话很少',
            groups: ['极简单字双字', '表示肯定', '动作描写'],
            prob: { r2: 22, r3: 30, sticker: 0, emoji: 15, quote: 0, poke: 0 }
        }
    ];

    var current = 'default';
    try {
        var s = localStorage.getItem(KEY);
        if (s && SCENES.some(function (x) { return x.key === s; })) current = s;
    } catch (e) {}

    function groups() {
        return Array.isArray(window.customReplyGroups) ? window.customReplyGroups : [];
    }

    function scene() {
        return SCENES.find(function (x) { return x.key === current; }) || SCENES[0];
    }

    /* 按场景过滤字卡池；匹配不到就原样返回，免得空库 */
    window.__sceneFilter = function (pool) {
        var sc = scene();
        if (!sc.groups || !sc.groups.length) return pool;
        var picked = [];
        var gs = groups();
        sc.groups.forEach(function (kw) {
            gs.forEach(function (g) {
                if (!g || !g.name || String(g.name).indexOf(kw) < 0) return;
                if (!Array.isArray(g.items)) return;
                g.items.forEach(function (t) {
                    if (pool.indexOf(t) >= 0 && picked.indexOf(t) < 0) picked.push(t);
                });
            });
        });
        return picked.length ? picked : pool;
    };

    /* 场景对概率的覆盖 */
    window.__sceneOverride = function () {
        var sc = scene();
        return (sc.prob && Object.keys(sc.prob).length) ? sc.prob : null;
    };

    window.getChatScene = function () { return current; };

    /* ---------------- 切换小面板 ---------------- */
    function el(id) { return document.getElementById(id); }

    function css() {
        if (el('sc-style')) return;
        var st = document.createElement('style');
        st.id = 'sc-style';
        st.textContent = [
            '#sc-mask{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.35);backdrop-filter:blur(4px);display:flex;align-items:flex-end;justify-content:center}',
            '#sc-sheet{width:100%;max-width:460px;background:var(--secondary-bg,#fff);border-radius:20px 20px 0 0;padding:16px 16px calc(16px + env(safe-area-inset-bottom,0));box-shadow:0 -10px 40px rgba(0,0,0,.2)}',
            '#sc-sheet .t{font-size:15px;font-weight:800;color:var(--text-primary,#333);margin-bottom:2px}',
            '#sc-sheet .h{font-size:11px;color:var(--text-secondary,#aaa);margin-bottom:14px}',
            '.sc-opt{display:flex;align-items:center;gap:11px;padding:13px 14px;margin-bottom:8px;border-radius:14px;border:1.5px solid var(--border-color,#eee);background:var(--primary-bg,#fafafa);cursor:pointer}',
            '.sc-opt.on{border-color:var(--accent-color,#b48c64);background:rgba(var(--accent-color-rgb,180,140,100),.08)}',
            '.sc-opt .e{font-size:19px;line-height:1}',
            '.sc-opt .n{font-size:14px;font-weight:700;color:var(--text-primary,#333)}',
            '.sc-opt .d{font-size:11px;color:var(--text-secondary,#999);margin-top:2px}',
            '.sc-opt .ck{margin-left:auto;color:var(--accent-color,#b48c64);font-size:15px;opacity:0}',
            '.sc-opt.on .ck{opacity:1}'
        ].join('');
        document.head.appendChild(st);
    }

    function open() {
        css();
        var mask = el('sc-mask');
        if (!mask) {
            mask = document.createElement('div');
            mask.id = 'sc-mask';
            mask.innerHTML = '<div id="sc-sheet"><div class="t">换个场景</div><div class="h">换完之后他抽的句子和脾气都跟着变</div><div id="sc-list"></div></div>';
            document.body.appendChild(mask);
            mask.addEventListener('click', function (e) { if (e.target === mask) close(); });
        }
        render();
        mask.style.display = 'flex';
    }
    function close() {
        var m = el('sc-mask');
        if (m) m.style.display = 'none';
    }

    function render() {
        var box = el('sc-list');
        if (!box) return;
        box.innerHTML = SCENES.map(function (sc) {
            return '<div class="sc-opt ' + (sc.key === current ? 'on' : '') + '" data-k="' + sc.key + '">' +
                '<div class="e">' + sc.icon + '</div>' +
                '<div><div class="n">' + sc.name + '</div><div class="d">' + sc.tip + '</div></div>' +
                '<div class="ck">✓</div></div>';
        }).join('');
        box.querySelectorAll('.sc-opt').forEach(function (d) {
            d.onclick = function () {
                current = d.dataset.k;
                try { localStorage.setItem(KEY, current); } catch (e) {}
                render();
                setTimeout(close, 180);
                if (typeof showNotification === 'function') {
                    var sc = scene();
                    showNotification('切到「' + sc.name + '」', 'success', 1500);
                }
                syncBtn();
            };
        });
    }

    function syncBtn() {
        var b = el('scene-btn');
        if (!b) return;
        var sc = scene();
        b.title = '场景：' + sc.name;
        b.style.opacity = sc.key === 'default' ? '' : '1';
        b.innerHTML = '<span style="font-size:13px;">' + sc.icon + '</span>';
    }

    function mount() {
        var btn = el('scene-btn');
        if (!btn) {
            var anchor = el('theme-toggle');
            if (!anchor || !anchor.parentNode) return;
            btn = document.createElement('button');
            btn.id = 'scene-btn';
            btn.className = 'action-btn';
            anchor.parentNode.insertBefore(btn, anchor);
        }
        btn.onclick = open;
        syncBtn();
    }

    window.openSceneSwitcher = open;

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
    else setTimeout(mount, 600);
})();
