/* 他记着你的事 + 你回来时他先开口 */
(function () {
    'use strict';

    var FKEY = 'CHAT_APP_V3_followups';   // 待跟进的事
    var SKEY = 'CHAT_APP_V3_followScan';  // 已扫描到哪条
    var CKEY = 'CHAT_APP_V3_lastComeback';

    var EVENTS = [
        { k: ['考试', '测验', '模考'], q: ['考得怎么样？', '今天考试顺不顺利？'] },
        { k: ['面试'], q: ['面试怎么样？', '面试顺利吗？'] },
        { k: ['体检', '复查', '去医院', '看病', '挂号', '抽血'], q: ['检查结果还好吗？', '今天去医院怎么样？'] },
        { k: ['答辩'], q: ['答辩过了吗？'] },
        { k: ['汇报', '述职'], q: ['汇报顺利吗？'] },
        { k: ['交作业', '交材料', '交稿', '交表'], q: ['东西交上去了吗？'] },
        { k: ['开学', '报到', '返校'], q: ['到学校了吗？'] },
        { k: ['约会', '见面', '见客户'], q: ['今天见着了吗？'] },
        { k: ['搬家', '搬宿舍'], q: ['搬完了吗？累不累？'] }
    ];

    function el(id) { return document.getElementById(id); }
    function msgs() {
        try { return (typeof messages !== 'undefined' && Array.isArray(messages)) ? messages : []; }
        catch (e) { return []; }
    }
    function partnerName() {
        try { return settings.partnerName || '对方'; } catch (e) { return '对方'; }
    }
    function replies() {
        try { return (typeof customReplies !== 'undefined' && Array.isArray(customReplies)) ? customReplies : (window._customReplies || []); }
        catch (e) { return window._customReplies || []; }
    }
    function groups() {
        return Array.isArray(window.customReplyGroups) ? window.customReplyGroups : [];
    }
    function dayKey(d) {
        return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
    }
    function addDays(base, n) {
        var d = new Date(base); d.setDate(d.getDate() + n); return d;
    }
    function today0() {
        var d = new Date(); d.setHours(0, 0, 0, 0); return d;
    }

    function load() {
        try { var a = JSON.parse(localStorage.getItem(FKEY) || '[]'); return Array.isArray(a) ? a : []; }
        catch (e) { return []; }
    }
    function save(list) {
        try { localStorage.setItem(FKEY, JSON.stringify(list)); } catch (e) {}
    }

    /* ---------- 解析「明天要考试」这类话 ---------- */
    function parseWhen(text) {
        var base = today0();
        if (/大后天/.test(text)) return addDays(base, 3);
        if (/后天/.test(text)) return addDays(base, 2);
        if (/(明天|明早|明晚|明日)/.test(text)) return addDays(base, 1);
        var m = text.match(/(?:周|星期|礼拜)([一二三四五六日天])/);
        if (m) {
            var map = { '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '日': 0, '天': 0 };
            var target = map[m[1]];
            var d = new Date(base);
            var diff = (target - d.getDay() + 7) % 7;
            if (diff === 0) diff = 7;
            return addDays(base, diff);
        }
        if (/下周/.test(text)) return addDays(base, 7);
        return null;
    }

    function scan() {
        var all = msgs().filter(function (m) { return m && m.sender === 'user' && m.text && !m.image; });
        if (!all.length) return;
        var lastId = localStorage.getItem(SKEY);
        var pending = all.filter(function (m) {
            return !lastId || String(m.id) > String(lastId);
        }).slice(-200);
        if (!pending.length) return;

        var list = load();
        pending.forEach(function (m) {
            var t = String(m.text).trim();
            if (t.length > 60) return;
            var when = parseWhen(t);
            if (!when) return;
            EVENTS.forEach(function (ev) {
                if (!ev.k.some(function (kw) { return t.indexOf(kw) >= 0; })) return;
                var key = ev.k[0] + '@' + dayKey(when);
                if (list.some(function (x) { return x.key === key; })) return;
                list.push({
                    key: key,
                    event: ev.k[0],
                    day: dayKey(when),
                    asked: false,
                    src: t.slice(0, 40),
                    q: ev.q[Math.floor(Math.random() * ev.q.length)]
                });
            });
        });
        if (pending.length) {
            localStorage.setItem(SKEY, String(pending[pending.length - 1].id));
        }
        save(list);
    }

    /* 到日子就问问 */
    function askDue() {
        var list = load();
        var today = dayKey(today0());
        var due = list.filter(function (x) {
            return !x.asked && x.day <= today;
        });
        if (!due.length) return false;
        var item = due[0];
        item.asked = true;
        save(list);
        say(item.q);
        return true;
    }

    function say(text) {
        if (typeof addMessage !== 'function') return;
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
            if (typeof playSound === 'function') playSound('message');
            if (typeof window._sendPartnerNotification === 'function') window._sendPartnerNotification(partnerName(), text);
            if (typeof showNotification === 'function') showNotification('他问了你一句：' + text, 'info', 2600);
        } catch (e) {}
    }

    /* ---------- 你回来时他在 ---------- */
    function pickFromGroups(keywords) {
        var all = replies().map(function (t) { return String(t || '').trim(); }).filter(Boolean);
        var pool = [];
        groups().forEach(function (g) {
            if (!g || !g.name) return;
            if (!keywords.some(function (k) { return String(g.name).indexOf(k) >= 0; })) return;
            (g.items || []).forEach(function (t) {
                if (all.indexOf(t) >= 0 && pool.indexOf(t) < 0) pool.push(t);
            });
        });
        if (!pool.length) pool = all.filter(function (t) { return t.length >= 2 && t.length <= 12; });
        if (!pool.length) return '';
        return pool[Math.floor(Math.random() * pool.length)];
    }

    function checkComeback() {
        var all = msgs().filter(function (m) { return m && m.type !== 'system'; });
        if (!all.length) return;
        var last = all[all.length - 1];
        var gap = Date.now() - new Date(last.timestamp).getTime();
        if (gap < 8 * 3600 * 1000) return;

        var stamp = localStorage.getItem(CKEY);
        if (stamp === new Date().toDateString()) return;

        var text = pickFromGroups(['日常关心', '回应在干嘛', '称呼类', '极简单字']);
        if (!text) {
            var FB = ['你回来了', '等你好久了', '刚还在想你'];
            text = FB[Math.floor(Math.random() * FB.length)];
        }
        localStorage.setItem(CKEY, new Date().toDateString());
        say(text);
    }

    function run() {
        try { scan(); } catch (e) {}
        try { if (!askDue()) checkComeback(); } catch (e) {}
    }

    setTimeout(run, 6000);
    setInterval(run, 5 * 60 * 1000);

    window.__followups = load;
    window.__debugComeback = function () {
        var all = msgs().filter(function (m) { return m && m.type !== 'system'; });
        var last = all[all.length - 1];
        return {
            gapH: last ? ((Date.now() - new Date(last.timestamp).getTime()) / 3600000).toFixed(1) : 'no-msg',
            ckey: localStorage.getItem(CKEY),
            groups: groups().map(function (g) { return g.name; }),
            replies: replies().length,
            picked: pickFromGroups(['日常关心', '回应在干嘛', '称呼类', '极简单字'])
        };
    };
    window.__runFollowups = run;
})();
