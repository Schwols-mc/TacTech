// Sayfaya sadece Transfermarkt, Google (giriş + Drive) ve Video Analiz köprülerini açar (başka Node erişimi yok)
const { contextBridge, ipcRenderer, webUtils } = require('electron');
contextBridge.exposeInMainWorld('tactechNative', {
  version: 1,
  tmFetch: (url, form) => ipcRenderer.invoke('tm-fetch', url, false, form || null),
  tmFetchImage: (url) => ipcRenderer.invoke('tm-fetch', url, true),
  // Video Analiz: yalnızca seçilen videolar ve TacTech'in Video Analiz klasörü
  va: {
    url: (p) => 'ttvideo://v/' + encodeURIComponent(String(p)),
    pick: (multi) => ipcRenderer.invoke('va-pick', !!multi),
    pathOf: (file) => { try { return webUtils.getPathForFile(file) || ''; } catch (e) { return ''; } },
    allow: (p) => ipcRenderer.invoke('va-allow', p),
    apick: () => ipcRenderer.invoke('va-apick'),
    recSave: (name, data) => ipcRenderer.invoke('va-rec-save', name, data),
    driveUp: (jobId, p, folders, name) => ipcRenderer.invoke('va-drive-upload', jobId, p, folders, name),
    driveText: (folders, name, text) => ipcRenderer.invoke('va-drive-text', folders, name, text),
    driveCancel: (jobId) => ipcRenderer.invoke('va-drive-cancel', jobId),
    driveTrash: (ids) => ipcRenderer.invoke('va-drive-trash', ids),
    onDriveProg: (fn) => { ipcRenderer.removeAllListeners('va-drive-prog'); ipcRenderer.on('va-drive-prog', (ev, id, pc) => fn(id, pc)); },
    stat: (p) => ipcRenderer.invoke('va-stat', p),
    // Saha tanıma modeli (otomatik referans)
    kpStatus: () => ipcRenderer.invoke('va-kp-status'),
    kpGet: () => ipcRenderer.invoke('va-kp-get'),
    kpCancel: () => ipcRenderer.invoke('va-kp-cancel'),
    kpPick: () => ipcRenderer.invoke('va-kp-pick'),
    kpRun: (data, w, h) => ipcRenderer.invoke('va-kp-run', data, w, h),
    // Oyuncu maskesi modeli (çizimin oyuncunun arkasından geçmesi)
    kmStatus: () => ipcRenderer.invoke('va-km-status'),
    kmGet: () => ipcRenderer.invoke('va-km-get'),
    kmCancel: () => ipcRenderer.invoke('va-km-cancel'),
    kmPick: () => ipcRenderer.invoke('va-km-pick'),
    kmRun: (data) => ipcRenderer.invoke('va-km-run', data),
    onKmProg: (fn) => { ipcRenderer.removeAllListeners('va-km-prog'); ipcRenderer.on('va-km-prog', (ev, pc) => fn(pc)); },
    // Arka plan işçisi: ağır görüntü hesabı ayrı süreçte (arayüz beklemesin). wkOpen/wkPost/wkClose/onWk ana pencerede, wkReply/onWkJob işçide kullanılır
    wkInfo: () => ipcRenderer.invoke('va-wk-info'),
    wkOpen: (i, o) => ipcRenderer.invoke('va-wk-open', i, o || null),
    wkPost: (i, m) => ipcRenderer.send('va-wk-post', i, m),
    wkClose: (i) => ipcRenderer.send('va-wk-close', i),
    onWk: (fn) => { ipcRenderer.removeAllListeners('va-wk-msg'); ipcRenderer.on('va-wk-msg', (ev, i, m) => fn(i, m)); },
    wkReply: (m) => ipcRenderer.send('va-wk-reply', m),
    onWkJob: (fn) => { ipcRenderer.removeAllListeners('va-wk-job'); ipcRenderer.on('va-wk-job', (ev, m) => fn(m)); },
    onKpProg: (fn) => { ipcRenderer.removeAllListeners('va-kp-prog'); ipcRenderer.on('va-kp-prog', (ev, pc) => fn(pc)); },
    relocate: (name, others) => ipcRenderer.invoke('va-relocate', name, others || []),
    libDir: () => ipcRenderer.invoke('va-libdir'),
    outOpen: (sub, name) => ipcRenderer.invoke('va-out-open', sub, name),
    outWrite: (id, pos, data) => ipcRenderer.invoke('va-out-write', id, pos, data),
    outClose: (id, ok) => ipcRenderer.invoke('va-out-close', id, !!ok),
    show: (p) => ipcRenderer.invoke('va-show', p),
    download: (p) => ipcRenderer.invoke('va-download', p),
    remove: (p) => ipcRenderer.invoke('va-delete', p),
    busy: (b) => ipcRenderer.invoke('va-busy', !!b),
    dataPut: (n, t) => ipcRenderer.invoke('va-data-put', n, t),
    dataGet: (n) => ipcRenderer.invoke('va-data-get', n),
    dataDel: (n) => ipcRenderer.invoke('va-data-del', n)
  },
  google: {
    platform: 'windows',
    signIn: () => ipcRenderer.invoke('g-signin'),
    status: () => ipcRenderer.invoke('g-status'),
    token: () => ipcRenderer.invoke('g-token'),
    signOut: () => ipcRenderer.invoke('g-signout'),
    fetch: (url, opts) => ipcRenderer.invoke('g-fetch', url, opts)
  }
});
