// CareerTracker'ın adresi. Canlıya geçince burayı canlı adresle değiştir; sonunda "/" olmasın.
const APP_URL = "http://localhost:5173";

importScripts("transfer.js");

chrome.action.onClicked.addListener(async (tab) => {
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["transfer.js", "picker.js"],
    });
  } catch {
    await showUnsupported(tab.id);
  }
});

async function showUnsupported(tabId) {
  await chrome.action.setPopup({ tabId, popup: "unsupported.html" });
  try {
    await chrome.action.openPopup();
  } catch {
    // Pencere açılamadıysa kullanıcı yine de bir ipucu görsün.
    await chrome.action.setBadgeBackgroundColor({ tabId, color: "#b91c1c" });
    await chrome.action.setBadgeText({ tabId, text: "!" });
    await chrome.action.setTitle({ tabId, title: "Bu sayfada çalışmıyor" });
  }
}

// Pencere açıkken sıfırlamak onu kapatabilir; bu yüzden sayfa değişince sıfırlanır.
chrome.tabs.onUpdated.addListener(async (tabId, info) => {
  if (info.status !== "loading") return;
  try {
    await chrome.action.setPopup({ tabId, popup: "" });
    await chrome.action.setBadgeText({ tabId, text: "" });
    await chrome.action.setTitle({ tabId, title: "" });
  } catch {
    // Sekme bu arada kapanmış olabilir.
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "careertracker:import") return;
  openImport(message, sender).then(sendResponse);
  return true;
});

async function openImport(message, sender) {
  if (sender.id !== chrome.runtime.id || !sender.tab) return { ok: false };
  if (typeof message.text !== "string") return { ok: false };
  if (CareerTrackerTransfer.findProblem(message.text)) return { ok: false };
  try {
    await chrome.tabs.create({
      url: CareerTrackerTransfer.buildUrl(APP_URL, message.text, sender.tab.url),
      index: sender.tab.index + 1,
      windowId: sender.tab.windowId,
      openerTabId: sender.tab.id,
    });
    return { ok: true };
  } catch {
    return { ok: false };
  }
}
