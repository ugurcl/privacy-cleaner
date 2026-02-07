const $ = (sel) => document.querySelector(sel);

const domainInput = $('#domain-input');
const searchBtn = $('#search-btn');
const timeRange = $('#time-range');
const resultsDiv = $('#results');
const resultDomain = $('#result-domain');
const historyCount = $('#history-count');
const cookieCount = $('#cookie-count');
const cleanStatus = $('#clean-status');
const totalCleaned = $('#total-cleaned');
const lastCleanup = $('#last-cleanup');

async function send(msg) {
  try {
    return await chrome.runtime.sendMessage(msg);
  } catch (err) {
    showStatus('Extension error: ' + err.message, 'error');
    return null;
  }
}

function showStatus(text, type) {
  cleanStatus.textContent = text;
  cleanStatus.className = 'clean-status ' + (type || '');
  if (type === 'success') {
    setTimeout(() => { cleanStatus.textContent = ''; cleanStatus.className = 'clean-status'; }, 3000);
  }
}

function formatTime(ts) {
  if (!ts) return 'Never';
  const d = new Date(ts);
  const now = new Date();
  const diff = now - d;
  if (diff < 60000) return 'Just now';
  if (diff < 3600000) return Math.floor(diff / 60000) + 'm ago';
  if (diff < 86400000) return Math.floor(diff / 3600000) + 'h ago';
  return d.toLocaleDateString();
}

async function loadStats() {
  const stats = await send({ action: 'getStats' });
  if (!stats) return;
  totalCleaned.textContent = stats.totalCleaned.toLocaleString();
  lastCleanup.textContent = formatTime(stats.lastCleanup);
}

async function search() {
  let domain = domainInput.value.trim()
    .replace(/^(https?:\/\/)/i, '')
    .replace(/^www\./i, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '')
    .toLowerCase();
  if (!domain) return;

  domainInput.value = domain;
  resultDomain.textContent = domain;
  historyCount.textContent = '...';
  cookieCount.textContent = '...';
  resultsDiv.style.display = 'block';
  searchBtn.disabled = true;

  const info = await send({ action: 'getDomainInfo', domain });
  searchBtn.disabled = false;
  if (!info) return;
  historyCount.textContent = info.historyCount.toLocaleString();
  cookieCount.textContent = info.cookieCount.toLocaleString();
}

searchBtn.addEventListener('click', search);
domainInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') search();
});

function disableActions(disabled) {
  $$('.action-btn').forEach((btn) => { btn.disabled = disabled; });
  $('#quick-clean').disabled = disabled;
}

const $$ = (sel) => document.querySelectorAll(sel);

$('#clean-history').addEventListener('click', async () => {
  const domain = resultDomain.textContent;
  showStatus('Cleaning history...');
  disableActions(true);
  const result = await send({ action: 'deleteHistory', domain, timeRange: timeRange.value });
  disableActions(false);
  if (!result) return;
  showStatus(`Deleted ${result.deleted.toLocaleString()} history entries`, 'success');
  await search();
  await loadStats();
});

$('#clean-cookies').addEventListener('click', async () => {
  const domain = resultDomain.textContent;
  showStatus('Cleaning cookies...');
  disableActions(true);
  const result = await send({ action: 'deleteCookies', domain });
  disableActions(false);
  if (!result) return;
  showStatus(`Deleted ${result.deleted.toLocaleString()} cookies`, 'success');
  await search();
  await loadStats();
});

$('#clean-storage').addEventListener('click', async () => {
  const domain = resultDomain.textContent;
  showStatus('Clearing storage...');
  disableActions(true);
  const result = await send({ action: 'clearSiteData', domain });
  disableActions(false);
  if (!result) return;
  showStatus(`Cleared storage for ${result.cleared} tab(s)`, 'success');
  await loadStats();
});

$('#clean-all-domain').addEventListener('click', async () => {
  const domain = resultDomain.textContent;
  showStatus('Cleaning all data...');
  disableActions(true);
  const result = await send({ action: 'cleanDomain', domain, options: { timeRange: timeRange.value } });
  disableActions(false);
  if (!result) return;
  const total = (result.history || 0) + (result.cookies || 0) + (result.storage || 0);
  showStatus(`Cleaned ${total.toLocaleString()} items (${result.history} history, ${result.cookies} cookies)`, 'success');
  await search();
  await loadStats();
});

$('#quick-clean').addEventListener('click', async () => {
  showStatus('Running all rules...');
  disableActions(true);
  const results = await send({ action: 'cleanAll' });
  disableActions(false);
  if (!results) return;
  if (results.length === 0) {
    showStatus('No rules configured. Add rules in settings.', 'error');
  } else {
    const total = results.reduce((sum, r) => sum + (r.history || 0) + (r.cookies || 0) + (r.storage || 0), 0);
    showStatus(`Cleaned ${total.toLocaleString()} items across ${results.length} domain(s)`, 'success');
  }
  await loadStats();
});

$('#open-settings').addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
});

loadStats();
domainInput.focus();
