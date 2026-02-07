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

export async function searchHistory(domain, timeRange) {
  const since = timeRangeToMs(timeRange);
  const results = await chrome.history.search({ text: domain, startTime: since, maxResults: 10000 });
  return results.filter((item) => {
    try {
      const host = new URL(item.url).hostname;
      return host === domain || host.endsWith('.' + domain);
    } catch {
      return false;
    }
  });
}

export async function deleteHistory(domain, timeRange) {
  const items = await searchHistory(domain, timeRange);
  const promises = items.map((item) => chrome.history.deleteUrl({ url: item.url }));
  await Promise.all(promises);
  return items.length;
}

export async function getCookies(domain) {
  return chrome.cookies.getAll({ domain });
}

export async function deleteCookies(domain) {
  const cookies = await getCookies(domain);
  const promises = cookies.map((cookie) => {
    const protocol = cookie.secure ? 'https' : 'http';
    const url = `${protocol}://${cookie.domain}${cookie.path}`;
    return chrome.cookies.remove({ url, name: cookie.name });
  });
  await Promise.all(promises);
  return cookies.length;
}

export async function clearSiteData(domain) {
  const origin = `https://${domain}`;
  await chrome.browsingData.remove(
    { origins: [origin] },
    { cacheStorage: true, indexedDB: true, localStorage: true, serviceWorkers: true }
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
  const settings = options || (await getSettings());
  const counts = { history: 0, cookies: 0, storage: 0 };

  if (settings.cleanHistory) {
    counts.history = await deleteHistory(domain, options?.timeRange || 'all');
  }
  if (settings.cleanCookies) {
    counts.cookies = await deleteCookies(domain);
  }
  if (settings.cleanStorage || settings.cleanCache) {
    counts.storage = await clearSiteData(domain);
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
  const [history, cookies] = await Promise.all([
    searchHistory(domain, 'all'),
    getCookies(domain),
  ]);
  return {
    domain,
    historyCount: history.length,
    cookieCount: cookies.length,
  };
}
