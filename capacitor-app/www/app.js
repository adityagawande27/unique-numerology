(() => {
  'use strict';

  const DOCS_KEY = 'numerology_docs_v1';
  const LEGACY_DRAFT_KEY = 'numerology_worksheet_draft_v1';
  const INK_RGB = [20 / 255, 77 / 255, 35 / 255]; // #144d23
  const TEMPLATE_PATH = './assets/template.jpg';
  const CUSTOM_FONT_PATH = null; // e.g. './fonts/NotoSerif-Bold.ttf' (must be TTF/OTF)
  const MAX_DATA_URL_BYTES = 2 * 1024 * 1024; // ~2 MB cap for data: download links
  const SAVE_DEBOUNCE_MS = 220;

  // Detect iPadOS (including desktop-mode UA), iOS, and Safari
  const isAppleMobile =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isSafari =
    /^((?!chrome|android|crios|fxios|edgios).)*safari/i.test(navigator.userAgent);
  const useWebKitSafeDownload = isAppleMobile || isSafari;

  // Optional native Capacitor bridge (enabled automatically inside iOS/Android shells)
  function getCapacitorNativePlugins() {
    const cap = window.Capacitor;
    if (!cap || typeof cap.isNativePlatform !== 'function' || !cap.isNativePlatform()) {
      return null;
    }
    const plugins = cap.Plugins || {};
    if (plugins.Filesystem && plugins.Share) {
      return { Filesystem: plugins.Filesystem, Share: plugins.Share };
    }
    return null;
  }

  async function saveAndShareViaCapacitor(bytes, filename, title) {
    const native = getCapacitorNativePlugins();
    if (!native) return false;
    const result = await native.Filesystem.writeFile({
      path: filename,
      data: bytesToBase64(bytes),
      directory: 'CACHE',
      recursive: true,
    });
    await native.Share.share({
      title: title || filename,
      url: result.uri,
      dialogTitle: title || filename,
    });
    return true;
  }

  // Normalized coordinates measured on the 873 x 1600 template image.
  const FIELDS = [
    // --- Client Details ---
    { id: 'client_name', type: 'text', x: 0.3528, y: 0.2869, w: 0.5590, h: 0.0150, baselinePct: 0.3019, fontSizePct: 0.0225 },
    { id: 'dob',         type: 'text', x: 0.3505, y: 0.3119, w: 0.1420, h: 0.0150, baselinePct: 0.3269, fontSizePct: 0.0210 },
    { id: 'mobile',      type: 'tel',  x: 0.6690, y: 0.3119, w: 0.2108, h: 0.0150, baselinePct: 0.3269, fontSizePct: 0.0210 },
    { id: 'place',       type: 'text', x: 0.2864, y: 0.3363, w: 0.2360, h: 0.0150, baselinePct: 0.3513, fontSizePct: 0.0215 },
    { id: 'tob',         type: 'text', x: 0.7721, y: 0.3363, w: 0.1443, h: 0.0150, baselinePct: 0.3513, fontSizePct: 0.0210 },
    { id: 'visit_date',  type: 'text', x: 0.3700, y: 0.3594, w: 0.5407, h: 0.0150, baselinePct: 0.3744, fontSizePct: 0.0215 },

    // --- Blank Lo Shu Grid (4-9-2 / 3-5-7 / 8-1-6) ---
    { id: 'grid_4', type: 'cell', x: 0.4124, y: 0.4419, w: 0.0871, h: 0.0425, fontSizePct: 0.044 },
    { id: 'grid_9', type: 'cell', x: 0.5063, y: 0.4419, w: 0.0871, h: 0.0425, fontSizePct: 0.044 },
    { id: 'grid_2', type: 'cell', x: 0.6002, y: 0.4419, w: 0.0848, h: 0.0425, fontSizePct: 0.044 },
    { id: 'grid_3', type: 'cell', x: 0.4124, y: 0.4894, w: 0.0871, h: 0.0419, fontSizePct: 0.044 },
    { id: 'grid_5', type: 'cell', x: 0.5063, y: 0.4894, w: 0.0871, h: 0.0419, fontSizePct: 0.044 },
    { id: 'grid_7', type: 'cell', x: 0.6002, y: 0.4894, w: 0.0848, h: 0.0419, fontSizePct: 0.044 },
    { id: 'grid_8', type: 'cell', x: 0.4124, y: 0.5363, w: 0.0871, h: 0.0419, fontSizePct: 0.044 },
    { id: 'grid_1', type: 'cell', x: 0.5063, y: 0.5363, w: 0.0871, h: 0.0419, fontSizePct: 0.044 },
    { id: 'grid_6', type: 'cell', x: 0.6002, y: 0.5363, w: 0.0848, h: 0.0419, fontSizePct: 0.044 },

    // --- Key Numbers ---
    { id: 'life_path',     type: 'text', center: true, x: 0.8591, y: 0.4300, w: 0.0756, h: 0.0138, baselinePct: 0.4438, fontSizePct: 0.0215 },
    { id: 'destiny',       type: 'text', center: true, x: 0.8797, y: 0.4538, w: 0.0550, h: 0.0138, baselinePct: 0.4675, fontSizePct: 0.0215 },
    { id: 'lucky',         type: 'text', center: true, x: 0.8477, y: 0.4775, w: 0.0871, h: 0.0138, baselinePct: 0.4913, fontSizePct: 0.0215 },
    { id: 'personal_year', type: 'text', center: true, x: 0.8419, y: 0.5000, w: 0.1019, h: 0.0138, baselinePct: 0.5138, fontSizePct: 0.0215 },
    {
      id: 'observation',
      type: 'multiline',
      x: 0.7331,
      y: 0.5475,
      w: 0.2016,
      h: 0.0413,
      fontSizePct: 0.0175,
      lineStepPct: 0.0141,
      lineBaselinesY: [0.5594, 0.5731, 0.5875],
      maxLines: 3,
    },

    // --- Name Spelling Correction ---
    { id: 'current_name',   type: 'text', x: 0.2932, y: 0.6450, w: 0.6140, h: 0.0150, baselinePct: 0.6600, fontSizePct: 0.0225 },
    { id: 'corrected_name', type: 'text', x: 0.3414, y: 0.6656, w: 0.5956, h: 0.0150, baselinePct: 0.6806, fontSizePct: 0.0225 },

    // --- Remedy Points (6 lines) ---
    {
      id: 'remedy_points',
      type: 'multiline',
      x: 0.0779,
      y: 0.7394,
      w: 0.8385,
      h: 0.0813,
      fontSizePct: 0.0185,
      lineStepPct: 0.0134,
      lineBaselinesY: [0.7513, 0.7631, 0.7775, 0.7913, 0.8050, 0.8181],
      maxLines: 6,
    },
  ];

  const CHALDEAN = {
    A:1, I:1, J:1, Q:1, Y:1,
    B:2, K:2, R:2,
    C:3, G:3, L:3, S:3,
    D:4, M:4, T:4,
    E:5, H:5, N:5, X:5,
    U:6, V:6, W:6,
    O:7, Z:7,
    F:8, P:8,
  };

  const PYTHAGOREAN = {
    A:1, J:1, S:1,
    B:2, K:2, T:2,
    C:3, L:3, U:3,
    D:4, M:4, V:4,
    E:5, N:5, W:5,
    F:6, O:6, X:6,
    G:7, P:7, Y:7,
    H:8, Q:8, Z:8,
    I:9, R:9,
  };

  const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // --- DOM References: Home View ---
  const homeView = document.getElementById('home-view');
  const editorView = document.getElementById('editor-view');
  const importFileInput = document.getElementById('import-file-input');
  const btnNewWorksheet = document.getElementById('btn-new-worksheet');
  const btnImportDraft = document.getElementById('btn-import-draft');
  const btnToggleView = document.getElementById('btn-toggle-view');
  const iconViewGrid = document.getElementById('icon-view-grid');
  const iconViewList = document.getElementById('icon-view-list');
  const btnSort = document.getElementById('btn-sort');
  const btnSortLabel = document.getElementById('btn-sort-label');
  const btnToggleSearch = document.getElementById('btn-toggle-search');
  const searchBarWrap = document.getElementById('search-bar-wrap');
  const searchInput = document.getElementById('search-input');
  const btnSearchClear = document.getElementById('btn-search-clear');
  const recentsCountEl = document.getElementById('recents-count');
  const recentsGrid = document.getElementById('recents-grid');
  const recentsEmpty = document.getElementById('recents-empty');
  const emptyTitle = document.getElementById('empty-title');
  const emptyBody = document.getElementById('empty-body');
  const btnEmptyAction = document.getElementById('btn-empty-action');
  const btnUseTemplate = document.getElementById('btn-use-template');
  const settingsStorageInfo = document.getElementById('settings-storage-info');
  const btnExportBackup = document.getElementById('btn-export-backup');
  const btnSettingsImport = document.getElementById('btn-settings-import');
  const btnClearAllDocs = document.getElementById('btn-clear-all-docs');
  const navTabs = Array.from(document.querySelectorAll('.nav-tab'));
  const tabPanels = {
    recents: document.getElementById('tab-recents'),
    templates: document.getElementById('tab-templates'),
    settings: document.getElementById('tab-settings'),
  };
  const cardActionModal = document.getElementById('card-action-modal');
  const cardActionTitle = document.getElementById('card-action-title');
  const cardActionSubtitle = document.getElementById('card-action-subtitle');
  const btnCloseActionModal = document.getElementById('btn-close-action-modal');
  const btnActionOpen = document.getElementById('btn-action-open');
  const btnActionDuplicate = document.getElementById('btn-action-duplicate');
  const btnActionDelete = document.getElementById('btn-action-delete');
  const homeToast = document.getElementById('home-toast');

  // --- DOM References: Editor View ---
  const btnBackRecents = document.getElementById('btn-back-recents');
  const editorDocTitle = document.getElementById('editor-doc-title');
  const saveStatusEl = document.getElementById('save-status');
  const sheet = document.getElementById('sheet');
  const templateImg = document.getElementById('template-img');
  const overlayLayer = document.getElementById('overlay-layer');
  const statusBanner = document.getElementById('status-banner');
  const btnAutofill = document.getElementById('btn-autofill');
  const btnCalibrate = document.getElementById('btn-calibrate');
  const btnClear = document.getElementById('btn-clear');
  const btnExport = document.getElementById('btn-export');
  const genderSelect = document.getElementById('gender-select');
  const includeDerivedChk = document.getElementById('include-derived');
  const sumCurrentEl = document.getElementById('sum-current');
  const sumCorrectedEl = document.getElementById('sum-corrected');

  // --- State ---
  let docs = [];
  let activeDocId = null;
  let actionTargetDocId = null;
  let viewMode = 'grid'; // 'grid' | 'list'
  let sortMode = 'newest'; // 'newest' | 'name'
  let searchQuery = '';
  let aspectRatio = 1600 / 873;
  let statusTimer = null;
  let toastTimer = null;
  let saveTimer = null;
  let hasUnsavedChanges = false;
  let inputsBuilt = false;
  let isExporting = false;
  let templateBytesCache = null;

  // Show Calibration button only when ?calibrate=1 is present in URL
  const calibrateEnabled = new URLSearchParams(window.location.search).get('calibrate') === '1';
  if (btnCalibrate) btnCalibrate.hidden = !calibrateEnabled;

  // Retain recent blob URLs instead of revoking on pagehide / immediately
  const activeBlobUrls = [];
  function trackBlobUrl(url) {
    activeBlobUrls.push(url);
    while (activeBlobUrls.length > 6) {
      const old = activeBlobUrls.shift();
      try { URL.revokeObjectURL(old); } catch (_) {}
    }
    return url;
  }

  // Convert Uint8Array to base64 in 16 KB chunks (safe for WebKit call-stack limits)
  function bytesToBase64(uint8) {
    const chunkSize = 0x4000;
    let binary = '';
    for (let i = 0; i < uint8.length; i += chunkSize) {
      binary += String.fromCharCode.apply(null, uint8.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  }

  function showToast(message, isError = false, duration = 2600) {
    homeToast.textContent = message;
    homeToast.classList.toggle('is-error', isError);
    homeToast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { homeToast.hidden = true; }, duration);
  }

  function showStatus(message, isError = false, autoHideMs = null) {
    statusBanner.textContent = message;
    statusBanner.classList.toggle('error', isError);
    statusBanner.hidden = false;
    clearTimeout(statusTimer);
    if (autoHideMs !== 0) {
      statusTimer = setTimeout(
        () => { statusBanner.hidden = true; },
        autoHideMs ?? (isError ? 9000 : 5000)
      );
    }
  }

  function getEl(id) {
    return document.getElementById(`field-${id}`);
  }

  function nextFrame() {
    return new Promise((resolve) => setTimeout(resolve, 25));
  }

  function withTimeout(promise, ms, label) {
    let timer = null;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${label} timed out after ${Math.round(ms / 1000)}s.`)), ms);
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
  }

  async function fetchBytesWithTimeout(url, ms, label) {
    if (typeof AbortController !== 'undefined') {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), ms);
      try {
        const res = await fetch(url, { signal: controller.signal, cache: 'no-cache' });
        if (!res.ok) throw new Error(`${label} failed (HTTP ${res.status}).`);
        return await res.arrayBuffer();
      } catch (err) {
        if (err && err.name === 'AbortError') {
          throw new Error(`${label} timed out after ${Math.round(ms / 1000)}s.`);
        }
        throw err;
      } finally {
        clearTimeout(timer);
      }
    }
    const res = await withTimeout(fetch(url, { cache: 'no-cache' }), ms, label);
    if (!res.ok) throw new Error(`${label} failed (HTTP ${res.status}).`);
    return await withTimeout(res.arrayBuffer(), ms, label);
  }

  // --- Document Helpers & Persistence ---
  function generateId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `doc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
  }

  function emptyFieldsMap() {
    const out = {};
    for (const f of FIELDS) out[f.id] = '';
    return out;
  }

  function normalizeFields(rawFields) {
    const out = emptyFieldsMap();
    if (rawFields && typeof rawFields === 'object') {
      for (const f of FIELDS) {
        if (typeof rawFields[f.id] === 'string') {
          out[f.id] = rawFields[f.id];
        } else if (rawFields[f.id] !== undefined && rawFields[f.id] !== null) {
          out[f.id] = String(rawFields[f.id]);
        }
      }
    }
    return out;
  }

  function normalizeDoc(raw, forceNewId = false) {
    const fields = normalizeFields(raw && raw.fields ? raw.fields : {});
    const clientName = (fields.client_name || '').trim();
    const rawTitle = raw && typeof raw.title === 'string' ? raw.title.trim() : '';
    const updatedRaw = raw && raw.updatedAt;
    let updatedAt = Date.now();
    if (typeof updatedRaw === 'number' && Number.isFinite(updatedRaw)) {
      updatedAt = updatedRaw;
    } else if (typeof updatedRaw === 'string') {
      const parsed = Date.parse(updatedRaw);
      if (Number.isFinite(parsed)) updatedAt = parsed;
    }
    const gender = raw && (raw.gender === 'M' || raw.gender === 'F' || raw.gender === 'none')
      ? raw.gender
      : 'none';
    const includeDerived = raw && typeof raw.includeDerived === 'boolean'
      ? raw.includeDerived
      : true;

    return {
      id: (!forceNewId && raw && typeof raw.id === 'string' && raw.id.trim()) ? raw.id.trim() : generateId(),
      title: clientName || rawTitle || '',
      updatedAt,
      gender,
      includeDerived,
      fields,
    };
  }

  function getDocDisplayTitle(doc) {
    const name = (doc && doc.fields && doc.fields.client_name || '').trim();
    const title = (doc && doc.title || '').trim();
    return name || title || 'Untitled Worksheet';
  }

  function persistDocs() {
    try {
      localStorage.setItem(DOCS_KEY, JSON.stringify(docs));
      return true;
    } catch (err) {
      console.error('Failed to save documents:', err);
      showStatus('Could not save locally (storage may be full). Export a JSON backup.', true, 8000);
      return false;
    }
  }

  function loadDocsWithMigration() {
    let loaded = [];
    let docsKeyExists = false;

    try {
      const rawDocs = localStorage.getItem(DOCS_KEY);
      if (rawDocs !== null) {
        docsKeyExists = true;
        const parsed = JSON.parse(rawDocs);
        if (Array.isArray(parsed)) {
          loaded = parsed.filter((item) => item && typeof item === 'object').map((item) => normalizeDoc(item));
        }
      }
    } catch (err) {
      console.warn('Could not parse saved documents:', err);
    }

    // Auto-migrate legacy single-draft key on first load when numerology_docs_v1 is empty
    if (!docsKeyExists && loaded.length === 0) {
      try {
        const legacyRaw = localStorage.getItem(LEGACY_DRAFT_KEY);
        if (legacyRaw) {
          const legacyPayload = JSON.parse(legacyRaw);
          if (legacyPayload && typeof legacyPayload === 'object') {
            const migrated = normalizeDoc({
              gender: legacyPayload.gender,
              includeDerived: legacyPayload.includeDerived,
              fields: legacyPayload.fields || {},
              updatedAt: Date.now(),
            }, true);
            loaded = [migrated];
            docs = loaded;
            persistDocs();
            showToast('Migrated your previous saved draft');
            return loaded;
          }
        }
      } catch (err) {
        console.warn('Legacy draft migration failed:', err);
      }
    }

    docs = loaded;
    return docs;
  }

  function getActiveDoc() {
    return docs.find((d) => d.id === activeDocId) || null;
  }

  function createBlankDoc() {
    const doc = normalizeDoc({
      title: '',
      updatedAt: Date.now(),
      gender: 'none',
      includeDerived: true,
      fields: emptyFieldsMap(),
    }, true);
    docs.unshift(doc);
    persistDocs();
    return doc;
  }

  function duplicateDoc(id) {
    const src = docs.find((d) => d.id === id);
    if (!src) return null;
    const copiedFields = { ...src.fields };
    const baseName = getDocDisplayTitle(src);
    const newName = copiedFields.client_name ? `${copiedFields.client_name.trim()} Copy` : '';
    if (copiedFields.client_name) copiedFields.client_name = newName;
    const copy = normalizeDoc({
      title: newName || `${baseName} Copy`,
      updatedAt: Date.now(),
      gender: src.gender,
      includeDerived: src.includeDerived,
      fields: copiedFields,
    }, true);
    docs.unshift(copy);
    persistDocs();
    return copy;
  }

  function deleteDoc(id) {
    const idx = docs.findIndex((d) => d.id === id);
    if (idx === -1) return false;
    docs.splice(idx, 1);
    if (activeDocId === id) activeDocId = null;
    persistDocs();
    return true;
  }

  function formatRelativeDate(timestamp) {
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return '—';
    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startTarget = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
    const diffDays = Math.round((startToday - startTarget) / 86400000);

    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    const day = date.getDate();
    const month = SHORT_MONTHS[date.getMonth()];
    if (date.getFullYear() === now.getFullYear()) {
      return `${day} ${month}`;
    }
    return `${day} ${month} ${date.getFullYear()}`;
  }

  // --- Save Status & Auto-Save ---
  function setSaveStatus(text, isSaving = false) {
    if (!saveStatusEl) return;
    saveStatusEl.textContent = text;
    saveStatusEl.classList.toggle('is-saving', isSaving);
  }

  function syncEditorHeaderTitle() {
    const name = (getEl('client_name')?.value || '').trim();
    if (editorDocTitle) {
      editorDocTitle.textContent = name || 'Untitled Worksheet';
    }
  }

  function flushSave() {
    clearTimeout(saveTimer);
    saveTimer = null;
    const doc = getActiveDoc();
    if (!doc || !inputsBuilt) return;

    doc.gender = genderSelect.value;
    doc.includeDerived = includeDerivedChk.checked;
    const nextFields = {};
    for (const f of FIELDS) {
      const el = getEl(f.id);
      nextFields[f.id] = el ? el.value : '';
    }
    doc.fields = nextFields;
    doc.title = (nextFields.client_name || '').trim();
    doc.updatedAt = Date.now();
    hasUnsavedChanges = false;
    persistDocs();
    syncEditorHeaderTitle();
    setSaveStatus('Saved', false);
  }

  function scheduleSave() {
    hasUnsavedChanges = true;
    syncEditorHeaderTitle();
    setSaveStatus('Saving…', true);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      flushSave();
    }, SAVE_DEBOUNCE_MS);
  }

  // --- View Switching ---
  function openHomeView() {
    if (saveTimer || hasUnsavedChanges) {
      flushSave();
    }
    const panel = document.getElementById('export-ready-panel');
    if (panel) panel.hidden = true;
    statusBanner.hidden = true;
    sheet.classList.remove('calibrating');
    if (btnCalibrate) btnCalibrate.classList.remove('active');

    editorView.hidden = true;
    homeView.hidden = false;
    renderRecents();
    updateSettingsSummary();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function openEditorForDoc(id) {
    const doc = docs.find((d) => d.id === id);
    if (!doc) return;
    activeDocId = doc.id;
    closeActionModal();

    if (!inputsBuilt) buildInputs();
    loadDocIntoEditor(doc);

    const panel = document.getElementById('export-ready-panel');
    if (panel) panel.hidden = true;
    statusBanner.hidden = true;

    homeView.hidden = true;
    editorView.hidden = false;
    setSaveStatus('Saved', false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function switchHomeTab(tabName) {
    for (const tab of navTabs) {
      const isMatch = tab.dataset.tab === tabName;
      tab.classList.toggle('is-active', isMatch);
      tab.setAttribute('aria-selected', String(isMatch));
    }
    for (const [key, panel] of Object.entries(tabPanels)) {
      if (panel) panel.hidden = key !== tabName;
    }
    if (tabName === 'settings') updateSettingsSummary();
    if (tabName === 'recents') renderRecents();
  }

  // --- Home / Recents Rendering ---
  function updateSettingsSummary() {
    if (!settingsStorageInfo) return;
    const count = docs.length;
    settingsStorageInfo.textContent = count === 1
      ? '1 worksheet saved on this device.'
      : `${count} worksheets saved on this device.`;
    btnExportBackup.disabled = count === 0;
    btnClearAllDocs.disabled = count === 0;
  }

  function getFilteredSortedDocs() {
    const q = searchQuery.trim().toLowerCase();
    const list = docs.filter((doc) => {
      if (!q) return true;
      const name = ((doc.fields && doc.fields.client_name) || doc.title || '').toLowerCase();
      const dob = ((doc.fields && doc.fields.dob) || '').toLowerCase();
      const mobile = ((doc.fields && doc.fields.mobile) || '').toLowerCase();
      return name.includes(q) || dob.includes(q) || mobile.includes(q);
    });

    list.sort((a, b) => {
      if (sortMode === 'name') {
        const nameA = getDocDisplayTitle(a).toLowerCase();
        const nameB = getDocDisplayTitle(b).toLowerCase();
        const aUntitled = nameA === 'untitled worksheet';
        const bUntitled = nameB === 'untitled worksheet';
        if (aUntitled !== bUntitled) return aUntitled ? 1 : -1;
        const cmp = nameA.localeCompare(nameB);
        if (cmp !== 0) return cmp;
      }
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });

    return list;
  }

  function createMoreIconSvg() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('class', 'icon-sm');
    svg.setAttribute('aria-hidden', 'true');
    [5, 12, 19].forEach((cx) => {
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      c.setAttribute('cx', String(cx));
      c.setAttribute('cy', '12');
      c.setAttribute('r', '1.8');
      svg.appendChild(c);
    });
    return svg;
  }

  function renderRecents() {
    const filtered = getFilteredSortedDocs();
    const total = docs.length;
    const isFiltering = searchQuery.trim().length > 0;

    recentsGrid.classList.toggle('is-list', viewMode === 'list');
    recentsCountEl.textContent = isFiltering
      ? `${filtered.length} of ${total} ${total === 1 ? 'worksheet' : 'worksheets'}`
      : `${total} ${total === 1 ? 'worksheet' : 'worksheets'}`;

    const sortLabel = sortMode === 'newest' ? 'Newest first' : 'Name A–Z';
    btnSortLabel.textContent = sortLabel;
    btnSort.setAttribute('aria-label', `Sort worksheets (${sortLabel})`);
    btnSort.title = `Sort: ${sortLabel}`;

    recentsGrid.innerHTML = '';

    if (filtered.length === 0) {
      recentsGrid.hidden = true;
      recentsEmpty.hidden = false;
      if (isFiltering && total > 0) {
        emptyTitle.textContent = 'No matching worksheets';
        emptyBody.textContent = `No saved worksheets match "${searchQuery.trim()}". Try searching by name, DOB, or mobile number.`;
        btnEmptyAction.querySelector('span').textContent = 'Clear Search';
        btnEmptyAction.dataset.mode = 'clear-search';
      } else {
        emptyTitle.textContent = 'No worksheets yet';
        emptyBody.textContent = 'Create a new numerology consultation worksheet or import a saved .json draft to get started.';
        btnEmptyAction.querySelector('span').textContent = '+ New Worksheet';
        btnEmptyAction.dataset.mode = 'new';
      }
      return;
    }

    recentsGrid.hidden = false;
    recentsEmpty.hidden = true;

    const fragment = document.createDocumentFragment();
    for (const doc of filtered) {
      const displayTitle = getDocDisplayTitle(doc);
      const dateStr = formatRelativeDate(doc.updatedAt);
      const dob = (doc.fields && doc.fields.dob || '').trim();
      const mobile = (doc.fields && doc.fields.mobile || '').trim();
      const snippet = [dob, mobile].filter(Boolean).join(' · ');

      const card = document.createElement('article');
      card.className = 'doc-card';

      const thumbBtn = document.createElement('button');
      thumbBtn.type = 'button';
      thumbBtn.className = 'doc-thumb-btn';
      thumbBtn.setAttribute('aria-label', `Open ${displayTitle}`);
      thumbBtn.addEventListener('click', () => openEditorForDoc(doc.id));

      const img = document.createElement('img');
      img.className = 'doc-thumb-img';
      img.src = TEMPLATE_PATH;
      img.alt = `${displayTitle} worksheet preview`;
      img.loading = 'lazy';
      thumbBtn.appendChild(img);

      const footer = document.createElement('div');
      footer.className = 'doc-card-footer';

      const row = document.createElement('div');
      row.className = 'doc-card-row';

      const titleBtn = document.createElement('button');
      titleBtn.type = 'button';
      titleBtn.className = 'doc-title-btn';
      titleBtn.addEventListener('click', () => openEditorForDoc(doc.id));

      const titleEl = document.createElement('span');
      titleEl.className = 'doc-card-title';
      titleEl.textContent = displayTitle;
      titleBtn.appendChild(titleEl);

      const dateEl = document.createElement('span');
      dateEl.className = 'doc-card-date';
      dateEl.textContent = dateStr;
      titleBtn.appendChild(dateEl);

      if (snippet && viewMode === 'list') {
        const snippetEl = document.createElement('span');
        snippetEl.className = 'doc-card-snippet';
        snippetEl.textContent = snippet;
        titleBtn.appendChild(snippetEl);
      }

      const moreBtn = document.createElement('button');
      moreBtn.type = 'button';
      moreBtn.className = 'doc-more-btn';
      moreBtn.setAttribute('aria-label', `More actions for ${displayTitle}`);
      moreBtn.appendChild(createMoreIconSvg());
      moreBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openActionModal(doc.id);
      });

      row.appendChild(titleBtn);
      row.appendChild(moreBtn);
      footer.appendChild(row);

      if (viewMode === 'grid') {
        const tag = document.createElement('span');
        tag.className = snippet ? 'doc-card-snippet' : 'doc-card-tag';
        tag.textContent = snippet || 'Saved locally';
        footer.appendChild(tag);
      }

      card.appendChild(thumbBtn);
      card.appendChild(footer);
      fragment.appendChild(card);
    }

    recentsGrid.appendChild(fragment);
  }

  // --- Card Quick Actions Modal ---
  function openActionModal(docId) {
    const doc = docs.find((d) => d.id === docId);
    if (!doc) return;
    actionTargetDocId = docId;
    cardActionTitle.textContent = getDocDisplayTitle(doc);
    cardActionSubtitle.textContent = `Updated ${formatRelativeDate(doc.updatedAt)}`;
    cardActionModal.hidden = false;
  }

  function closeActionModal() {
    actionTargetDocId = null;
    cardActionModal.hidden = true;
  }

  // --- JSON Backup Export / Import ---
  async function exportAllBackupJson() {
    if (docs.length === 0) {
      showToast('No saved worksheets to back up yet.');
      return;
    }
    const payload = {
      app: 'numerology-worksheet-generator',
      version: 1,
      exportedAt: new Date().toISOString(),
      docs,
    };
    const jsonText = JSON.stringify(payload, null, 2);
    const bytes = new TextEncoder().encode(jsonText);
    const today = new Date().toISOString().slice(0, 10);
    const filename = `numerology_worksheets_backup_${today}.json`;

    if (getCapacitorNativePlugins()) {
      try {
        await saveAndShareViaCapacitor(bytes, filename, 'Numerology Backup');
        showToast(`Backup ready (${docs.length} ${docs.length === 1 ? 'worksheet' : 'worksheets'})`);
        return;
      } catch (err) {
        if (err && /cancel/i.test(err.message || '')) return;
        console.warn('Native backup share failed, falling back to web download:', err);
      }
    }

    let href;
    if (useWebKitSafeDownload && bytes.byteLength <= MAX_DATA_URL_BYTES) {
      href = `data:application/octet-stream;base64,${bytesToBase64(bytes)}`;
    } else {
      const blob = new Blob([bytes], { type: 'application/json' });
      href = trackBlobUrl(URL.createObjectURL(blob));
    }

    const link = document.createElement('a');
    link.href = href;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    showToast(`Exported backup (${docs.length} ${docs.length === 1 ? 'worksheet' : 'worksheets'})`);
  }

  function handleImportFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        let incoming = [];

        if (Array.isArray(parsed)) {
          incoming = parsed;
        } else if (parsed && Array.isArray(parsed.docs)) {
          incoming = parsed.docs;
        } else if (parsed && typeof parsed === 'object' && parsed.fields && typeof parsed.fields === 'object') {
          incoming = [parsed];
        } else {
          throw new Error('Unrecognized JSON format.');
        }

        const existingIds = new Set(docs.map((d) => d.id));
        const added = [];
        for (const item of incoming) {
          if (!item || typeof item !== 'object') continue;
          const forceNew = !item.id || existingIds.has(item.id);
          const doc = normalizeDoc(item, forceNew);
          existingIds.add(doc.id);
          added.push(doc);
        }

        if (added.length === 0) {
          throw new Error('No worksheets found inside this JSON file.');
        }

        docs = [...added, ...docs];
        persistDocs();
        switchHomeTab('recents');
        renderRecents();
        updateSettingsSummary();

        if (added.length === 1) {
          openEditorForDoc(added[0].id);
          showStatus(`Imported "${getDocDisplayTitle(added[0])}".`);
        } else {
          showToast(`Imported ${added.length} worksheets.`);
        }
      } catch (err) {
        console.error('Import failed:', err);
        showToast(`Import failed: ${err && err.message ? err.message : 'Invalid JSON file.'}`, true, 4000);
      } finally {
        importFileInput.value = '';
      }
    };
    reader.onerror = () => {
      showToast('Could not read the selected file.', true, 4000);
      importFileInput.value = '';
    };
    reader.readAsText(file);
  }

  // --- Image & Font Byte Checks ---
  function isPngBytes(buffer) {
    if (!buffer || buffer.byteLength < 8) return false;
    const v = new Uint8Array(buffer, 0, 8);
    return (
      v[0] === 0x89 && v[1] === 0x50 && v[2] === 0x4e && v[3] === 0x47 &&
      v[4] === 0x0d && v[5] === 0x0a && v[6] === 0x1a && v[7] === 0x0a
    );
  }

  function isJpegBytes(buffer) {
    if (!buffer || buffer.byteLength < 3) return false;
    const v = new Uint8Array(buffer, 0, 3);
    return v[0] === 0xff && v[1] === 0xd8 && v[2] === 0xff;
  }

  function isFontBytes(buffer) {
    if (!buffer || buffer.byteLength < 4) return false;
    const v = new Uint8Array(buffer, 0, 4);
    const isTTF = v[0] === 0x00 && v[1] === 0x01 && v[2] === 0x00 && v[3] === 0x00;
    const tag = String.fromCharCode(v[0], v[1], v[2], v[3]);
    return isTTF || tag === 'OTTO' || tag === 'true' || tag === 'ttcf';
  }

  function dataUrlToArrayBuffer(dataUrl) {
    const base64 = dataUrl.split(',')[1] || '';
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  async function canvasFallbackTemplateBytes() {
    if (!templateImg.complete || !templateImg.naturalWidth) {
      throw new Error('Template image is not loaded yet.');
    }
    const canvas = document.createElement('canvas');
    canvas.width = templateImg.naturalWidth;
    canvas.height = templateImg.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');
    ctx.drawImage(templateImg, 0, 0);

    if (typeof canvas.toBlob === 'function') {
      const blob = await withTimeout(
        new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.95)),
        5000,
        'Canvas export'
      );
      if (blob) return await blob.arrayBuffer();
    }
    return dataUrlToArrayBuffer(canvas.toDataURL('image/jpeg', 0.95));
  }

  async function loadTemplateBytes() {
    if (templateBytesCache) return templateBytesCache;
    try {
      const bytes = await fetchBytesWithTimeout(TEMPLATE_PATH, 8000, 'Loading template image');
      if (isPngBytes(bytes) || isJpegBytes(bytes)) {
        templateBytesCache = bytes;
        return bytes;
      }
    } catch (err) {
      console.warn('Direct template fetch failed, falling back to canvas:', err);
    }
    const fallbackBytes = await canvasFallbackTemplateBytes();
    templateBytesCache = fallbackBytes;
    return fallbackBytes;
  }

  // --- Form Builder ---
  function updateMultilinePitch() {
    for (const f of FIELDS) {
      if (f.type !== 'multiline') continue;
      const el = getEl(f.id);
      if (!el) continue;
      const linePitchCqw = f.lineStepPct * aspectRatio * 100;
      el.style.lineHeight = `${linePitchCqw}cqw`;
    }
  }

  function buildInputs() {
    overlayLayer.innerHTML = '';

    for (const f of FIELDS) {
      const el = document.createElement(f.type === 'multiline' ? 'textarea' : 'input');
      el.id = `field-${f.id}`;
      el.className = `field ${f.type}${f.center ? ' center' : ''}`;
      el.setAttribute('aria-label', f.id.replace(/_/g, ' '));
      el.autocomplete = 'off';
      el.spellcheck = f.type === 'multiline' || f.id === 'place';

      if (f.type !== 'multiline') {
        el.type = f.type === 'tel' ? 'tel' : 'text';
      }
      if (f.type === 'cell') {
        el.maxLength = 10;
        el.inputMode = 'numeric';
      }

      el.style.left = `${f.x * 100}%`;
      el.style.top = `${f.y * 100}%`;
      el.style.width = `${f.w * 100}%`;
      el.style.height = `${f.h * 100}%`;
      el.style.fontSize = `${f.fontSizePct * 100}cqw`;

      if (f.type === 'multiline') {
        const linePitchCqw = f.lineStepPct * aspectRatio * 100;
        el.style.lineHeight = `${linePitchCqw}cqw`;
        el.rows = f.maxLines;
        el.style.paddingTop = '0.2cqw';
      }

      el.addEventListener('input', () => {
        if (f.type === 'cell') adjustCellFont(el, f);
        if (f.id === 'current_name' || f.id === 'corrected_name') updateNameSums();
        scheduleSave();
      });

      overlayLayer.appendChild(el);
    }

    inputsBuilt = true;
    const active = getActiveDoc();
    if (active) loadDocIntoEditor(active);
  }

  function loadDocIntoEditor(doc) {
    genderSelect.value = doc.gender || 'none';
    includeDerivedChk.checked = typeof doc.includeDerived === 'boolean' ? doc.includeDerived : true;
    const fields = doc.fields || {};
    for (const f of FIELDS) {
      const el = getEl(f.id);
      if (el) {
        el.value = typeof fields[f.id] === 'string' ? fields[f.id] : '';
        if (f.type === 'cell') adjustCellFont(el, f);
      }
    }
    syncEditorHeaderTitle();
    updateNameSums();
    hasUnsavedChanges = false;
  }

  function adjustCellFont(el, f) {
    if (!el) return;
    const len = el.value.trim().length;
    const scale = len <= 2 ? 1 : len === 3 ? 0.80 : len === 4 ? 0.64 : len === 5 ? 0.52 : 0.43;
    el.style.fontSize = `${f.fontSizePct * scale * 100}cqw`;
  }

  // --- Numerology Helpers ---
  function reduceToSingle(num) {
    let n = Math.abs(Math.floor(num));
    while (n > 9) {
      n = String(n).split('').reduce((acc, ch) => acc + Number(ch), 0);
    }
    return n;
  }

  function parseDateParts(str) {
    const parts = (str || '').trim().split(/[\s\/.\-]+/).filter(Boolean);
    if (parts.length !== 3) return null;
    const [d, m, y] = parts.map(Number);
    if (!Number.isInteger(d) || !Number.isInteger(m) || !Number.isInteger(y)) return null;
    if (d < 1 || d > 31 || m < 1 || m > 12 || y < 1000 || y > 2999) return null;
    return { d, m, y };
  }

  function autoFillFromDob() {
    const dob = parseDateParts(getEl('dob')?.value || '');
    if (!dob) {
      showStatus('Enter Date of Birth in DD/MM/YYYY format first (e.g. 27/09/2010).', true);
      getEl('dob')?.focus();
      return;
    }

    const visit = parseDateParts(getEl('visit_date')?.value || '');
    const activeYear = visit ? visit.y : new Date().getFullYear();

    const dayStr = String(dob.d).padStart(2, '0');
    const monthStr = String(dob.m).padStart(2, '0');
    const yearStr = String(dob.y);

    const lifePath = reduceToSingle(dob.d);
    const destiny = reduceToSingle(
      (dayStr + monthStr + yearStr).split('').reduce((s, ch) => s + Number(ch), 0)
    );
    const personalYear = reduceToSingle(dob.d + dob.m + activeYear);

    const yearSum = reduceToSingle(
      yearStr.split('').reduce((s, ch) => s + Number(ch), 0)
    );
    let lucky = '';
    if (genderSelect.value === 'M') {
      let k = reduceToSingle(11 - yearSum);
      if (k === 5) k = 2;
      lucky = String(k);
    } else if (genderSelect.value === 'F') {
      let k = reduceToSingle(4 + yearSum);
      if (k === 5) k = 8;
      lucky = String(k);
    }

    getEl('life_path').value = String(lifePath);
    getEl('destiny').value = String(destiny);
    getEl('personal_year').value = String(personalYear);
    if (lucky) getEl('lucky').value = lucky;

    const buckets = { 1: '', 2: '', 3: '', 4: '', 5: '', 6: '', 7: '', 8: '', 9: '' };
    const dobDigits = (dayStr + monthStr + yearStr).split('');
    for (const ch of dobDigits) {
      const n = Number(ch);
      if (n >= 1 && n <= 9) buckets[n] += String(n);
    }

    if (includeDerivedChk.checked) {
      if (dob.d >= 10 && dob.d !== 20 && dob.d !== 30) {
        buckets[lifePath] += String(lifePath);
      }
      buckets[destiny] += String(destiny);
      if (lucky) buckets[Number(lucky)] += lucky;
    }

    for (let d = 1; d <= 9; d++) {
      const f = FIELDS.find((item) => item.id === `grid_${d}`);
      const el = getEl(`grid_${d}`);
      if (el) {
        el.value = buckets[d];
        adjustCellFont(el, f);
      }
    }

    flushSave();
    showStatus(`Filled grid & key numbers for ${dayStr}/${monthStr}/${yearStr} (Personal Year ${activeYear}).`);
  }

  function calcNameSum(name, table) {
    const clean = (name || '').toUpperCase().replace(/[^A-Z]/g, '');
    if (!clean) return null;
    let total = 0;
    for (const ch of clean) total += table[ch] || 0;
    return { compound: total, single: reduceToSingle(total) };
  }

  function formatNameSum(label, name) {
    const ch = calcNameSum(name, CHALDEAN);
    const py = calcNameSum(name, PYTHAGOREAN);
    if (!ch) return `${label}: —`;
    return `${label}: Chaldean ${ch.compound}→${ch.single} · Pyth ${py.compound}→${py.single}`;
  }

  function updateNameSums() {
    sumCurrentEl.textContent = formatNameSum('Current', getEl('current_name')?.value || '');
    sumCorrectedEl.textContent = formatNameSum('Corrected', getEl('corrected_name')?.value || '');
  }

  // --- Text Normalization & Safe Measurement ---
  function normalizeForWinAnsi(str) {
    return str
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/[\u2013\u2014]/g, '-')
      .replace(/\u2026/g, '...')
      .replace(/\u2022/g, '*')
      .replace(/\u2192/g, '->')
      .replace(/\u20B9/g, 'Rs.')
      .replace(/\u00A0/g, ' ');
  }

  function detectUnsupportedChars(str) {
    return /[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/.test(str);
  }

  function safeTextWidth(font, text, size) {
    try {
      return font.widthOfTextAtSize(text, size);
    } catch (_) {
      return text.length * size * 0.55;
    }
  }

  function wrapLines(text, font, fontSize, maxWidth) {
    if (maxWidth <= 0) return [text];
    const lines = [];
    const paragraphs = text.replace(/\r/g, '').split('\n');

    for (const para of paragraphs) {
      if (!para.trim()) {
        lines.push('');
        continue;
      }
      const words = para.split(/\s+/);
      let current = '';

      for (const word of words) {
        const candidate = current ? `${current} ${word}` : word;
        if (safeTextWidth(font, candidate, fontSize) <= maxWidth) {
          current = candidate;
          continue;
        }
        if (current) {
          lines.push(current);
          current = '';
        }
        if (safeTextWidth(font, word, fontSize) > maxWidth) {
          let chunk = '';
          for (const ch of word) {
            const tryChunk = chunk + ch;
            if (chunk && safeTextWidth(font, tryChunk, fontSize) > maxWidth) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk = tryChunk;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
      if (current) lines.push(current);
    }
    return lines;
  }

  async function sharePdfFile(pdfFile, filename, pdfBytes) {
    if (pdfBytes && getCapacitorNativePlugins()) {
      try {
        await saveAndShareViaCapacitor(pdfBytes, filename, filename);
        return;
      } catch (err) {
        if (err && /cancel/i.test(err.message || '')) return;
        console.warn('Native PDF share failed, falling back to web share:', err);
      }
    }
    try {
      await navigator.share({ files: [pdfFile], title: filename });
    } catch (err) {
      if (err && err.name !== 'AbortError') {
        showStatus('Share sheet was unavailable here. Tap "Download PDF" or "Preview Here".', true);
      }
    }
  }

  // --- In-Page PDF Preview Modal (avoids cross-tab WebKitBlobResource error 1) ---
  let previewModal = null;
  function openPreviewModal(pdfBlobUrl, filename, pdfFile, canShareFiles, pdfBytes) {
    if (!previewModal) {
      const overlay = document.createElement('div');
      overlay.id = 'pdf-preview-modal';
      overlay.className = 'pdf-preview-overlay';

      const box = document.createElement('div');
      box.className = 'pdf-preview-box';

      const header = document.createElement('div');
      header.className = 'pdf-preview-header';

      const titleEl = document.createElement('div');
      titleEl.className = 'pdf-preview-title';
      header.appendChild(titleEl);

      const actions = document.createElement('div');
      actions.className = 'pdf-preview-actions';
      header.appendChild(actions);

      const frame = document.createElement('iframe');
      frame.title = 'PDF Preview';
      frame.className = 'pdf-preview-frame';

      box.appendChild(header);
      box.appendChild(frame);
      overlay.appendChild(box);
      document.body.appendChild(overlay);

      const close = () => {
        overlay.style.display = 'none';
        frame.src = 'about:blank';
      };

      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) close();
      });

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && overlay.style.display !== 'none') close();
      });

      previewModal = { overlay, titleEl, actions, frame, close };
    }

    previewModal.titleEl.textContent = filename;
    previewModal.actions.innerHTML = '';

    if (canShareFiles) {
      const shareBtn = document.createElement('button');
      shareBtn.type = 'button';
      shareBtn.className = 'export-action-btn is-primary';
      shareBtn.textContent = 'Share / Save';
      shareBtn.addEventListener('click', () => sharePdfFile(pdfFile, filename, pdfBytes));
      previewModal.actions.appendChild(shareBtn);
    }

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'export-action-btn is-ghost';
    closeBtn.textContent = 'Close';
    closeBtn.addEventListener('click', previewModal.close);
    previewModal.actions.appendChild(closeBtn);

    previewModal.frame.src = pdfBlobUrl;
    previewModal.overlay.style.display = 'flex';
  }

  // --- PDF Ready Panel ---
  function ensureExportPanel() {
    let panel = document.getElementById('export-ready-panel');
    if (panel) return panel;

    panel = document.createElement('div');
    panel.id = 'export-ready-panel';
    panel.className = 'export-ready-panel';
    panel.hidden = true;
    statusBanner.insertAdjacentElement('afterend', panel);
    return panel;
  }

  function showExportPanel({ pdfBlob, pdfBytes, pdfBlobUrl, downloadHref, filename, pdfFile, canShareFiles, isNativeCap }) {
    const panel = ensureExportPanel();
    panel.innerHTML = '';
    panel.hidden = false;

    const title = document.createElement('div');
    title.className = 'export-ready-title';
    title.textContent = `PDF Ready: ${filename} (${Math.round(pdfBlob.size / 1024)} KB)`;
    panel.appendChild(title);

    const row = document.createElement('div');
    row.className = 'export-ready-actions';

    // On native Capacitor or iPadOS/iOS, Share / Save to Files is the primary action
    if (canShareFiles) {
      const shareBtn = document.createElement('button');
      shareBtn.type = 'button';
      shareBtn.textContent = 'Share / Save to Files';
      shareBtn.className = (isNativeCap || isAppleMobile) ? 'export-action-btn is-primary' : 'export-action-btn';
      shareBtn.addEventListener('click', () => sharePdfFile(pdfFile, filename, pdfBytes));
      row.appendChild(shareBtn);
    }

    // No target="_blank" and no rel="noopener" (avoids WebKitBlobResource error 1)
    const dlLink = document.createElement('a');
    dlLink.href = downloadHref;
    dlLink.download = filename;
    dlLink.textContent = 'Download PDF';
    dlLink.className = ((!isNativeCap && !isAppleMobile) || !canShareFiles) ? 'export-action-btn is-primary' : 'export-action-btn';
    row.appendChild(dlLink);

    // Same-tab modal preview stays inside the originating WebKit process
    const previewBtn = document.createElement('button');
    previewBtn.type = 'button';
    previewBtn.textContent = 'Preview Here';
    previewBtn.className = 'export-action-btn';
    previewBtn.addEventListener('click', () => openPreviewModal(pdfBlobUrl, filename, pdfFile, canShareFiles, pdfBytes));
    row.appendChild(previewBtn);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = 'Close';
    closeBtn.className = 'export-action-btn is-ghost';
    closeBtn.addEventListener('click', () => { panel.hidden = true; });
    row.appendChild(closeBtn);

    panel.appendChild(row);

    const note = document.createElement('div');
    note.className = 'export-ready-note';
    note.textContent = isNativeCap
      ? 'Tap "Share / Save to Files" to save, print, or share your worksheet offline.'
      : isAppleMobile
        ? 'On iPad/Safari: tap "Share / Save to Files" (best) or "Download PDF". "Preview Here" stays in this tab to avoid Safari blob errors.'
        : 'Use "Download PDF" to save the file or "Preview Here" to inspect it before sharing.';
    panel.appendChild(note);
  }

  // --- Exact PDF Export ---
  async function loadPdfFont(pdfDoc, StandardFonts) {
    if (CUSTOM_FONT_PATH && typeof window.fontkit !== 'undefined') {
      try {
        const fontBytes = await fetchBytesWithTimeout(CUSTOM_FONT_PATH, 10000, 'Loading custom font');
        if (!isFontBytes(fontBytes)) {
          throw new Error('File at CUSTOM_FONT_PATH is not a valid TTF/OTF font.');
        }
        pdfDoc.registerFontkit(window.fontkit);
        const embedded = await withTimeout(
          pdfDoc.embedFont(fontBytes),
          10000,
          'Embedding custom font'
        );
        return { font: embedded, usingCustomFont: true, fellBack: false };
      } catch (err) {
        console.warn('Custom font failed, falling back to TimesRomanBold:', err);
        const fallbackFont = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
        return { font: fallbackFont, usingCustomFont: false, fellBack: true };
      }
    }
    const stdFont = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
    return { font: stdFont, usingCustomFont: false, fellBack: false };
  }

  async function exportExactPdf() {
    if (isExporting) return;

    flushSave();

    if (typeof window.PDFLib === 'undefined') {
      showStatus('pdf-lib did not load. Check your internet connection and reload the page.', true, 0);
      return;
    }

    const { PDFDocument, rgb, StandardFonts } = window.PDFLib;
    isExporting = true;
    btnExport.disabled = true;
    const origLabel = btnExport.textContent;

    const setProgress = async (stepText) => {
      btnExport.textContent = stepText;
      showStatus(stepText, false, 0);
      await nextFrame();
    };

    try {
      await setProgress('Exporting (1/4)…');
      const imgBytes = await loadTemplateBytes();

      const pdfDoc = await PDFDocument.create();
      const bgImage = isPngBytes(imgBytes)
        ? await withTimeout(pdfDoc.embedPng(imgBytes), 12000, 'Embedding PNG template')
        : await withTimeout(pdfDoc.embedJpg(imgBytes), 12000, 'Embedding JPEG template');

      const pageW = 595;
      const pageH = pageW * (bgImage.height / bgImage.width);
      const page = pdfDoc.addPage([pageW, pageH]);
      page.drawImage(bgImage, { x: 0, y: 0, width: pageW, height: pageH });

      await setProgress('Exporting (2/4)…');
      const { font, usingCustomFont, fellBack } = await loadPdfFont(pdfDoc, StandardFonts);
      const ink = rgb(INK_RGB[0], INK_RGB[1], INK_RGB[2]);
      let hadUnsupported = false;

      await setProgress('Exporting (3/4)…');
      for (const f of FIELDS) {
        const el = getEl(f.id);
        let raw = el ? el.value : '';
        if (!raw.trim()) continue;

        if (!usingCustomFont) {
          raw = normalizeForWinAnsi(raw);
          if (detectUnsupportedChars(raw)) {
            hadUnsupported = true;
            raw = raw.replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, '');
            if (!raw.trim()) continue;
          }
        }

        const leftX = pageW * f.x;
        const boxW = pageW * f.w;
        const boxH = pageH * f.h;
        const bottomY = pageH * (1 - (f.y + f.h));
        let fontSize = pageW * f.fontSizePct;

        if (f.type === 'cell') {
          const val = raw.trim();
          let guard = 0;
          while (boxW > 0 && fontSize > 6 && guard++ < 150 && safeTextWidth(font, val, fontSize) > boxW * 0.88) {
            fontSize -= 0.5;
          }
          const textW = safeTextWidth(font, val, fontSize);
          const drawX = leftX + (boxW - textW) / 2;
          const drawY = bottomY + (boxH - fontSize * 0.70) / 2;
          page.drawText(val, { x: drawX, y: drawY, size: fontSize, font, color: ink });
        } else if (f.type === 'multiline') {
          const lines = wrapLines(raw, font, fontSize, boxW).slice(0, f.maxLines);
          lines.forEach((line, i) => {
            if (!line) return;
            const baselinePct = f.lineBaselinesY && f.lineBaselinesY[i] !== undefined
              ? f.lineBaselinesY[i]
              : f.y + (i + 1) * f.lineStepPct;
            const drawY = pageH * (1 - baselinePct) + 2.0;
            page.drawText(line, { x: leftX, y: drawY, size: fontSize, font, color: ink });
          });
        } else {
          const val = raw.trim();
          let guard = 0;
          while (boxW > 0 && fontSize > 7 && guard++ < 150 && safeTextWidth(font, val, fontSize) > boxW) {
            fontSize -= 0.5;
          }
          const drawX = f.center
            ? leftX + (boxW - safeTextWidth(font, val, fontSize)) / 2
            : leftX;
          const drawY = f.baselinePct !== undefined
            ? pageH * (1 - f.baselinePct) + 2.0
            : bottomY + 2.0;
          page.drawText(val, { x: drawX, y: drawY, size: fontSize, font, color: ink });
        }
      }

      await setProgress('Exporting (4/4)…');
      const rawBytes = await withTimeout(pdfDoc.save(), 12000, 'Saving PDF');
      const pdfBytes = rawBytes instanceof Uint8Array ? rawBytes : new Uint8Array(rawBytes);

      const pdfBlob = new Blob([pdfBytes], { type: 'application/pdf' });
      const pdfBlobUrl = trackBlobUrl(URL.createObjectURL(pdfBlob));

      // Use self-contained base64 data URI on Safari/iPadOS so downloads avoid WebKit's Blob store
      let downloadHref;
      if (useWebKitSafeDownload && pdfBytes.byteLength <= MAX_DATA_URL_BYTES) {
        downloadHref = `data:application/octet-stream;base64,${bytesToBase64(pdfBytes)}`;
      } else {
        const downloadBlob = new Blob([pdfBytes], { type: 'application/octet-stream' });
        downloadHref = trackBlobUrl(URL.createObjectURL(downloadBlob));
      }

      const clientSafe = (getEl('client_name')?.value || 'Client')
        .trim()
        .replace(/[^a-z0-9]+/gi, '_')
        .replace(/^_+|_+$/g, '') || 'Client';
      const today = new Date().toISOString().slice(0, 10);
      const filename = `Numerology_Worksheet_${clientSafe}_${today}.pdf`;

      let pdfFile = null;
      try {
        pdfFile = new File([pdfBlob], filename, { type: 'application/pdf' });
      } catch (_) {}

      const isNativeCap = Boolean(getCapacitorNativePlugins());
      let canShareFiles = isNativeCap;
      if (!canShareFiles && pdfFile && typeof navigator.share === 'function') {
        try {
          canShareFiles = typeof navigator.canShare !== 'function' || navigator.canShare({ files: [pdfFile] });
        } catch (_) {
          canShareFiles = false;
        }
      }

      showExportPanel({ pdfBlob, pdfBytes, pdfBlobUrl, downloadHref, filename, pdfFile, canShareFiles, isNativeCap });

      // Skip programmatic post-await auto-click on Capacitor native and Safari/iPadOS
      if (!isNativeCap && !useWebKitSafeDownload) {
        const autoLink = document.createElement('a');
        autoLink.href = downloadHref;
        autoLink.download = filename;
        autoLink.style.display = 'none';
        document.body.appendChild(autoLink);
        autoLink.click();
        autoLink.remove();
      }

      if (fellBack) {
        showStatus('PDF ready (built-in font used because CUSTOM_FONT_PATH failed or timed out).', false, 9000);
      } else if (hadUnsupported) {
        showStatus('PDF ready (unsupported emoji/non-Latin characters were stripped).', false, 9000);
      } else {
        showStatus(
          isNativeCap || isAppleMobile
            ? 'PDF ready! Tap "Share / Save to Files" or "Download PDF" below.'
            : 'PDF ready! Use the buttons below if it did not start downloading.',
          false,
          7000
        );
      }
    } catch (err) {
      console.error('PDF export failed:', err);
      showStatus(`Export failed: ${err && err.message ? err.message : err}`, true, 0);
    } finally {
      isExporting = false;
      btnExport.disabled = false;
      btnExport.textContent = origLabel;
    }
  }

  // --- Event Wiring: Home View ---
  btnNewWorksheet.addEventListener('click', () => {
    const doc = createBlankDoc();
    openEditorForDoc(doc.id);
  });

  btnUseTemplate.addEventListener('click', () => {
    const doc = createBlankDoc();
    openEditorForDoc(doc.id);
  });

  btnImportDraft.addEventListener('click', () => importFileInput.click());
  btnSettingsImport.addEventListener('click', () => importFileInput.click());
  importFileInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) handleImportFile(file);
  });

  btnToggleView.addEventListener('click', () => {
    viewMode = viewMode === 'grid' ? 'list' : 'grid';
    const isList = viewMode === 'list';
    iconViewGrid.hidden = isList;
    iconViewList.hidden = !isList;
    btnToggleView.setAttribute('aria-label', isList ? 'Switch to grid view' : 'Switch to list view');
    renderRecents();
  });

  function toggleSortMode() {
    sortMode = sortMode === 'newest' ? 'name' : 'newest';
    renderRecents();
    showToast(sortMode === 'newest' ? 'Sorted by newest first' : 'Sorted by name (A–Z)', false, 1800);
  }
  btnSort.addEventListener('click', toggleSortMode);
  btnSortLabel.addEventListener('click', toggleSortMode);

  btnToggleSearch.addEventListener('click', () => {
    const opening = searchBarWrap.hidden;
    searchBarWrap.hidden = !opening;
    btnToggleSearch.classList.toggle('is-active', opening);
    btnToggleSearch.setAttribute('aria-expanded', String(opening));
    if (opening) {
      searchInput.focus();
    } else if (searchQuery) {
      searchQuery = '';
      searchInput.value = '';
      btnSearchClear.hidden = true;
      renderRecents();
    }
  });

  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value;
    btnSearchClear.hidden = searchQuery.length === 0;
    renderRecents();
  });

  btnSearchClear.addEventListener('click', () => {
    searchQuery = '';
    searchInput.value = '';
    btnSearchClear.hidden = true;
    searchInput.focus();
    renderRecents();
  });

  btnEmptyAction.addEventListener('click', () => {
    if (btnEmptyAction.dataset.mode === 'clear-search') {
      searchQuery = '';
      searchInput.value = '';
      btnSearchClear.hidden = true;
      renderRecents();
    } else {
      const doc = createBlankDoc();
      openEditorForDoc(doc.id);
    }
  });

  navTabs.forEach((tab) => {
    tab.addEventListener('click', () => switchHomeTab(tab.dataset.tab));
  });

  btnExportBackup.addEventListener('click', exportAllBackupJson);

  btnClearAllDocs.addEventListener('click', () => {
    if (docs.length === 0) return;
    if (!confirm(`Delete all ${docs.length} saved ${docs.length === 1 ? 'worksheet' : 'worksheets'} from this device? This cannot be undone.`)) {
      return;
    }
    docs = [];
    activeDocId = null;
    persistDocs();
    renderRecents();
    updateSettingsSummary();
    showToast('Cleared all saved worksheets.');
  });

  // Action Sheet Modal events
  btnCloseActionModal.addEventListener('click', closeActionModal);
  cardActionModal.addEventListener('click', (e) => {
    if (e.target === cardActionModal) closeActionModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !cardActionModal.hidden) closeActionModal();
  });

  btnActionOpen.addEventListener('click', () => {
    if (actionTargetDocId) openEditorForDoc(actionTargetDocId);
  });

  btnActionDuplicate.addEventListener('click', () => {
    if (!actionTargetDocId) return;
    const copy = duplicateDoc(actionTargetDocId);
    closeActionModal();
    if (copy) {
      renderRecents();
      updateSettingsSummary();
      showToast(`Duplicated "${getDocDisplayTitle(copy)}"`);
    }
  });

  btnActionDelete.addEventListener('click', () => {
    if (!actionTargetDocId) return;
    const target = docs.find((d) => d.id === actionTargetDocId);
    const label = target ? getDocDisplayTitle(target) : 'this worksheet';
    closeActionModal();
    if (!confirm(`Delete "${label}"? This cannot be undone.`)) return;
    if (target && deleteDoc(target.id)) {
      renderRecents();
      updateSettingsSummary();
      showToast(`Deleted "${label}"`);
    }
  });

  // --- Event Wiring: Editor View ---
  btnBackRecents.addEventListener('click', openHomeView);
  btnAutofill.addEventListener('click', autoFillFromDob);
  genderSelect.addEventListener('change', flushSave);
  includeDerivedChk.addEventListener('change', flushSave);

  btnCalibrate.addEventListener('click', () => {
    const active = sheet.classList.toggle('calibrating');
    btnCalibrate.classList.toggle('active', active);
  });

  sheet.addEventListener('click', (e) => {
    if (!sheet.classList.contains('calibrating')) return;
    const rect = templateImg.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width).toFixed(4);
    const y = ((e.clientY - rect.top) / rect.height).toFixed(4);
    console.log(`Template coord -> x: ${x}, y: ${y}`);
    showStatus(`Logged coord: x=${x}, y=${y}`);
  });

  btnClear.addEventListener('click', () => {
    if (!confirm('Clear all filled details on this worksheet?')) return;
    for (const f of FIELDS) {
      const el = getEl(f.id);
      if (el) {
        el.value = '';
        if (f.type === 'cell') adjustCellFont(el, f);
      }
    }
    updateNameSums();
    flushSave();
    const panel = document.getElementById('export-ready-panel');
    if (panel) panel.hidden = true;
    showStatus('Worksheet cleared.');
  });

  btnExport.addEventListener('click', exportExactPdf);

  // Flush unsaved edits when backgrounding or leaving the page (never revoke blob URLs on pagehide)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && (saveTimer || hasUnsavedChanges)) {
      flushSave();
    }
  });
  window.addEventListener('pagehide', () => {
    if (saveTimer || hasUnsavedChanges) {
      flushSave();
    }
  });

  // --- Init ---
  function onTemplateLoaded() {
    if (templateImg.naturalWidth && templateImg.naturalHeight) {
      aspectRatio = templateImg.naturalHeight / templateImg.naturalWidth;
      if (inputsBuilt) updateMultilinePitch();
    }
  }

  async function notifyOtaKitReady() {
    try {
      const cap = window.Capacitor;
      if (!cap || typeof cap.isNativePlatform !== 'function' || !cap.isNativePlatform()) {
        return;
      }
      const otaKit = cap.Plugins && cap.Plugins.OtaKit;
      if (otaKit && typeof otaKit.notifyAppReady === 'function') {
        await otaKit.notifyAppReady();
      }
    } catch (err) {
      console.warn('OtaKit notifyAppReady failed:', err);
    }
  }

  function init() {
    loadDocsWithMigration();
    onTemplateLoaded();
    buildInputs();
    renderRecents();
    updateSettingsSummary();
    notifyOtaKitReady();
  }

  if (!templateImg.complete) {
    templateImg.addEventListener('load', onTemplateLoaded, { once: true });
    templateImg.addEventListener('error', () => {
      showStatus(`Missing template image at ${TEMPLATE_PATH}. Save your worksheet image as assets/template.jpg.`, true, 0);
    }, { once: true });
  }

  init();
})();