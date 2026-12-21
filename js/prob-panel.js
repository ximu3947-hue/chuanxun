/* 行为概率：把他回复时的一些随机行为做成可调滑条 */
(function () {
    'use strict';

    var KEY = 'CHAT_APP_V3_probCfg';
    var DEFAULTS = {
        poke: 3,      // 拍一拍
        r2: 75,       // 连发第二条
        r3: 95,       // 第三条
        sticker: 20,  // 带表情包
        emoji: 20,    // 带 emoji
        quote: 30,    // 引用上一句
        persona: 30,  // 换人格/换说法
        remember: 8,  // 记得你说过
        match: 70     // 接你的话
    };
    var META = [
        { k: 'poke',    name: '主动拍你一下',   d: '他回完话之后顺手戳你', min: 0, max: 30 },
        { k: 'r2',      name: '连发第二条',     d: '一句话不够，接着再发一条', min: 0, max: 100 },
        { k: 'r3',      name: '连发第三条',     d: '在第二条的基础上再加一条', min: 0, max: 100 },
        { k: 'sticker', name: '搭一张表情包',   d: '文字后面带个表情', min: 0, max: 100 },
        { k: 'emoji',   name: '插一个 Emoji',   d: '回复里混进小表情', min: 0, max: 100 },
        { k: 'quote',   name: '引用你上一句',   d: '带引用的样式回你', min: 0, max: 100 },
        { k: 'persona', name: '换一种说法',     d: '偶尔换个语气、换个人格', min: 0, max: 100 },
        { k: 'remember', name: '记得你说过',   d: '用「你上次说…」的口气回你，从你的历史里捞', min: 0, max: 50 },
        { k: 'match',    name: '接你的话',     d: '按你刚说的内容挑相关的字卡组，越高越"对上"', min: 0, max: 100 }
    ];

    var cfg = {};
    try {
        var saved = JSON.parse(localStorage.getItem(KEY) || '{}');
        Object.keys(DEFAULTS).forEach(function (k) {
            cfg[k] = (typeof saved[k] === 'number' && saved[k] >= 0) ? saved[k] : DEFAULTS[k];
        });
    } catch (e) { cfg = Object.assign({}, DEFAULTS); }
    window.__probCfg = cfg;

    /* 供 core.js 调用：返回 0~1 */
    window.__pc = function (k, fallback) {
        var ov = (typeof window.__sceneOverride === 'function') ? window.__sceneOverride() : null;
        if (ov && typeof ov[k] === 'number') return ov[k] / 100;
        var c = window.__probCfg || {};
        var v = c[k];
        if (typeof v !== 'number') v = (typeof fallback === 'number' ? fallback * 100 : 0);
        return v / 100;
    };
    window.__saveProbCfg = function () {
        try { localStorage.setItem(KEY, JSON.stringify(window.__probCfg)); } catch (e) {}
    };

    function el(id) { return document.getElementById(id); }

    function css() {
        if (el('pc-style')) return;
        var s = document.createElement('style');
        s.id = 'pc-style';
        s.textContent = [
            '#pc-mask{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.45);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:20px}',
            '#pc-sheet{width:100%;max-width:460px;max-height:82vh;background:var(--secondary-bg,#fff);border-radius:20px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.25)}',
            '#pc-head{display:flex;align-items:center;padding:16px 18px 10px;flex-shrink:0}',
            '#pc-head .t{font-size:16px;font-weight:800;color:var(--text-primary,#333)}',
            '#pc-head button{margin-left:auto;width:28px;height:28px;border:0;border-radius:50%;background:rgba(0,0,0,.05);color:var(--text-secondary,#999);cursor:pointer;font-size:14px}',
            '#pc-body{flex:1;overflow-y:auto;padding:0 18px 10px}',
            '.pc-row{padding:13px 0;border-bottom:1px solid var(--border-color,#f0f0f0)}',
            '.pc-row:last-child{border-bottom:0}',
            '.pc-top{display:flex;align-items:baseline;gap:8px;margin-bottom:3px}',
            '.pc-name{font-size:14px;font-weight:600;color:var(--text-primary,#333)}',
            '.pc-val{margin-left:auto;font-size:13px;font-weight:800;color:var(--accent-color,#b48c64)}',
            '.pc-desc{font-size:11px;color:var(--text-secondary,#aaa);margin-bottom:8px}',
            '.pc-row input[type=range]{width:100%;accent-color:var(--accent-color,#b48c64);height:4px}',
            '#pc-foot{display:flex;gap:10px;padding:12px 18px calc(14px + env(safe-area-inset-bottom,0));border-top:1px solid var(--border-color,#eee);flex-shrink:0}',
            '#pc-foot button{flex:1;border:0;border-radius:12px;padding:11px;font-size:13px;font-weight:700;font-family:inherit;cursor:pointer}',
            '#pc-reset{background:var(--primary-bg,#f5f5f5);color:var(--text-secondary,#888)}',
            '#pc-done{background:var(--accent-color,#b48c64);color:#fff}'
        ].join('');
        document.head.appendChild(s);
    }

    function open() {
        css();
        var mask = el('pc-mask');
        if (!mask) {
            mask = document.createElement('div');
            mask.id = 'pc-mask';
            mask.innerHTML = '<div id="pc-sheet"><div id="pc-head"><div class="t">行为概率</div><button id="pc-close">✕</button></div><div id="pc-body"></div><div id="pc-foot"><button id="pc-reset">恢复默认</button><button id="pc-done">好了</button></div></div>';
            document.body.appendChild(mask);
            mask.addEventListener('click', function (e) { if (e.target === mask) close(); });
            el('pc-close').onclick = close;
            el('pc-done').onclick = close;
            el('pc-reset').onclick = function () {
                Object.keys(DEFAULTS).forEach(function (k) { window.__probCfg[k] = DEFAULTS[k]; });
                window.__saveProbCfg();
                render();
            };
        }
        render();
        mask.style.display = 'flex';
    }

    function close() {
        var m = el('pc-mask');
        if (m) m.style.display = 'none';
    }

    function render() {
        var body = el('pc-body');
        if (!body) return;
        body.innerHTML = META.map(function (m) {
            var v = window.__probCfg[m.k];
            return '<div class="pc-row" data-k="' + m.k + '">' +
                '<div class="pc-top"><div class="pc-name">' + m.name + '</div><div class="pc-val">' + v + '%</div></div>' +
                '<div class="pc-desc">' + m.d + '</div>' +
                '<input type="range" min="' + m.min + '" max="' + m.max + '" value="' + v + '">' +
                '</div>';
        }).join('');
        body.querySelectorAll('.pc-row').forEach(function (row) {
            var k = row.dataset.k;
            var input = row.querySelector('input');
            var val = row.querySelector('.pc-val');
            input.oninput = function () {
                window.__probCfg[k] = +input.value;
                val.textContent = input.value + '%';
                window.__saveProbCfg();
            };
        });
    }

    window.openProbPanel = open;
})();
