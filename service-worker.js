import { cleanAll, cleanByRule, cleanDomain, getDomainInfo, searchHistory, getCookies, deleteHistory, deleteCookies, clearSiteData } from './lib/cleaner.js';
import { getRules, getWhitelist, getSettings, getStats, saveRule, deleteRule, addToWhitelist, removeFromWhitelist, saveSettings, exportData, importData } from './lib/storage.js';

chrome.runtime.onInstalled.addListener(async () => {
  await setupAlarms();
});

chrome.runtime.onStartup.addListener(async () => {
  const rules = await getRules();
  const startupRules = rules.filter((r) => r.trigger === 'startup');
  for (const rule of startupRules) {
    await cleanByRule(rule);
  }
  await setupAlarms();
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'periodic-cleanup') {
    const rules = await getRules();
    const periodicRules = rules.filter((r) => r.trigger === 'periodic');
    for (const rule of periodicRules) {
      await cleanByRule(rule);
    }
  }
});

const tabUrls = new Map();

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (tab.url) {
    try {
      tabUrls.set(tabId, new URL(tab.url).hostname.toLowerCase());
    } catch { /* skip invalid urls */ }
  }
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  const host = tabUrls.get(tabId);
  tabUrls.delete(tabId);
  if (!host) return;

  const rules = await getRules();
  const tabCloseRules = rules.filter((r) => r.trigger === 'tab_close');
  for (const rule of tabCloseRules) {
    const d = rule.domain.toLowerCase();
    if (host === d || host === 'www.' + d || host === 'm.' + d || host.endsWith('.' + d)) {
      await cleanByRule(rule);
    }
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'trigger-cleanup') {
    await cleanAll();
  }
});

async function setupAlarms() {
  await chrome.alarms.clearAll();
  const rules = await getRules();
  const hasPeriodic = rules.some((r) => r.trigger === 'periodic');
  if (hasPeriodic) {
    const settings = await getSettings();
    chrome.alarms.create('periodic-cleanup', {
      periodInMinutes: settings.periodicInterval || 60,
    });
  }
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  handleMessage(request).then(sendResponse).catch((err) => sendResponse({ error: err.message }));
  return true;
});

async function handleMessage(msg) {
  switch (msg.action) {
    case 'getDomainInfo':
      return getDomainInfo(msg.domain);
    case 'searchHistory':
      return searchHistory(msg.domain, msg.timeRange);
    case 'cleanDomain':
      return cleanDomain(msg.domain, msg.options);
    case 'deleteHistory':
      return { deleted: await deleteHistory(msg.domain, msg.timeRange) };
    case 'deleteCookies':
      return { deleted: await deleteCookies(msg.domain) };
    case 'clearSiteData':
      return { cleared: await clearSiteData(msg.domain) };
    case 'cleanAll':
      return cleanAll();
    case 'cleanByRule':
      return cleanByRule(msg.rule);

    case 'getRules':
      return getRules();
    case 'saveRule': {
      const rule = await saveRule(msg.rule);
      await setupAlarms();
      return rule;
    }
    case 'deleteRule':
      await deleteRule(msg.id);
      await setupAlarms();
      return { success: true };

    case 'getWhitelist':
      return getWhitelist();
    case 'addToWhitelist':
      return addToWhitelist(msg.domain);
    case 'removeFromWhitelist':
      await removeFromWhitelist(msg.domain);
      return { success: true };

    case 'getSettings':
      return getSettings();
    case 'saveSettings':
      await saveSettings(msg.settings);
      if (msg.settings.periodicInterval) await setupAlarms();
      return { success: true };

    case 'getStats':
      return getStats();

    case 'exportData':
      return exportData();
    case 'importData':
      await importData(msg.data);
      await setupAlarms();
      return { success: true };

    default:
      return { error: 'Unknown action' };
  }
}
