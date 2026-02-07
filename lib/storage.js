const KEYS = {
  RULES: 'cleanup_rules',
  WHITELIST: 'whitelist',
  SETTINGS: 'settings',
  STATS: 'stats',
};

const DEFAULT_SETTINGS = {
  cleanHistory: true,
  cleanCookies: true,
  cleanCache: true,
  cleanStorage: true,
};

async function get(key) {
  const result = await chrome.storage.local.get(key);
  return result[key];
}

async function set(key, value) {
  await chrome.storage.local.set({ [key]: value });
}

export async function getRules() {
  return (await get(KEYS.RULES)) || [];
}

export async function saveRule(rule) {
  const rules = await getRules();
  const idx = rules.findIndex((r) => r.id === rule.id);
  if (idx >= 0) {
    rules[idx] = rule;
  } else {
    rule.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    rules.push(rule);
  }
  await set(KEYS.RULES, rules);
  return rule;
}

export async function deleteRule(id) {
  const rules = await getRules();
  await set(KEYS.RULES, rules.filter((r) => r.id !== id));
}

export async function getWhitelist() {
  return (await get(KEYS.WHITELIST)) || [];
}

export async function addToWhitelist(domain) {
  const list = await getWhitelist();
  const clean = domain.replace(/^(https?:\/\/)/i, '').replace(/\/+$/, '').toLowerCase();
  if (!list.includes(clean)) {
    list.push(clean);
    await set(KEYS.WHITELIST, list);
  }
  return list;
}

export async function removeFromWhitelist(domain) {
  const list = await getWhitelist();
  await set(KEYS.WHITELIST, list.filter((d) => d !== domain));
}

export async function isWhitelisted(domain) {
  const list = await getWhitelist();
  const clean = domain.toLowerCase();
  return list.some((d) => clean === d || clean.endsWith('.' + d));
}

export async function getSettings() {
  return (await get(KEYS.SETTINGS)) || { ...DEFAULT_SETTINGS };
}

export async function saveSettings(settings) {
  await set(KEYS.SETTINGS, settings);
}

export async function getStats() {
  return (await get(KEYS.STATS)) || { totalCleaned: 0, historyCleaned: 0, cookiesCleaned: 0, storageCleaned: 0, lastCleanup: null };
}

export async function updateStats(counts) {
  const stats = await getStats();
  stats.totalCleaned += (counts.history || 0) + (counts.cookies || 0) + (counts.storage || 0);
  stats.historyCleaned += counts.history || 0;
  stats.cookiesCleaned += counts.cookies || 0;
  stats.storageCleaned += counts.storage || 0;
  stats.lastCleanup = Date.now();
  await set(KEYS.STATS, stats);
  return stats;
}

export async function exportData() {
  const rules = await getRules();
  const whitelist = await getWhitelist();
  const settings = await getSettings();
  return { rules, whitelist, settings };
}

export async function importData(data) {
  if (data.rules) await set(KEYS.RULES, data.rules);
  if (data.whitelist) await set(KEYS.WHITELIST, data.whitelist);
  if (data.settings) await set(KEYS.SETTINGS, data.settings);
}
