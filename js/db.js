/* Harris Code Center: local data layer (IndexedDB).
   All records stay in this browser until you export a backup. */
(function () {
  "use strict";
  var DB_NAME = "harris-code-center";
  var DB_VERSION = 1;
  var STORES = ["projects", "jurisdictions", "codeDocs", "codeChunks", "assemblies", "details", "notes", "kv"];
  var dbPromise = null;

  function uid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "id-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
  }

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      if (!window.indexedDB) {
        reject(new Error("This browser cannot store data locally. Try a current version of Chrome, Edge, Firefox, or Safari."));
        return;
      }
      var req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function (e) {
        var db = e.target.result;
        STORES.forEach(function (name) {
          if (db.objectStoreNames.contains(name)) return;
          var store = db.createObjectStore(name, { keyPath: "id" });
          if (name === "codeChunks") store.createIndex("docId", "docId", { unique: false });
          if (name === "notes") store.createIndex("refId", "refId", { unique: false });
        });
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error("Could not open the local database.")); };
      req.onblocked = function () { reject(new Error("The local database is open in another tab. Close other copies of this app and reload.")); };
    });
    return dbPromise;
  }

  // Runs one request inside one transaction and resolves with its result.
  function request(store, mode, make) {
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(store, mode);
        var req = make(tx.objectStore(store));
        tx.oncomplete = function () { resolve(req ? req.result : undefined); };
        tx.onerror = function () { reject(tx.error || new Error("Database error in " + store + ".")); };
        tx.onabort = function () { reject(tx.error || new Error("Database save was cancelled in " + store + ".")); };
      });
    });
  }

  function getAll(store) {
    return request(store, "readonly", function (s) { return s.getAll(); }).then(function (rows) { return rows || []; });
  }
  function get(store, id) {
    return request(store, "readonly", function (s) { return s.get(id); });
  }
  function put(store, obj) {
    if (!obj.id) obj.id = uid();
    return request(store, "readwrite", function (s) { return s.put(obj); }).then(function () { return obj; });
  }
  function del(store, id) {
    return request(store, "readwrite", function (s) { return s.delete(id); });
  }
  function byIndex(store, index, value) {
    return request(store, "readonly", function (s) { return s.index(index).getAll(value); }).then(function (rows) { return rows || []; });
  }
  function clearStore(store) {
    return request(store, "readwrite", function (s) { return s.clear(); });
  }
  // Writes many records in one transaction.
  function putMany(store, rows) {
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(store, "readwrite");
        var s = tx.objectStore(store);
        rows.forEach(function (row) {
          if (!row.id) row.id = uid();
          s.put(row);
        });
        tx.oncomplete = function () { resolve(rows.length); };
        tx.onerror = function () { reject(tx.error || new Error("Could not save records.")); };
        tx.onabort = function () { reject(tx.error || new Error("Saving records was cancelled.")); };
      });
    });
  }

  function kvGet(key, fallback) {
    return get("kv", key).then(function (rec) { return rec ? rec.value : fallback; });
  }
  function kvSet(key, value) {
    return put("kv", { id: key, value: value });
  }

  function exportAll() {
    var out = { format: "harris-code-center-backup", version: 1, exportedAt: new Date().toISOString(), data: {} };
    return Promise.all(STORES.map(function (s) {
      return getAll(s).then(function (rows) { out.data[s] = rows; });
    })).then(function () { return out; });
  }

  function importAll(backup) {
    if (!backup || backup.format !== "harris-code-center-backup" || !backup.data) {
      return Promise.reject(new Error("This file is not a Harris Code Center backup."));
    }
    return Promise.all(STORES.map(function (s) { return clearStore(s); })).then(function () {
      return Promise.all(STORES.map(function (s) { return putMany(s, backup.data[s] || []); }));
    });
  }

  window.HCC = window.HCC || {};
  window.HCC.db = {
    STORES: STORES, uid: uid, open: open, getAll: getAll, get: get, put: put, del: del,
    byIndex: byIndex, putMany: putMany, clearStore: clearStore, kvGet: kvGet, kvSet: kvSet,
    exportAll: exportAll, importAll: importAll
  };
})();
