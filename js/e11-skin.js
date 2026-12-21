/* ===== e11 聊天皮肤：粉色手绘 ===== */
(function () {
  'use strict';
  var LS = window.localStorage;

  function skinOn() {
    var v = LS.getItem('e11.skin');
    return v === null ? true : v === 'pink';
  }
  function partnerName() {
    try {
      return (typeof settings !== 'undefined' && settings.partnerName) ? settings.partnerName : '梦角';
    } catch (e) {
      var el = document.getElementById('partner-name');
      return (el && el.textContent.trim()) || '梦角';
    }
  }

  function addBack() {
    var inner = document.querySelector('.header-inner');
    if (!inner || inner.querySelector('.e11-back-btn')) return;
    var b = document.createElement('button');
    b.className = 'e11-back-btn';
    b.title = '回首页';
    b.innerHTML = '<i class="fas fa-chevron-left"></i>';
    b.addEventListener('click', function () {
      if (window._e11HomeShow) window._e11HomeShow();
      else location.reload();
    });
    inner.insertBefore(b, inner.firstChild);
  }

  function addWave() {
    var area = document.querySelector('.main-chat-area');
    if (!area || area.querySelector('.e11-wave')) return;
    var d = document.createElement('div');
    d.className = 'e11-wave';
    d.textContent = '思念的电波已连接';
    area.insertBefore(d, area.firstChild);
  }

  function tagSenders() {
    var list = document.querySelectorAll('#chat-container .message-wrapper.received');
    Array.prototype.forEach.call(list, function (w) {
      if (w.querySelector('.e11-sender-tag')) return;
      var cw = w.querySelector('.message-content-wrapper');
      if (!cw) return;
      var s = document.createElement('div');
      s.className = 'e11-sender-tag';
      s.textContent = partnerName();
      cw.insertBefore(s, cw.firstChild);
    });
  }

  var obs = null;
  function startObserve() {
    var c = document.getElementById('chat-container');
    if (!c || obs) return;
    obs = new MutationObserver(function () { tagSenders(); });
    obs.observe(c, { childList: true, subtree: true });
  }

  function apply() {
    if (skinOn()) document.body.classList.add('e11-skin');
    else document.body.classList.remove('e11-skin');
    addBack();
    addWave();
    tagSenders();
    startObserve();
  }

  function boot() {
    apply();
    setInterval(apply, 2500);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 1200); });
  } else setTimeout(boot, 1200);

  window._e11SetSkin = function (on) {
    LS.setItem('e11.skin', on ? 'pink' : 'plain');
    apply();
  };
})();
