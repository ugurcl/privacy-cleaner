import { getRules, getWhitelist, getSettings, isWhitelisted, updateStats } from './storage.js';

function timeRangeToMs(range) {
  const now = Date.now();
  switch (range) {
    case '1h': return now - 3600000;
    case 'today': {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      return d.getTime();
    }
    case '7d': return now - 604800000;
    case '30d': return now - 2592000000;
    default: return 0;
  }
}

function normalizeDomain(raw) {
  return raw
    .replace(/^(https?:\/\/)/i, '')
    .replace(/^www\./i, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '')
    .toLowerCase()
    .trim();
}

function matchesDomain(url, domain) {
  try {
    const host = new URL(url).hostname.toLowerCase();
    const d = domain.toLowerCase();
    return host === d || host === 'www.' + d || host === 'm.' + d || host.endsWith('.' + d);
  } catch {
    return false;
  }
}

export async function searchHistory(domain, timeRange) {
  const since = timeRangeToMs(timeRange);
  const all = [];
  const seen = new Set();
  const prefixes = [domain, `www.${domain}`, `m.${domain}`];

  for (const prefix of prefixes) {
    let batch;
    let endTime = Date.now();
    do {
      batch = await chrome.history.search({ text: prefix, startTime: since, endTime, maxResults: 10000 });
      for (const item of batch) {
        if (!seen.has(item.url) && matchesDomain(item.url, domain)) {
          seen.add(item.url);
          all.push(item);
        }
      }
      if (batch.length === 10000) {
        endTime = batch[batch.length - 1].lastVisitTime - 1;
      }
    } while (batch.length === 10000);
  }

  return all;
}

export async function deleteHistory(domain, timeRange) {
  const items = await searchHistory(domain, timeRange);
  const BATCH = 500;
  let deleted = 0;

  for (let i = 0; i < items.length; i += BATCH) {
    const chunk = items.slice(i, i + BATCH);
    await Promise.all(chunk.map((item) => chrome.history.deleteUrl({ url: item.url })));
    deleted += chunk.length;
  }

  return deleted;
}

export async function getCookies(domain) {
  const d = normalizeDomain(domain);
  const variants = [d, `.${d}`, `www.${d}`, `.www.${d}`, `m.${d}`, `.m.${d}`];
  const seen = new Set();
  const all = [];

  for (const v of variants) {
    try {
      const cookies = await chrome.cookies.getAll({ domain: v });
      for (const c of cookies) {
        const key = `${c.domain}|${c.name}|${c.path}`;
        if (!seen.has(key)) {
          seen.add(key);
          all.push(c);
        }
      }
    } catch { /* skip invalid domain queries */ }
  }

  return all;
}

export async function deleteCookies(domain) {
  const cookies = await getCookies(domain);
  const BATCH = 200;
  let deleted = 0;

  for (let i = 0; i < cookies.length; i += BATCH) {
    const chunk = cookies.slice(i, i + BATCH);
    await Promise.all(chunk.map((cookie) => {
      const cookieDomain = cookie.domain.startsWith('.') ? cookie.domain.slice(1) : cookie.domain;
      const protocol = cookie.secure ? 'https' : 'http';
      const url = `${protocol}://${cookieDomain}${cookie.path}`;
      return chrome.cookies.remove({ url, name: cookie.name }).catch(() => null);
    }));
    deleted += chunk.length;
  }

  return deleted;
}

export async function clearSiteData(domain) {
  const origins = [
    `https://${domain}`,
    `https://www.${domain}`,
    `https://m.${domain}`,
    `http://${domain}`,
    `http://www.${domain}`,
  ];
  await chrome.browsingData.remove(
    { origins },
    { cacheStorage: true, indexedDB: true, localStorage: true, serviceWorkers: true, cache: true }
  );

  const tabs = await chrome.tabs.query({});
  let cleared = 0;
  for (const tab of tabs) {
    try {
      const host = new URL(tab.url).hostname;
      if (host === domain || host.endsWith('.' + domain)) {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: () => {
            localStorage.clear();
            sessionStorage.clear();
          },
        });
        cleared++;
      }
    } catch { /* skip protected tabs */ }
  }
  return cleared;
}

export async function cleanDomain(domain, options) {
  const d = normalizeDomain(domain);
  const settings = { ...(await getSettings()), ...options };
  const counts = { history: 0, cookies: 0, storage: 0 };

  if (settings.cleanHistory) {
    counts.history = await deleteHistory(d, settings.timeRange || 'all');
  }
  if (settings.cleanCookies) {
    counts.cookies = await deleteCookies(d);
  }
  if (settings.cleanStorage || settings.cleanCache) {
    counts.storage = await clearSiteData(d);
  }

  await updateStats(counts);
  return counts;
}

export async function cleanByRule(rule) {
  if (await isWhitelisted(rule.domain)) return null;
  return cleanDomain(rule.domain, {
    cleanHistory: rule.cleanHistory ?? true,
    cleanCookies: rule.cleanCookies ?? true,
    cleanStorage: rule.cleanStorage ?? true,
    cleanCache: rule.cleanCache ?? true,
    timeRange: rule.timeRange || 'all',
  });
}

export async function cleanAll() {
  const rules = await getRules();
  const whitelist = await getWhitelist();
  const results = [];

  for (const rule of rules) {
    const domainLower = rule.domain.toLowerCase();
    if (whitelist.some((w) => domainLower === w || domainLower.endsWith('.' + w))) continue;
    const counts = await cleanByRule(rule);
    if (counts) results.push({ domain: rule.domain, ...counts });
  }

  return results;
}

export async function getDomainInfo(domain) {
  const d = normalizeDomain(domain);
  const [history, cookies] = await Promise.all([
    searchHistory(d, 'all'),
    getCookies(d),
  ]);
  return {
    domain: d,
    historyCount: history.length,
    cookieCount: cookies.length,
  };
}
