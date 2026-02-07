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
  return chrome.runtime.sendMessage(msg);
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
  totalCleaned.textContent = stats.totalCleaned.toLocaleString();
  lastCleanup.textContent = formatTime(stats.lastCleanup);
}

async function search() {
  const domain = domainInput.value.trim().replace(/^(https?:\/\/)/i, '').replace(/\/+$/, '');
  if (!domain) return;

  domainInput.value = domain;
  resultDomain.textContent = domain;
  historyCount.textContent = '...';
  cookieCount.textContent = '...';
  resultsDiv.style.display = 'block';

  const info = await send({ action: 'getDomainInfo', domain });
  historyCount.textContent = info.historyCount;
  cookieCount.textContent = info.cookieCount;
}

searchBtn.addEventListener('click', search);
domainInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') search();
});

$('#clean-history').addEventListener('click', async () => {
  const domain = resultDomain.textContent;
  showStatus('Cleaning history...');
  const result = await send({ action: 'deleteHistory', domain, timeRange: timeRange.value });
  showStatus(`Deleted ${result.deleted} history entries`, 'success');
  await search();
  await loadStats();
});

$('#clean-cookies').addEventListener('click', async () => {
  const domain = resultDomain.textContent;
  showStatus('Cleaning cookies...');
  const result = await send({ action: 'deleteCookies', domain });
  showStatus(`Deleted ${result.deleted} cookies`, 'success');
  await search();
  await loadStats();
});

$('#clean-storage').addEventListener('click', async () => {
  const domain = resultDomain.textContent;
  showStatus('Clearing storage...');
  const result = await send({ action: 'clearSiteData', domain });
  showStatus(`Cleared storage for ${result.cleared} tab(s)`, 'success');
  await loadStats();
});

$('#clean-all-domain').addEventListener('click', async () => {
  const domain = resultDomain.textContent;
  showStatus('Cleaning all data...');
  const result = await send({ action: 'cleanDomain', domain, options: { timeRange: timeRange.value } });
  const total = (result.history || 0) + (result.cookies || 0) + (result.storage || 0);
  showStatus(`Cleaned ${total} items (${result.history} history, ${result.cookies} cookies)`, 'success');
  await search();
  await loadStats();
});

$('#quick-clean').addEventListener('click', async () => {
  showStatus('Running all rules...');
  const results = await send({ action: 'cleanAll' });
  if (results.length === 0) {
    showStatus('No rules configured. Add rules in settings.', 'error');
  } else {
    const total = results.reduce((sum, r) => sum + (r.history || 0) + (r.cookies || 0) + (r.storage || 0), 0);
    showStatus(`Cleaned ${total} items across ${results.length} domain(s)`, 'success');
  }
  await loadStats();
});

$('#open-settings').addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
});

loadStats();
domainInput.focus();
