/* 记忆与熟练度：
   1) 他偶尔会用「你上次说…」的口气，从你以前发过的话里捞一句回你
   2) 认识满整百天，他自己提一句
   3) 常被抽中的句子会变「钝」，被你收藏过的话会更常出现
*/
(function () {
    'use strict';

    var UKEY = 'CHAT_APP_V3_useCount';
    var FKEY = 'CHAT_APP_V3_firstDay';
    var AKEY = 'CHAT_APP_V3_annivFired';

    var useCache = {};
    try { useCache = JSON.parse(localStorage.getItem(UKEY) || '{}') || {}; } catch (e) { useCache = {}; }

    var saveTimer = null;
    function scheduleSave() {
        if (saveTimer) return;
        saveTimer = setTimeout(function () {
            saveTimer = null;
            try { localStorage.setItem(UKEY, JSON.stringify(useCache)); } catch (e) {}
        }, 4000);
    }

    function msgs() {
        try { return (typeof messages !== 'undefined' && Array.isArray(messages)) ? messages : []; }
        catch (e) { return []; }
    }
    function partnerName() {
        try { return settings.partnerName || '对方'; } catch (e) { return '对方'; }
    }

    /* 被收藏过的「他说的话」 */
    function favoriteSet() {
        var s = {};
        try {
            msgs().forEach(function (m) {
                if (m && m.favorited && m.sender !== 'user' && m.text) s[String(m.text).trim()] = 1;
            });
        } catch (e) {}
        return s;
    }

    /* ---------- 1. 加权抽卡 ---------- */
    window.__weightedPick = function (pool) {
        if (!pool || !pool.length) return '';
        var fav = favoriteSet();
        var weights = new Array(pool.length);
        var total = 0;
        for (var i = 0; i < pool.length; i++) {
            var t = pool[i];
            var c = useCache[t] || 0;
            var w = 1 / (1 + c * 0.45);          // 用过的会变钝
            if (fav[t]) w *= 3;                  // 被你收藏过的更容易再来
            weights[i] = w;
            total += w;
        }
        var r = Math.random() * total;
        var acc = 0;
        for (var j = 0; j < pool.length; j++) {
            acc += weights[j];
            if (r <= acc) {
                useCache[pool[j]] = (useCache[pool[j]] || 0) + 1;
                scheduleSave();
                return pool[j];
            }
        }
        return pool[0];
    };

    /* ---------- 2. 记得你说过 ---------- */
    window.__rememberLine = function () {
        var p = (typeof window.__pc === 'function') ? window.__pc('remember', 0.08) : 0.08;
        if (Math.random() > p) return null;

        var list = msgs().filter(function (m) {
            return m && m.sender === 'user' && m.text && !m.image &&
                m.text.trim().length >= 3 && m.text.trim().length <= 26 &&
                !/[?？]$/.test(m.text.trim());
        });
        if (list.length < 4) return null;
        list = list.slice(0, -5);                 // 不抓刚刚说过的
        if (list.length < 3) return null;

        var pick = list[Math.floor(Math.random() * list.length)];
        var t = String(pick.text).trim();
        var tpls = [
            '你上次说「' + t + '」，我一直记着',
            '我记得你说过「' + t + '」',
            '你之前跟我讲「' + t + '」，我没忘',
            '「' + t + '」——你自己还记得吧'
        ];
        return tpls[Math.floor(Math.random() * tpls.length)];
    };

    /* ---------- 3. 整百天 ---------- */
    function firstDay() {
        var saved = localStorage.getItem(FKEY);
        if (saved) return new Date(saved);
        // 优先用最早一条消息的日期
        var all = msgs().filter(function (m) { return m && m.timestamp; });
        if (all.length) {
            var d = new Date(all[0].timestamp);
            d.setHours(0, 0, 0, 0);
            localStorage.setItem(FKEY, d.toDateString());
            return d;
        }
        var now = new Date(); now.setHours(0, 0, 0, 0);
        localStorage.setItem(FKEY, now.toDateString());
        return now;
    }

    function daysTogether() {
        var a = firstDay();
        var b = new Date(); b.setHours(0, 0, 0, 0);
        return Math.floor((b - a) / 86400000) + 1;
    }

    function anniversaryLine(days) {
        if (days === 365) return '今天刚好一年。这一年里问过你很多次「在吗」，你都在。';
        if (days === 520) return '第 520 天。数字挺俗的，但我还是想跟你说一声。';
        if (days === 1000) return '第一千天。原来我们走了这么远了。';
        return '今天是我们认识的第 ' + days + ' 天。日子过得比我想的快。';
    }

    function checkAnniversary() {
        var days = daysTogether();
        if (days < 1) return;
        var hit = (days % 100 === 0) || days === 365 || days === 520 || days === 1000;
        if (!hit) return;
        if (localStorage.getItem(AKEY) === String(days)) return;
        if (typeof addMessage !== 'function') return;

        var text = anniversaryLine(days);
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
            localStorage.setItem(AKEY, String(days));
            if (typeof playSound === 'function') playSound('message');
            if (typeof window._sendPartnerNotification === 'function') window._sendPartnerNotification(partnerName(), text);
        } catch (e) {}
    }

    window.__daysTogether = daysTogether;

    setTimeout(checkAnniversary, 5000);

    /* 面板：让他看看学得怎么样 */
    window.openMemoryPanel = function () {
        var used = Object.keys(useCache).filter(function (k) { return k; });
        var top = used.map(function (k) { return { t: k, c: useCache[k] }; })
            .sort(function (a, b) { return b.c - a.c; }).slice(0, 12);
        var fav = Object.keys(favoriteSet());
        var days = daysTogether();
        var fu = (typeof window.__followups === 'function') ? window.__followups() : [];
        var fuHtml = fu.length
            ? '' + fu.slice().sort(function (a, b) { return String(a.day).localeCompare(String(b.day)); }).map(function (x) {
                return '<div style="display:flex;gap:8px;padding:7px 2px;border-bottom:1px solid rgba(0,0,0,.04);align-items:flex-start;">' +
                    '<span style="color:' + (x.asked ? '#c9c4bc' : 'var(--accent-color,#b48c64)') + ';font-size:12px;min-width:52px;">' + String(x.day).replace(/^\d+-(\d+)-(\d+)$/, '$1/$2') + '</span>' +
                    '<span style="flex:1;' + (x.asked ? 'opacity:.5;' : '') + '">' + x.event + '　<span style="color:#aaa;font-size:11px;">「' + x.src.replace(/</g, '&lt;') + '」</span></span>' +
                    '<span style="color:#c9c4bc;font-size:11px;">' + (x.asked ? '问过了' : '还没问') + '</span>' +
                    '</div>';
            }).join('')
            : '<div style="color:#aaa;font-size:12px;padding:10px 2px;">还没记住你提过的事<br><span style="font-size:11px;">跟他说「明天要考试」试试</span></div>';

        var mask = document.createElement('div');
        mask.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.45);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:18px;';
        mask.innerHTML = '<div style="width:100%;max-width:440px;max-height:82vh;background:var(--secondary-bg,#fff);border-radius:20px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.25);">' +
            '<div style="display:flex;align-items:center;padding:16px 18px 8px;"><div style="font-size:16px;font-weight:800;color:var(--text-primary,#333);">他记得的事</div>' +
            '<button style="margin-left:auto;width:28px;height:28px;border:0;border-radius:50%;background:rgba(0,0,0,.05);color:#999;cursor:pointer;" id="mem-close">✕</button></div>' +
            '<div style="flex:1;overflow-y:auto;padding:0 18px 16px;font-size:13px;line-height:1.7;color:var(--text-primary,#333);">' +
            '<div style="padding:12px;border-radius:12px;background:rgba(var(--accent-color-rgb,180,140,100),.08);margin-bottom:12px;">' +
            '已经认识 <b style="color:var(--accent-color,#b48c64);font-size:15px;">' + days + '</b> 天　·　收藏过 <b style="color:var(--accent-color,#b48c64);">' + fav.length + '</b> 句' +
            '</div>' +
            '<div style="font-size:11px;color:#999;margin:4px 0 6px 2px;">记着你的事</div>' + fuHtml +
            '<div style="font-size:11px;color:#999;margin:16px 0 6px 2px;">最常出现的句子</div>' +
            (top.length ? '' +
                top.map(function (x) {
                    return '<div style="display:flex;gap:8px;padding:7px 2px;border-bottom:1px solid rgba(0,0,0,.04);"><span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + x.t.replace(/</g, '&lt;') + '</span><span style="color:#bbb;font-size:12px;">×' + x.c + '</span></div>';
                }).join('')
                : '<div style="color:#aaa;font-size:12px;padding:10px 2px;">还没开始学，多聊几句吧</div>') +
            '</div></div>';
        document.body.appendChild(mask);
        mask.addEventListener('click', function (e) {
            if (e.target === mask || e.target.id === 'mem-close') mask.remove();
        });
    };
})();
