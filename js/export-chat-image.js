/* 导出对话长图：把一段聊天排成一张干净的图，存进相册 */
(function () {
    'use strict';

    var lastCanvas = null;
    var lastName = '';

    function el(id) { return document.getElementById(id); }
    function cssVar(name, fb) {
        var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
        return v || fb;
    }
    function allMsgs() {
        try { return (typeof messages !== 'undefined' && Array.isArray(messages)) ? messages : []; }
        catch (e) { return []; }
    }
    function partnerName() {
        try { return settings.partnerName || '对方'; } catch (e) { return '对方'; }
    }

    /* ---------- 样式 ---------- */
    function injectCSS() {
        if (el('ex-style')) return;
        var s = document.createElement('style');
        s.id = 'ex-style';
        s.textContent = [
            '#ex-mask{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.5);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px}',
            '#ex-sheet{width:100%;max-width:470px;max-height:88vh;background:var(--secondary-bg,#fff);border-radius:20px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.28)}',
            '#ex-head{display:flex;align-items:center;padding:16px 18px 8px;flex-shrink:0}',
            '#ex-head .t{font-size:16px;font-weight:800;color:var(--text-primary,#333)}',
            '#ex-head button{margin-left:auto;width:28px;height:28px;border:0;border-radius:50%;background:rgba(0,0,0,.05);color:var(--text-secondary,#999);cursor:pointer}',
            '#ex-chips{display:flex;gap:8px;padding:4px 18px 10px;flex-shrink:0;flex-wrap:wrap}',
            '.ex-chip{padding:7px 14px;border-radius:16px;border:1.5px solid var(--border-color,#eee);background:var(--primary-bg,#fafafa);color:var(--text-secondary,#888);font-size:12px;font-family:inherit;cursor:pointer}',
            '.ex-chip.on{border-color:var(--accent-color,#b48c64);color:var(--accent-color,#b48c64);background:rgba(var(--accent-color-rgb,180,140,100),.1);font-weight:700}',
            '#ex-preview{flex:1;overflow-y:auto;padding:0 18px;min-height:180px;display:flex;align-items:flex-start;justify-content:center}',
            '#ex-preview img{width:100%;border-radius:14px;box-shadow:0 6px 24px rgba(0,0,0,.12);display:block}',
            '#ex-tip{padding:16px;text-align:center;color:var(--text-secondary,#aaa);font-size:12px;line-height:1.8}',
            '#ex-foot{display:flex;gap:10px;padding:12px 18px calc(14px + env(safe-area-inset-bottom,0));border-top:1px solid var(--border-color,#eee);flex-shrink:0}',
            '#ex-foot button{flex:1;border:0;border-radius:12px;padding:12px;font-size:14px;font-weight:700;font-family:inherit;cursor:pointer}',
            '#ex-gen{background:var(--primary-bg,#f5f5f5);color:var(--text-primary,#333)}',
            '#ex-save{background:var(--accent-color,#b48c64);color:#fff}',
            '#ex-save:disabled{opacity:.45}'
        ].join('');
        document.head.appendChild(s);
    }

    /* ---------- 取消息 ---------- */
    var scope = 'today';
    function pick() {
        var list = allMsgs().filter(function (m) { return m && m.type !== 'system'; });
        if (scope === 'today') {
            var d = new Date();
            var s = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
            list = list.filter(function (m) { return new Date(m.timestamp).getTime() >= s; });
        } else if (scope === 'recent') {
            list = list.slice(-50);
        }
        return list;
    }

    /* ---------- 绘制 ---------- */
    function wrapText(ctx, text, maxW) {
        var lines = [], line = '';
        var chars = String(text).split('');
        for (var i = 0; i < chars.length; i++) {
            var ch = chars[i];
            if (ch === '\n') { lines.push(line); line = ''; continue; }
            var t = line + ch;
            if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = ch; }
            else line = t;
        }
        if (line) lines.push(line);
        return lines.length ? lines : [''];
    }

    function roundRect(ctx, x, y, w, h, r) {
        var rr = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + rr, y);
        ctx.arcTo(x + w, y, x + w, y + h, rr);
        ctx.arcTo(x + w, y + h, x, y + h, rr);
        ctx.arcTo(x, y + h, x, y, rr);
        ctx.arcTo(x, y, x + w, y, rr);
        ctx.closePath();
    }

    function build() {
        var msgs = pick();
        if (!msgs.length) return null;

        var W = 750, PAD = 44, AV = 62, GAP = 16, FS = 29, LH = 43, TS = 20;
        var maxBubble = W - PAD * 2 - AV - GAP - 40;
        var accent = cssVar('--accent-color', '#b48c64');
        var bgColor = cssVar('--primary-bg', '#f7f4ef');
        var textColor = cssVar('--text-primary', '#333');
        var sub = cssVar('--text-secondary', '#999');

        var c = document.createElement('canvas');
        var ctx = c.getContext('2d');
        var font = '400 ' + FS + 'px -apple-system, "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif';
        ctx.font = font;

        // 第一趟：算布局
        var items = [], y = PAD + 20, lastDay = null, lastSender = null, lastMin = -1;
        msgs.forEach(function (m) {
            var isUser = m.sender === 'user';
            var rawText = m.image ? '[图片]' : String(m.text || '');
            if (!rawText.trim()) return;

            var d = new Date(m.timestamp);
            var dayKey = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
            if (dayKey !== lastDay) {
                items.push({ kind: 'day', text: fmtDay(d), y: y });
                y += 64;
                lastDay = dayKey;
            }

            ctx.font = font;
            var lines = wrapText(ctx, rawText, maxBubble);
            var textW = 0;
            lines.forEach(function (L) { textW = Math.max(textW, ctx.measureText(L).width); });
            var quoteH = (m.replyTo && m.replyTo.text) ? 48 : 0;
            var bubbleW = Math.min(maxBubble, Math.max(textW + 44, 90));
            var bubbleH = lines.length * LH + 34 + quoteH;

            var d2 = new Date(m.timestamp);
            var minKey = d2.getFullYear() + '' + d2.getMonth() + d2.getDate() + d2.getHours() + d2.getMinutes();
            var same = (m.sender === lastSender) && (minKey === lastMin);
            lastSender = m.sender; lastMin = minKey;

            items.push({
                kind: 'msg', isUser: isUser, lines: lines, noAvatar: same,
                bubbleW: bubbleW, bubbleH: bubbleH,
                y: y, h: Math.max(bubbleH, AV),
                time: fmtTime(d), hasQuote: !!m.replyTo, quoteText: m.replyTo ? m.replyTo.text : ''
            });
            y += Math.max(bubbleH, AV) + 46;
        });

        var H = y + PAD;
        c.width = W * 2; c.height = H * 2;
        ctx.scale(2, 2);
        ctx.textBaseline = 'top';

        // 背景
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, W, H);

        // 绘制
        items.forEach(function (it) {
            if (it.kind === 'day') {
                ctx.font = '400 22px -apple-system, "PingFang SC", "Noto Sans SC", sans-serif';
                ctx.fillStyle = sub;
                ctx.textAlign = 'center';
                ctx.fillText('·  ' + it.text + '  ·', W / 2, it.y + 14);
                ctx.textAlign = 'left';
                return;
            }

            var isUser = it.isUser;
            var avX = isUser ? W - PAD - AV : PAD;
            var bubbleX = isUser ? (W - PAD - AV - GAP - it.bubbleW) : (PAD + AV + GAP);

            // 头像（连续消息只画第一个）
            if (!it.noAvatar) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(avX + AV / 2, it.y + AV / 2, AV / 2, 0, Math.PI * 2);
            ctx.fillStyle = isUser ? 'rgba(var(--x),0)' : '#e9e4dc';
            ctx.fillStyle = isUser ? accent : '#e9e4dc';
            ctx.globalAlpha = isUser ? 0.85 : 1;
            ctx.fill();
            ctx.globalAlpha = 1;
            ctx.restore();
            // 头像里的首字
            ctx.font = '600 24px -apple-system, "PingFang SC", sans-serif';
            ctx.fillStyle = isUser ? '#fff' : '#b9b2a8';
            ctx.textAlign = 'center';
            ctx.fillText(isUser ? '我' : (partnerName().slice(0, 1) || '他'), avX + AV / 2, it.y + AV / 2 - 12);
            ctx.textAlign = 'left';
            }

            // 气泡
            ctx.save();
            ctx.shadowColor = 'rgba(0,0,0,0.06)';
            ctx.shadowBlur = 14;
            ctx.shadowOffsetY = 4;
            roundRect(ctx, bubbleX, it.y, it.bubbleW, it.bubbleH, 26);
            ctx.fillStyle = isUser ? accent : '#ffffff';
            ctx.fill();
            ctx.restore();

            // 引用
            var textTop = it.y + 17;
            if (it.hasQuote && it.quoteText) {
                ctx.font = '400 22px -apple-system, "PingFang SC", sans-serif';
                var qs = String(it.quoteText).slice(0, 18);
                var qw = Math.min(it.bubbleW - 30, ctx.measureText(qs).width + 24);
                ctx.fillStyle = isUser ? 'rgba(255,255,255,.45)' : 'rgba(0,0,0,.06)';
                roundRect(ctx, bubbleX + 14, textTop, qw, 40, 10);
                ctx.fill();
                ctx.fillStyle = isUser ? 'rgba(255,255,255,.8)' : sub;
                ctx.fillText(qs, bubbleX + 24, textTop + 9);
                textTop += 48;
            }

            // 文字
            ctx.font = font;
            ctx.fillStyle = isUser ? '#ffffff' : textColor;
            it.lines.forEach(function (L, i) {
                ctx.fillText(L, bubbleX + 22, textTop + i * LH);
            });

            // 时间
            ctx.font = '400 ' + TS + 'px -apple-system, "PingFang SC", sans-serif';
            ctx.fillStyle = 'rgba(150,145,138,0.85)';
            ctx.textAlign = isUser ? 'right' : 'left';
            ctx.fillText(it.time, isUser ? (W - PAD - AV - 6) : (PAD + AV + 6), it.y + it.h + 8);
            ctx.textAlign = 'left';
        });

        // 底部小字
        ctx.font = '400 20px -apple-system, "PingFang SC", sans-serif';
        ctx.fillStyle = 'rgba(160,155,148,0.7)';
        ctx.textAlign = 'center';
        ctx.fillText('传讯 · ' + new Date().toLocaleDateString('zh-CN'), W / 2, H - 26);
        ctx.textAlign = 'left';

        return c;
    }

    function fmtDay(d) {
        var t = new Date();
        var same = d.getFullYear() === t.getFullYear() && d.getMonth() === t.getMonth() && d.getDate() === t.getDate();
        if (same) return '今天';
        return (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日';
    }
    function fmtTime(d) {
        return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    }

    /* ---------- 面板 ---------- */
    function open() {
        injectCSS();
        var mask = el('ex-mask');
        if (!mask) {
            mask = document.createElement('div');
            mask.id = 'ex-mask';
            mask.innerHTML = '<div id="ex-sheet">' +
                '<div id="ex-head"><div class="t">导出对话图</div><button id="ex-close">✕</button></div>' +
                '<div id="ex-chips">' +
                '  <button class="ex-chip on" data-s="today">今天</button>' +
                '  <button class="ex-chip" data-s="recent">最近 50 条</button>' +
                '  <button class="ex-chip" data-s="all">全部</button>' +
                '</div>' +
                '<div id="ex-preview"><div id="ex-tip">选好范围，点下面的「生成图片」<br>生成后长按图或者点保存</div></div>' +
                '<div id="ex-foot"><button id="ex-gen">生成图片</button><button id="ex-save" disabled>保存到相册</button></div>' +
                '</div>';
            document.body.appendChild(mask);
            mask.addEventListener('click', function (e) { if (e.target === mask) close(); });
            el('ex-close').onclick = close;
            el('ex-gen').onclick = generate;
            el('ex-save').onclick = saveImg;
            mask.querySelectorAll('.ex-chip').forEach(function (b) {
                b.onclick = function () {
                    mask.querySelectorAll('.ex-chip').forEach(function (x) { x.classList.remove('on'); });
                    b.classList.add('on');
                    scope = b.dataset.s;
                    lastCanvas = null;
                    el('ex-save').disabled = true;
                    el('ex-preview').innerHTML = '<div id="ex-tip">选好范围，点下面的「生成图片」</div>';
                };
            });
        }
        mask.style.display = 'flex';
    }
    function close() {
        var m = el('ex-mask');
        if (m) m.style.display = 'none';
    }

    function generate() {
        var box = el('ex-preview');
        box.innerHTML = '<div id="ex-tip">正在画图…</div>';
        setTimeout(function () {
            var c = null;
            try { c = build(); } catch (e) {
                box.innerHTML = '<div id="ex-tip">生成失败：' + e.message + '</div>';
                return;
            }
            if (!c) {
                box.innerHTML = '<div id="ex-tip">这一段里没有消息，换个范围试试</div>';
                return;
            }
            lastCanvas = c;
            var url = c.toDataURL('image/png');
            lastName = '传讯对话_' + new Date().toISOString().slice(0, 10) + '.png';
            box.innerHTML = '<img src="' + url + '" alt="对话图">';
            box.scrollTop = 0;
            el('ex-save').disabled = false;
        }, 60);
    }

    function saveImg() {
        if (!lastCanvas) return;
        try {
            lastCanvas.toBlob(function (blob) {
                if (!blob) { alert('生成失败，试试范围小一点'); return; }
                var a = document.createElement('a');
                a.href = URL.createObjectURL(blob);
                a.download = lastName;
                document.body.appendChild(a);
                a.click();
                setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
                if (typeof showNotification === 'function') showNotification('图已经生成，去相册或下载里看看', 'success', 2200);
            }, 'image/png');
        } catch (e) { alert('保存失败：' + e.message); }
    }

    window.openExportChat = open;

    function mountBtn() {
        if (el('export-chat-btn')) return;
        var anchor = el('scene-btn') || el('theme-toggle');
        if (!anchor || !anchor.parentNode) return;
        var btn = document.createElement('button');
        btn.id = 'export-chat-btn';
        btn.className = 'action-btn';
        btn.title = '导出对话图';
        btn.innerHTML = '<i class="fas fa-camera-retro"></i>';
        btn.onclick = open;
        anchor.parentNode.insertBefore(btn, anchor);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(mountBtn, 900); });
    else setTimeout(mountBtn, 900);
})();
