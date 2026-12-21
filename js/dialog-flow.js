/* 接话：按你刚说的话挑组抽卡，让回复不那么答非所问 */
(function () {
    'use strict';

    // 意图 → 组名关键词（模糊匹配组名即可）
    var RULES = [
        { k: ['好累', '累了', '疲惫', '加班', '好困', '困了', '没力气', '撑不住'], groups: ['情绪表达', '日常关心', '动作描写', '表示肯定'] },
        { k: ['难过', '想哭', '哭了', '委屈', '难受', '不开心', 'emo', '崩了', '抑郁', '心慌'], groups: ['情绪表达', '日常关心', '表示肯定', '动作描写'] },
        { k: ['开心', '高兴', '哈哈', '太好了', '好棒', '爽', '嘿嘿'], groups: ['情绪表达', '表示肯定', '称呼类'] },
        { k: ['在吗', '在不在', '人呢', '你还在', '理我'], groups: ['回应在干嘛', '表示肯定', '极简单字'] },
        { k: ['吃什么', '吃饭', '饿', '吃了吗', '外卖', '喝水'], groups: ['日常关心'] },
        { k: ['睡', '晚安', '睡了', '睡觉', '熬夜', '失眠'], groups: ['日常关心', '时间数量', '动作描写'] },
        { k: ['早安', '早上', '醒了', '起床'], groups: ['日常关心', '时间数量'] },
        { k: ['想你', '喜欢你', '爱你', '抱抱', '亲亲', '贴贴'], groups: ['称呼类', '情绪表达', '吃醋占有欲'] },
        { k: ['生气', '讨厌', '烦', '哼', '不理你', '走开'], groups: ['吃醋占有欲', '表示否定', '称呼类'] },
        { k: ['干嘛', '做什么', '忙吗', '在忙'], groups: ['回应在干嘛', '极简单字'] },
        { k: ['为什么', '怎么办', '怎么', '如何', '是不是', '要不要'], groups: ['疑问不确定询问', '表示肯定'] },
        { k: ['对不起', '抱歉', '我错了'], groups: ['表示肯定', '情绪表达', '称呼类'] },
        { k: ['谢谢', '感谢'], groups: ['表示肯定', '极简单字'] }
    ];

    function groups() {
        return Array.isArray(window.customReplyGroups) ? window.customReplyGroups : [];
    }

    /* 找出这句话对应的意图 */
    window.__detectIntent = function (text) {
        var t = String(text || '').toLowerCase();
        if (!t) return null;
        for (var i = 0; i < RULES.length; i++) {
            for (var j = 0; j < RULES[i].k.length; j++) {
                if (t.indexOf(RULES[i].k[j]) >= 0) return RULES[i];
            }
        }
        return null;
    };

    /* 按意图从池子里挑一组相关的；挑不到就返回 null（走原来的全库） */
    window.__intentPool = function (pool, userText) {
        var rule = window.__detectIntent(userText);
        if (!rule) return null;

        var gs = groups();
        var picked = [];
        rule.groups.forEach(function (kw) {
            gs.forEach(function (g) {
                if (!g || !g.name || String(g.name).indexOf(kw) < 0) return;
                if (!Array.isArray(g.items)) return;
                g.items.forEach(function (t) {
                    if (pool.indexOf(t) >= 0 && picked.indexOf(t) < 0) picked.push(t);
                });
            });
        });
        return picked.length >= 3 ? picked : null;
    };

    function norm(t) {
        return String(t || '').replace(/\s+/g, '').replace(/[，。！？!?,.]/g, '').toLowerCase();
    }

    /* 别把你自己说的话当回复（避免"我好累"→"我有点累"这种复读） */
    window.__dropEcho = function (pool, userText) {
        var u = norm(userText);
        if (!u || u.length < 2) return pool;
        var out = pool.filter(function (t) {
            var s = norm(t);
            if (!s) return true;
            if (s === u) return false;
            if (s.length >= 4 && (u.indexOf(s) >= 0 || s.indexOf(u) >= 0)) return false;
            return true;
        });
        return out.length >= 2 ? out : pool;
    };

    /* 取最近一条你自己说的话 */
    window.__lastUserText = function () {
        try {
            var list = (typeof messages !== 'undefined' ? messages : []).filter(function (m) {
                return m && m.sender === 'user' && m.type !== 'system' && (m.text || m.image);
            });
            if (!list.length) return '';
            var m = list[list.length - 1];
            return m.text || '';
        } catch (e) { return ''; }
    };
})();
