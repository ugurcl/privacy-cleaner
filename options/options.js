const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

async function send(msg) {
  try {
    return await chrome.runtime.sendMessage(msg);
  } catch {
    return null;
  }
}

function formatTime(ts) {
  if (!ts) return 'Never';
  return new Date(ts).toLocaleString();
}

function esc(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// Tab navigation
$$('.nav-item').forEach((item) => {
  item.addEventListener('click', (e) => {
    e.preventDefault();
    $$('.nav-item').forEach((n) => n.classList.remove('active'));
    $$('.tab').forEach((t) => t.classList.remove('active'));
    item.classList.add('active');
    $(`#tab-${item.dataset.tab}`).classList.add('active');
  });
});

// ==================== RULES ====================

async function loadRules() {
  const rules = await send({ action: 'getRules' });
  if (!rules) return;
  const list = $('#rules-list');
  const empty = $('#rules-empty');

  list.querySelectorAll('.rule-item').forEach((el) => el.remove());

  if (rules.length === 0) {
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';

  rules.forEach((rule) => {
    const el = document.createElement('div');
    el.className = 'rule-item';

    const tags = [];
    if (rule.cleanHistory) tags.push('History');
    if (rule.cleanCookies) tags.push('Cookies');
    if (rule.cleanCache) tags.push('Cache');
    if (rule.cleanStorage) tags.push('Storage');

    el.innerHTML = `
      <div class="rule-info">
        <div class="rule-domain">${esc(rule.domain)}</div>
        <div class="rule-meta">
          <span class="rule-tag ${esc(rule.trigger)}">${esc(rule.trigger.replace('_', ' '))}</span>
          <span>${esc(tags.join(', '))}</span>
        </div>
      </div>
      <div class="rule-actions">
        <button class="rule-btn run" title="Run now">&#x25B6;</button>
        <button class="rule-btn edit" title="Edit">&#x270E;</button>
        <button class="rule-btn delete" title="Delete">&#x2715;</button>
      </div>
    `;

    el.querySelector('.run').addEventListener('click', async (e) => {
      e.target.disabled = true;
      e.target.textContent = '...';
      await send({ action: 'cleanByRule', rule });
      e.target.textContent = '\u25B6';
      e.target.disabled = false;
      loadStats();
    });

    el.querySelector('.edit').addEventListener('click', () => {
      editRule(rule);
    });

    el.querySelector('.delete').addEventListener('click', async () => {
      await send({ action: 'deleteRule', id: rule.id });
      loadRules();
    });

    list.appendChild(el);
  });
}

function editRule(rule) {
  const form = $('#rule-form');
  form.style.display = 'block';
  $('#rule-id').value = rule ? rule.id : '';
  $('#rule-domain').value = rule ? rule.domain : '';
  $('#rule-trigger').value = rule ? rule.trigger : 'manual';
  $('#rule-time-range').value = rule ? (rule.timeRange || 'all') : 'all';
  $('#rule-history').checked = rule ? rule.cleanHistory !== false : true;
  $('#rule-cookies').checked = rule ? rule.cleanCookies !== false : true;
  $('#rule-cache').checked = rule ? rule.cleanCache !== false : true;
  $('#rule-storage').checked = rule ? rule.cleanStorage !== false : true;
  $('#rule-domain').focus();
}

$('#add-rule-btn').addEventListener('click', () => editRule(null));

$('#cancel-rule-btn').addEventListener('click', () => {
  $('#rule-form').style.display = 'none';
});

$('#save-rule-btn').addEventListener('click', async () => {
  const domain = $('#rule-domain').value.trim()
    .replace(/^(https?:\/\/)/i, '')
    .replace(/^www\./i, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '')
    .toLowerCase();
  if (!domain) return;

  const rule = {
    domain,
    trigger: $('#rule-trigger').value,
    timeRange: $('#rule-time-range').value,
    cleanHistory: $('#rule-history').checked,
    cleanCookies: $('#rule-cookies').checked,
    cleanCache: $('#rule-cache').checked,
    cleanStorage: $('#rule-storage').checked,
  };

  const id = $('#rule-id').value;
  if (id) rule.id = id;

  await send({ action: 'saveRule', rule });
  $('#rule-form').style.display = 'none';
  loadRules();
});

// ==================== WHITELIST ====================

async function loadWhitelist() {
  const list = await send({ action: 'getWhitelist' });
  if (!list) return;
  const container = $('#whitelist-list');
  const empty = $('#whitelist-empty');

  container.querySelectorAll('.whitelist-item').forEach((el) => el.remove());

  if (list.length === 0) {
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';

  list.forEach((domain) => {
    const el = document.createElement('div');
    el.className = 'whitelist-item';
    el.innerHTML = `
      <span class="whitelist-domain">${esc(domain)}</span>
      <button class="whitelist-remove">Remove</button>
    `;
    el.querySelector('.whitelist-remove').addEventListener('click', async () => {
      await send({ action: 'removeFromWhitelist', domain });
      loadWhitelist();
    });
    container.appendChild(el);
  });
}

$('#whitelist-add-btn').addEventListener('click', async () => {
  const input = $('#whitelist-input');
  const domain = input.value.trim()
    .replace(/^(https?:\/\/)/i, '')
    .replace(/^www\./i, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '')
    .toLowerCase();
  if (!domain) return;
  await send({ action: 'addToWhitelist', domain });
  input.value = '';
  loadWhitelist();
});

$('#whitelist-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') $('#whitelist-add-btn').click();
});

// ==================== SETTINGS ====================

async function loadSettings() {
  const settings = await send({ action: 'getSettings' });
  if (!settings) return;
  $('#set-history').checked = settings.cleanHistory !== false;
  $('#set-cookies').checked = settings.cleanCookies !== false;
  $('#set-cache').checked = settings.cleanCache !== false;
  $('#set-storage').checked = settings.cleanStorage !== false;
  $('#set-interval').value = String(settings.periodicInterval || 60);
}

$('#save-settings-btn').addEventListener('click', async () => {
  const settings = {
    cleanHistory: $('#set-history').checked,
    cleanCookies: $('#set-cookies').checked,
    cleanCache: $('#set-cache').checked,
    cleanStorage: $('#set-storage').checked,
    periodicInterval: parseInt($('#set-interval').value),
  };
  await send({ action: 'saveSettings', settings });
  $('#settings-status').textContent = 'Settings saved!';
  setTimeout(() => { $('#settings-status').textContent = ''; }, 2000);
});

$('#export-btn').addEventListener('click', async () => {
  const data = await send({ action: 'exportData' });
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'privacy-cleaner-settings.json';
  a.click();
  URL.revokeObjectURL(url);
});

$('#import-btn').addEventListener('click', () => {
  $('#import-file').click();
});

$('#import-file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const text = await file.text();
  try {
    const data = JSON.parse(text);
    await send({ action: 'importData', data });
    loadRules();
    loadWhitelist();
    loadSettings();
    loadStats();
    $('#settings-status').textContent = 'Imported successfully!';
    setTimeout(() => { $('#settings-status').textContent = ''; }, 2000);
  } catch {
    $('#settings-status').textContent = 'Invalid file format.';
  }
  e.target.value = '';
});

// ==================== STATS ====================

async function loadStats() {
  const stats = await send({ action: 'getStats' });
  if (!stats) return;
  $('#stat-total').textContent = stats.totalCleaned.toLocaleString();
  $('#stat-history').textContent = stats.historyCleaned.toLocaleString();
  $('#stat-cookies').textContent = stats.cookiesCleaned.toLocaleString();
  $('#stat-storage').textContent = stats.storageCleaned.toLocaleString();
  $('#stat-last-cleanup').textContent = formatTime(stats.lastCleanup);
}

// ==================== INIT ====================

loadRules();
loadWhitelist();
loadSettings();
loadStats();
