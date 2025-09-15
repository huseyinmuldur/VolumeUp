// MVVM mimarisi için Background Service Worker
class VolumeUpBackgroundService {
    constructor() {
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.loadSettings();
    }

    setupEventListeners() {
        // Eklenti yüklendiğinde
        chrome.runtime.onInstalled.addListener((details) => {
            if (details.reason === 'install') {
                this.showWelcomeMessage();
            }
        });

        // Eklenti güncellendiğinde
        chrome.runtime.onUpdateAvailable.addListener(() => {
            chrome.runtime.reload();
        });

        // Mesaj dinleyicisi
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            this.handleMessage(message, sender, sendResponse);
            return true; // Asenkron yanıt için
        });

        // Kısayol komutları
        if (chrome.commands) {
            chrome.commands.onCommand.addListener(async (command) => {
                await this.loadSettings();
                const current = this.settings?.volumeLevel || 100;
                let next = current;
                let isActive = this.settings?.isActive || false;
                switch (command) {
                    case 'increase_volume':
                        next = Math.min(600, current + 10);
                        isActive = true;
                        break;
                    case 'decrease_volume':
                        next = Math.max(100, current - 10);
                        isActive = true;
                        break;
                    case 'toggle_active':
                        isActive = !isActive;
                        break;
                    case 'reset_volume':
                        next = 100;
                        isActive = false;
                        break;
                }
                await this.updateSettings({ volumeLevel: next, isActive });
                try {
                    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
                    if (tab?.id) {
                        chrome.tabs.sendMessage(tab.id, isActive ? {
                            action: 'applyVolumeBoost',
                            volumeLevel: next,
                            options: { bassBoost: false, limiter: false, scope: 'tab' }
                        } : { action: 'resetVolume' });
                    }
                } catch (e) {}
            });
        }

        // Sekme güncellemelerini izle
        chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
            if (changeInfo.status === 'complete' && tab.url) {
                this.handleTabUpdate(tabId, tab);
            }
        });
    }

    async loadSettings() {
        try {
            const result = await chrome.storage.local.get(['volumeLevel', 'isActive']);
            this.settings = {
                volumeLevel: result.volumeLevel || 100,
                isActive: result.isActive || false
            };
        } catch (error) {
            console.error('Ayarlar yüklenirken hata:', error);
            this.settings = { volumeLevel: 100, isActive: false };
        }
    }

    async handleMessage(message, sender, sendResponse) {
        switch (message.action) {
            case 'getSettings':
                await this.loadSettings();
                sendResponse(this.settings);
                break;
            
            case 'updateSettings':
                await this.updateSettings(message.settings);
                sendResponse({ success: true });
                break;
            
            case 'applyToAllTabs':
                await this.applyToAllTabs(message.volumeLevel, message.options);
                sendResponse({ success: true });
                break;
            case 'saveSiteSettings': {
                const { host, settings, applyToDomain } = message;
                try {
                    const data = await chrome.storage.local.get(['siteSettings']);
                    const siteSettings = data.siteSettings || {};
                    siteSettings[host] = settings;
                    await chrome.storage.local.set({ siteSettings });
                    if (applyToDomain) {
                        await this.applyToDomainTabs(host, settings);
                    }
                    sendResponse({ success: true });
                } catch (e) {
                    sendResponse({ success: false });
                }
                break;
            }
            
            default:
                sendResponse({ error: 'Bilinmeyen işlem' });
        }
    }

    async updateSettings(newSettings) {
        try {
            await chrome.storage.local.set(newSettings);
            this.settings = { ...this.settings, ...newSettings };
        } catch (error) {
            console.error('Ayarlar güncellenirken hata:', error);
        }
    }

    async applyToAllTabs(volumeLevel, options) {
        try {
            const tabs = await chrome.tabs.query({});
            
            for (const tab of tabs) {
                if (tab.url && tab.url.startsWith('http')) {
                    try {
                        await chrome.tabs.sendMessage(tab.id, {
                            action: 'applyVolumeBoost',
                            volumeLevel: volumeLevel,
                            options: options || { bassBoost: false, limiter: false, scope: 'all' }
                        });
                    } catch (error) {
                        // Content script yüklenmemiş olabilir
                        console.log(`Tab ${tab.id} için mesaj gönderilemedi`);
                    }
                }
            }
        } catch (error) {
            console.error('Tüm sekmelere uygulanırken hata:', error);
        }
    }

    async applyToDomainTabs(host, settings) {
        try {
            const tabs = await chrome.tabs.query({});
            for (const tab of tabs) {
                try {
                    const url = new URL(tab.url || '');
                    if (url.hostname === host) {
                        await chrome.tabs.sendMessage(tab.id, {
                            action: 'applyVolumeBoost',
                            volumeLevel: settings.volumeLevel || 100,
                            options: { bassBoost: !!settings.bassBoost, limiter: !!settings.limiter, scope: 'site' }
                        });
                    }
                } catch (_) {}
            }
        } catch (error) {
            console.error('Domain sekmelerine uygulanırken hata:', error);
        }
    }

    async handleTabUpdate(tabId, tab) {
        // Yeni sekme açıldığında ayarları uygula (site öncelikli)
        try {
            const url = new URL(tab.url);
            const host = url.hostname;
            const data = await chrome.storage.local.get(['siteSettings', 'volumeLevel', 'isActive', 'bassBoost', 'limiter']);
            const siteSettings = data.siteSettings || {};
            const s = siteSettings[host];
            if (s && s.isActive) {
                await chrome.tabs.sendMessage(tabId, {
                    action: 'applyVolumeBoost',
                    volumeLevel: s.volumeLevel || 100,
                    options: { bassBoost: !!s.bassBoost, limiter: !!s.limiter, scope: 'site' }
                });
                return;
            }
            if (data.isActive) {
                await chrome.tabs.sendMessage(tabId, {
                    action: 'applyVolumeBoost',
                    volumeLevel: data.volumeLevel || 100,
                    options: { bassBoost: !!data.bassBoost, limiter: !!data.limiter, scope: 'tab' }
                });
            }
        } catch (error) {
            console.log(`Tab ${tabId} için ayarlar uygulanamadı`);
        }
    }

    showWelcomeMessage() {
        chrome.notifications.create({
            type: 'basic',
            iconUrl: 'icons/icon48.png',
            title: 'VolumeUp Yüklendi! 🎉',
            message: 'Videolardaki sesi kaliteyi bozmadan %600\'e kadar artırabilirsiniz. Eklenti simgesine tıklayarak kullanmaya başlayın.'
        });
    }

    // Eklenti durumunu kontrol et
    async checkExtensionStatus() {
        try {
            const result = await chrome.storage.local.get(['lastActive']);
            const now = Date.now();
            const lastActive = result.lastActive || 0;
            
            // 30 gün boyunca kullanılmamışsa hatırlatma gönder
            if (now - lastActive > 30 * 24 * 60 * 60 * 1000) {
                this.showReminderNotification();
            }
        } catch (error) {
            console.error('Eklenti durumu kontrol edilirken hata:', error);
        }
    }

    showReminderNotification() {
        chrome.notifications.create({
            type: 'basic',
            iconUrl: 'icons/icon48.png',
            title: 'VolumeUp Kullanıcısı',
            message: 'Videolardaki sesi artırmak için VolumeUp eklentisini kullanmayı unutmayın!'
        });
    }
}

// Background service worker'ı başlat
const backgroundService = new VolumeUpBackgroundService(); 
const backgroundService = new VolumeUpBackgroundService(); 