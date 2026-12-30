(() => {
  'use strict';

  const DRAFT_KEY = 'numerology_worksheet_draft_v1';
  const INK_RGB = [20 / 255, 77 / 255, 35 / 255]; // #144d23
  const TEMPLATE_PATH = './assets/template.jpg';
  const CUSTOM_FONT_PATH = null; // e.g. './fonts/NotoSerif-Bold.ttf' (must be TTF/OTF)
  const MAX_DATA_URL_BYTES = 2 * 1024 * 1024; // ~2 MB cap for data: download links

  // Detect iPadOS (including desktop-mode UA), iOS, and Safari
  const isAppleMobile =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isSafari =
    /^((?!chrome|android|crios|fxios|edgios).)*safari/i.test(navigator.userAgent);
  const useWebKitSafeDownload = isAppleMobile || isSafari;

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

  let aspectRatio = 1600 / 873;
  let statusTimer = null;
  let isExporting = false;
  let templateBytesCache = null;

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
        saveDraft();
      });

      overlayLayer.appendChild(el);
    }

    loadDraft();
    updateNameSums();
    for (const f of FIELDS) {
      if (f.type === 'cell') adjustCellFont(getEl(f.id), f);
    }
  }

  function adjustCellFont(el, f) {
    if (!el) return;
    const len = el.value.trim().length;
    const scale = len <= 2 ? 1 : len === 3 ? 0.80 : len === 4 ? 0.64 : len === 5 ? 0.52 : 0.43;
    el.style.fontSize = `${f.fontSizePct * scale * 100}cqw`;
  }

  // --- Draft Persistence ---
  function saveDraft() {
    const payload = {
      gender: genderSelect.value,
      includeDerived: includeDerivedChk.checked,
      fields: {},
    };
    for (const f of FIELDS) {
      const el = getEl(f.id);
      if (el) payload.fields[f.id] = el.value;
    }
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(payload));
    } catch (_) {}
  }

  function loadDraft() {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const payload = JSON.parse(raw);
      if (payload.gender) genderSelect.value = payload.gender;
      if (typeof payload.includeDerived === 'boolean') includeDerivedChk.checked = payload.includeDerived;
      const fields = payload.fields || {};
      for (const f of FIELDS) {
        const el = getEl(f.id);
        if (el && typeof fields[f.id] === 'string') {
          el.value = fields[f.id];
        }
      }
    } catch (_) {}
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

    saveDraft();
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

  // --- Shared Button Style ---
  const BTN_STYLE = [
    'display:inline-flex',
    'align-items:center',
    'justify-content:center',
    'padding:8px 14px',
    'border-radius:6px',
    'font-size:13px',
    'font-weight:600',
    'text-decoration:none',
    'cursor:pointer',
    'border:1px solid #3c704b',
    'background:#1f3826',
    'color:#eefaf1',
  ].join(';');

  async function sharePdfFile(pdfFile, filename) {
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
  function openPreviewModal(pdfBlobUrl, filename, pdfFile, canShareFiles) {
    if (!previewModal) {
      const overlay = document.createElement('div');
      overlay.id = 'pdf-preview-modal';
      overlay.style.cssText = [
        'position:fixed',
        'inset:0',
        'z-index:100',
        'background:rgba(0,0,0,0.82)',
        'display:flex',
        'align-items:center',
        'justify-content:center',
        'padding:14px',
      ].join(';');

      const box = document.createElement('div');
      box.style.cssText = [
        'width:min(100%, 760px)',
        'height:min(90vh, 920px)',
        'background:#121b15',
        'border:1px solid #2e8549',
        'border-radius:10px',
        'display:flex',
        'flex-direction:column',
        'overflow:hidden',
      ].join(';');

      const header = document.createElement('div');
      header.style.cssText = [
        'display:flex',
        'flex-wrap:wrap',
        'align-items:center',
        'justify-content:space-between',
        'gap:8px',
        'padding:10px 12px',
        'border-bottom:1px solid #283b2e',
        'font-size:13px',
        'color:#e6f6ea',
      ].join(';');

      const titleEl = document.createElement('div');
      titleEl.style.cssText = 'font-weight:600;word-break:break-all;';
      header.appendChild(titleEl);

      const actions = document.createElement('div');
      actions.style.cssText = 'display:flex;gap:8px;align-items:center;';
      header.appendChild(actions);

      const frame = document.createElement('iframe');
      frame.title = 'PDF Preview';
      frame.style.cssText = 'flex:1;width:100%;border:0;background:#fff;';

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
      shareBtn.textContent = 'Share / Save';
      shareBtn.style.cssText = BTN_STYLE + ';background:#1c6b34;border-color:#2e9a4f;padding:6px 12px;';
      shareBtn.addEventListener('click', () => sharePdfFile(pdfFile, filename));
      previewModal.actions.appendChild(shareBtn);
    }

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = 'Close';
    closeBtn.style.cssText = BTN_STYLE + ';background:transparent;border-color:#44594a;padding:6px 12px;';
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
    panel.hidden = true;
    panel.style.cssText = [
      'max-width:680px',
      'margin:10px auto 0',
      'padding:12px 14px',
      'border-radius:8px',
      'background:#15251a',
      'border:1px solid #2e8549',
      'color:#e6f6ea',
      'font-size:13px',
      'text-align:center',
      'display:flex',
      'flex-direction:column',
      'gap:8px',
    ].join(';');

    statusBanner.insertAdjacentElement('afterend', panel);
    return panel;
  }

  function showExportPanel({ pdfBlob, pdfBlobUrl, downloadHref, filename, pdfFile, canShareFiles }) {
    const panel = ensureExportPanel();
    panel.innerHTML = '';
    panel.hidden = false;

    const title = document.createElement('div');
    title.style.fontWeight = '600';
    title.textContent = `PDF Ready: ${filename} (${Math.round(pdfBlob.size / 1024)} KB)`;
    panel.appendChild(title);

    const row = document.createElement('div');
    row.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;justify-content:center;';

    // On iPadOS/iOS, Share / Save to Files uses the raw File object directly (most reliable)
    if (canShareFiles) {
      const shareBtn = document.createElement('button');
      shareBtn.type = 'button';
      shareBtn.textContent = 'Share / Save to Files';
      shareBtn.style.cssText = isAppleMobile
        ? BTN_STYLE + ';background:#1c6b34;border-color:#2e9a4f;'
        : BTN_STYLE;
      shareBtn.addEventListener('click', () => sharePdfFile(pdfFile, filename));
      row.appendChild(shareBtn);
    }

    // No target="_blank" and no rel="noopener" (avoids WebKitBlobResource error 1)
    const dlLink = document.createElement('a');
    dlLink.href = downloadHref;
    dlLink.download = filename;
    dlLink.textContent = 'Download PDF';
    dlLink.style.cssText = (!isAppleMobile || !canShareFiles)
      ? BTN_STYLE + ';background:#1c6b34;border-color:#2e9a4f;'
      : BTN_STYLE;
    row.appendChild(dlLink);

    // Same-tab modal preview stays inside the originating WebKit process
    const previewBtn = document.createElement('button');
    previewBtn.type = 'button';
    previewBtn.textContent = 'Preview Here';
    previewBtn.style.cssText = BTN_STYLE;
    previewBtn.addEventListener('click', () => openPreviewModal(pdfBlobUrl, filename, pdfFile, canShareFiles));
    row.appendChild(previewBtn);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = 'Close';
    closeBtn.style.cssText = BTN_STYLE + ';background:transparent;border-color:#3b4d40;color:#b8cabd;';
    closeBtn.addEventListener('click', () => { panel.hidden = true; });
    row.appendChild(closeBtn);

    panel.appendChild(row);

    const note = document.createElement('div');
    note.style.cssText = 'font-size:11px;color:#b6cbb9;line-height:1.4;';
    note.textContent = isAppleMobile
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
      await setProgress('Exporting (1/4): Loading template...');
      const imgBytes = await loadTemplateBytes();

      const pdfDoc = await PDFDocument.create();
      const bgImage = isPngBytes(imgBytes)
        ? await withTimeout(pdfDoc.embedPng(imgBytes), 12000, 'Embedding PNG template')
        : await withTimeout(pdfDoc.embedJpg(imgBytes), 12000, 'Embedding JPEG template');

      const pageW = 595;
      const pageH = pageW * (bgImage.height / bgImage.width);
      const page = pdfDoc.addPage([pageW, pageH]);
      page.drawImage(bgImage, { x: 0, y: 0, width: pageW, height: pageH });

      await setProgress('Exporting (2/4): Loading font...');
      const { font, usingCustomFont, fellBack } = await loadPdfFont(pdfDoc, StandardFonts);
      const ink = rgb(INK_RGB[0], INK_RGB[1], INK_RGB[2]);
      let hadUnsupported = false;

      await setProgress('Exporting (3/4): Drawing details...');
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

      await setProgress('Exporting (4/4): Saving PDF...');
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

      let canShareFiles = false;
      if (pdfFile && typeof navigator.share === 'function') {
        try {
          canShareFiles = typeof navigator.canShare !== 'function' || navigator.canShare({ files: [pdfFile] });
        } catch (_) {
          canShareFiles = false;
        }
      }

      showExportPanel({ pdfBlob, pdfBlobUrl, downloadHref, filename, pdfFile, canShareFiles });

      // Skip programmatic post-await auto-click on Safari/iPadOS so it does not trigger blocked blob tabs
      if (!useWebKitSafeDownload) {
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
          isAppleMobile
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

  // --- Event Wiring ---
  btnAutofill.addEventListener('click', autoFillFromDob);
  genderSelect.addEventListener('change', saveDraft);
  includeDerivedChk.addEventListener('change', saveDraft);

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
    if (!confirm('Clear all filled details on the worksheet?')) return;
    localStorage.removeItem(DRAFT_KEY);
    for (const f of FIELDS) {
      const el = getEl(f.id);
      if (el) {
        el.value = '';
        if (f.type === 'cell') adjustCellFont(el, f);
      }
    }
    updateNameSums();
    const panel = document.getElementById('export-ready-panel');
    if (panel) panel.hidden = true;
    showStatus('Worksheet cleared.');
  });

  btnExport.addEventListener('click', exportExactPdf);

  function init() {
    if (templateImg.naturalWidth && templateImg.naturalHeight) {
      aspectRatio = templateImg.naturalHeight / templateImg.naturalWidth;
    }
    buildInputs();
  }

  if (templateImg.complete && templateImg.naturalWidth) {
    init();
  } else {
    templateImg.addEventListener('load', init, { once: true });
    templateImg.addEventListener('error', () => {
      showStatus(`Missing template image at ${TEMPLATE_PATH}. Save your worksheet image as assets/template.jpg.`, true, 0);
    }, { once: true });
  }
})();