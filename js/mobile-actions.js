/* 手机长按消息：把只有 hover 才出现的操作条调出来（收藏 / 回复 / 删除 / 复制） */
(function () {
    'use strict';

    var timer = null;
    var LONG = 460;

    function css() {
        if (document.getElementById('ma-style')) return;
        var s = document.createElement('style');
        s.id = 'ma-style';
        s.textContent = [
            '.message-meta-actions.show{opacity:1!important;transform:translateY(0)!important;}',
            '.message-meta-actions{transition:opacity .18s ease, transform .18s ease;}',
            '.meta-action-btn{cursor:pointer;}',
            '.message-wrapper.ma-longpressing{background:rgba(var(--accent-color-rgb),.05);border-radius:14px;}'
        ].join('');
        document.head.appendChild(s);
    }

    function hideAll() {
        document.querySelectorAll('.message-meta-actions.show').forEach(function (e) { e.classList.remove('show'); });
        document.querySelectorAll('.message-wrapper.ma-longpressing').forEach(function (e) { e.classList.remove('ma-longpressing'); });
    }

    function clearTimer() {
        if (timer) { clearTimeout(timer); timer = null; }
    }

    function bind() {
        css();

        document.addEventListener('touchstart', function (e) {
            var wrapper = e.target.closest ? e.target.closest('.message-wrapper') : null;
            if (!wrapper) return;
            clearTimer();
            timer = setTimeout(function () {
                timer = null;
                hideAll();
                var bar = wrapper.querySelector('.message-meta-actions');
                if (bar) {
                    bar.classList.add('show');
                    wrapper.classList.add('ma-longpressing');
                    if (navigator.vibrate) { try { navigator.vibrate(12); } catch (err) {} }
                }
            }, LONG);
        }, { passive: true });

        document.addEventListener('touchmove', function () { clearTimer(); }, { passive: true });
        document.addEventListener('touchend', function () { clearTimer(); }, { passive: true });
        document.addEventListener('touchcancel', function () { clearTimer(); }, { passive: true });

        // 长按时别弹出浏览器的「保存图片 / 复制」
        document.addEventListener('contextmenu', function (e) {
            if (e.target.closest && e.target.closest('.message-wrapper')) e.preventDefault();
        });

        // 点空白处收起；点操作按钮后也收起
        document.addEventListener('click', function (e) {
            var inBar = e.target.closest && e.target.closest('.message-meta-actions');
            var isBtn = e.target.closest && e.target.closest('.meta-action-btn');
            if (isBtn) { setTimeout(hideAll, 60); return; }
            if (!inBar) hideAll();
        });
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
    else bind();
})();
