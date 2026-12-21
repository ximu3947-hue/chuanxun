/* 字卡使用次数统计：哥每次从字卡库里说出一句，这句的次数 +1
   数据存在 localStorage，键名 replyUseCount */
(function () {
  'use strict';

  var STORE_KEY = 'replyUseCount';
  var cache = null;
  var timer = null;

  function load() {
    if (cache) return cache;
    try {
      cache = JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
      if (!cache || typeof cache !== 'object') cache = {};
    } catch (e) {
      cache = {};
    }
    return cache;
  }

  function flush() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(load())); } catch (e) {}
  }

  function key(text) {
    return String(text || '').trim().slice(0, 80);
  }

  window._repBump = function (text) {
    var k = key(text);
    if (!k) return;
    var m = load();
    m[k] = (m[k] || 0) + 1;
    if (!timer) {
      timer = setTimeout(function () { timer = null; flush(); }, 1200);
    }
  };

  window._repGet = function (text) {
    var m = load();
    return m[key(text)] || 0;
  };

  window._repClear = function () {
    cache = {};
    flush();
  };
})();
