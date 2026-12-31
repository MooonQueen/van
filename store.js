/* Van: saves on this phone only (IndexedDB). */
(function () {
  'use strict';
  let db = null;
  const open = () => new Promise((ok, no) => { const r = indexedDB.open('van', 1); r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('photos'); }; r.onsuccess = () => { db = r.result; db.onversionchange = () => db.close(); ok(db); }; r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked')); });
  const run = (stores, mode, fn) => new Promise((ok, no) => { let out; const t = db.transaction(stores, mode); t.oncomplete = () => ok(out && 'result' in out ? out.result : out); t.onerror = t.onabort = () => no(t.error); out = fn(t); });
  self.Store = {
    open, ready: () => !!db,
    load: () => run('kv', 'readonly', (t) => t.objectStore('kv').get('state')),
    save: (s, photo) => run(['kv', 'photos'], 'readwrite', (t) => { if (photo) t.objectStore('photos').put(photo.data, photo.id); return t.objectStore('kv').put(s, 'state'); }),
    keep: (k, v) => run('kv', 'readwrite', (t) => v ? t.objectStore('kv').put(v, k) : t.objectStore('kv').delete(k)),
    kept: (k) => run('kv', 'readonly', (t) => t.objectStore('kv').get(k)),
    photo: (id) => run('photos', 'readonly', (t) => t.objectStore('photos').get(id)),
    dropPhoto: (id) => run('photos', 'readwrite', (t) => t.objectStore('photos').delete(id)),
    photoIds: () => run('photos', 'readonly', (t) => t.objectStore('photos').getAllKeys()),
    replace: (s, photos) => run(['kv', 'photos'], 'readwrite', (t) => { const p = t.objectStore('photos'); p.clear(); photos.forEach((x) => p.put(x.data, x.id)); return t.objectStore('kv').put(s, 'state'); }),
  };
})();
