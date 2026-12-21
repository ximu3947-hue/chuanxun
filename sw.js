/* 极简 Service Worker：只为让「添加到主屏幕」变成真正的独立应用。
   不做任何缓存，保证每次打开都是最新版本。 */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function () { /* 透传，交给浏览器默认网络处理 */ });
