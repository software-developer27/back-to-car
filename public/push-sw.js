// Closed-app meter alarm (PROTOCOL_SPEC revision 3, R46). Loaded into the service worker with
// importScripts (vite.config.ts). The optional push server sends an empty push at the lead time and
// at the meter end; this script shows the notification from the meter stored on this phone, so the
// server never learns what the alarm is about. It makes no network requests.
// TEXT is a copy of CONTENT section 8b (push.*); tests/content.test.ts checks that they match.
(function () {
  var TEXT = {
    title: 'Parking meter',
    soon: 'Ends in {min} min, at {time}.',
    end: 'Time is up. It ended at {time}.',
    generic: 'Check your parking meter.',
  };

  function fill(s, v) {
    return s.replace(/\{(\w+)\}/g, function (m, k) {
      return k in v ? String(v[k]) : m;
    });
  }
  function pad(n) {
    return (n < 10 ? '0' : '') + n;
  }
  function hhmm(ms) {
    var d = new Date(ms);
    return pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  /** The notification for the stored meter end (ms, or null) at time `now`. */
  function message(end, now) {
    if (typeof end !== 'number' || !isFinite(end)) return { title: TEXT.title, body: TEXT.generic, ended: false };
    var rem = end - now;
    if (rem > 30000) return { title: TEXT.title, body: fill(TEXT.soon, { min: Math.max(1, Math.round(rem / 60000)), time: hhmm(end) }), ended: false };
    return { title: TEXT.title, body: fill(TEXT.end, { time: hhmm(end) }), ended: true };
  }

  /** The active spot's meter end from the app's own database; null if there is none. */
  function activeMeterEnd() {
    return new Promise(function (resolve) {
      var req;
      try {
        req = indexedDB.open('back-to-car');
      } catch (e) {
        resolve(null);
        return;
      }
      // No database yet: do not create an empty one (the app's own upgrade must make it).
      req.onupgradeneeded = function () {
        req.transaction.abort();
      };
      req.onerror = function () {
        resolve(null);
      };
      req.onblocked = function () {
        resolve(null);
      };
      req.onsuccess = function () {
        var db = req.result;
        try {
          var q = db.transaction('spots').objectStore('spots').getAll();
          q.onsuccess = function () {
            var list = q.result || [];
            var end = null;
            for (var i = 0; i < list.length; i++) {
              var s = list[i];
              if (s && s.status === 'active' && typeof s.meterEnd === 'string') {
                var v = Date.parse(s.meterEnd);
                if (isFinite(v)) end = v;
              }
            }
            db.close();
            resolve(end);
          };
          q.onerror = function () {
            db.close();
            resolve(null);
          };
        } catch (e) {
          db.close();
          resolve(null);
        }
      };
    });
  }

  self.btcPushMessage = message;

  self.addEventListener('push', function (event) {
    event.waitUntil(
      activeMeterEnd().then(function (end) {
        var m = message(end, Date.now());
        return self.registration.showNotification(m.title, {
          body: m.body,
          tag: 'back-to-car-meter',
          renotify: true,
          requireInteraction: m.ended,
          icon: 'icons/icon-192.png',
          badge: 'icons/icon-192.png',
          vibrate: m.ended ? [700, 300, 700, 300, 700, 300, 1000] : [400, 200, 400],
          silent: false,
          data: { url: './' },
        });
      }),
    );
  });

  self.addEventListener('notificationclick', function (event) {
    event.notification.close();
    event.waitUntil(
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
        for (var i = 0; i < list.length; i++) if ('focus' in list[i]) return list[i].focus();
        return self.clients.openWindow ? self.clients.openWindow('./') : undefined;
      }),
    );
  });
})();
