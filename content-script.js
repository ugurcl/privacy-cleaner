chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'clearPageStorage') {
    try {
      localStorage.clear();
      sessionStorage.clear();
      sendResponse({ success: true });
    } catch (err) {
      sendResponse({ success: false, error: err.message });
    }
  }
});
