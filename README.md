# Privacy Cleaner

A Chrome extension to clean browsing history, cookies, and site data for specific domains. Set up automatic cleanup rules, whitelist trusted sites, and take control of your browsing privacy.

![Chrome](https://img.shields.io/badge/Chrome-Extension-4285F4?logo=googlechrome&logoColor=white)
![Manifest](https://img.shields.io/badge/Manifest-V3-green)
![License](https://img.shields.io/badge/License-MIT-blue)

## Features

### Domain-Based Cleanup
- Search any domain to see its history entries and cookies count
- Clean history, cookies, localStorage, sessionStorage, IndexedDB, and cache per domain
- Time range filter: last hour, today, last 7 days, last 30 days, or all time

### Automatic Cleanup Rules
- Create rules for specific domains with custom triggers:
  - **Manual** - clean on demand
  - **On browser startup** - clean when Chrome opens
  - **Periodic** - clean at intervals (30min, 1h, 6h, 12h, 24h)
  - **On tab close** - clean when any tab is closed
- Choose what to clean per rule: history, cookies, cache, storage

### Whitelist
- Protect important sites from being cleaned
- Whitelisted domains are skipped by all rules and quick clean

### Quick Clean
- One-click cleanup runs all configured rules
- Keyboard shortcut: `Ctrl+Shift+L`

### Statistics
- Track total items cleaned
- Breakdown by type: history entries, cookies, storage clears
- Last cleanup timestamp

### Settings Management
- Export/import settings as JSON
- Default cleanup options configuration
- Configurable periodic interval

## Installation

1. Download or clone this repository
2. Open Chrome and go to `chrome://extensions/`
3. Enable **Developer mode** (top right toggle)
4. Click **Load unpacked**
5. Select the `privacy-cleaner` folder

## Usage

### Popup (Quick Access)
Click the extension icon in the toolbar:
1. Type a domain name (e.g. `facebook.com`)
2. See how many history entries and cookies exist
3. Click individual buttons or **Clean All** to remove data

### Options Page (Settings)
Right-click the extension icon > **Options**, or click the gear icon in the popup:
- **Cleanup Rules** - add/edit/delete automated cleanup rules
- **Whitelist** - manage protected domains
- **Settings** - configure defaults and periodic interval
- **Statistics** - view cleanup history

## Permissions

| Permission | Usage |
|-----------|-------|
| `history` | Search and delete browsing history by domain |
| `cookies` | List and remove cookies by domain |
| `browsingData` | Clear localStorage, cache, IndexedDB per origin |
| `storage` | Store extension settings, rules, and stats |
| `scripting` | Clear page localStorage/sessionStorage via content script |
| `tabs` | Find open tabs for a domain to clear their storage |
| `alarms` | Schedule periodic cleanup tasks |

## Project Structure

```
privacy-cleaner/
├── manifest.json          # Extension manifest (MV3)
├── service-worker.js      # Background: events, alarms, message handling
├── content-script.js      # Page context: clear localStorage/sessionStorage
├── popup/
│   ├── popup.html         # Popup UI
│   ├── popup.css          # Popup styles (dark theme)
│   └── popup.js           # Popup logic
├── options/
│   ├── options.html       # Full settings page
│   ├── options.css        # Settings styles
│   └── options.js         # Settings logic (rules, whitelist, import/export)
├── lib/
│   ├── cleaner.js         # Core cleanup functions (history, cookies, storage)
│   └── storage.js         # chrome.storage wrapper (rules, whitelist, settings, stats)
└── images/
    ├── icon-16.png
    ├── icon-48.png
    └── icon-128.png
```

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl+Shift+L` | Quick clean (run all rules) |

## Tech Stack

| Component | Technology |
|-----------|------------|
| Platform | Chrome Extension (Manifest V3) |
| Language | Vanilla JavaScript (ES Modules) |
| Storage | chrome.storage.local |
| Background | Service Worker |

## License

MIT
