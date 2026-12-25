self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open('app').then(c => c.put(u.pathname, copy)); }
    return r;
  }).catch(() => caches.match(u.pathname)));
});
