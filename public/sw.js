/* Exam Room — service worker: phone notifications for new exams */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : '' }; }
  const title = d.title || 'Exam Room';
  e.waitUntil(self.registration.showNotification(title, {
    body: d.body || 'You have a new update',
    icon: 'icon-192.png',
    badge: 'badge-72.png',
    tag: d.tag || 'exam-room',
    renotify: true,
    vibrate: [120, 60, 120],
    data: { url: d.url || '/#/student' }
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/#/student', self.location.origin).href;
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) {
      if (new URL(c.url).origin !== self.location.origin) continue;
      try { await c.focus(); } catch (x) {}
      try { if ('navigate' in c) await c.navigate(url); else c.postMessage({ go: url }); } catch (x) { c.postMessage({ go: url }); }
      return;
    }
    await self.clients.openWindow(url);
  })());
});
