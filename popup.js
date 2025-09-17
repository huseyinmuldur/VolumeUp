document.addEventListener('DOMContentLoaded', () => {
    // Dark mode toggle
    const darkSwitch = document.getElementById('darkModeSwitch');
    const container = document.querySelector('.container');
    const openSettings = document.getElementById('openSettings');
    const settingsModal = document.getElementById('settingsModal');
    const closeSettings = document.getElementById('closeSettings');
    const closeSettingsBtn = document.getElementById('closeSettingsBtn');
    // Tercihi uygula
    function applyDarkMode(dark) {
        if (dark) {
            document.body.classList.add('dark-mode');
            if (container) container.classList.add('dark-mode');
        } else {
            document.body.classList.remove('dark-mode');
            if (container) container.classList.remove('dark-mode');
        }
    }
    // Tercihi yükle
    const darkPref = localStorage.getItem('volumeup-darkmode');
    if (darkSwitch) {
        if (darkPref === '1') {
            darkSwitch.checked = true;
            applyDarkMode(true);
        } else {
            darkSwitch.checked = false;
            applyDarkMode(false);
        }
        darkSwitch.addEventListener('change', () => {
            if (darkSwitch.checked) {
                localStorage.setItem('volumeup-darkmode', '1');
                applyDarkMode(true);
            } else {
                localStorage.setItem('volumeup-darkmode', '0');
                applyDarkMode(false);
            }
        });
    }

    // Elementleri seç
    const volumeSlider = document.getElementById('volumeSlider');
    const volumeValue = document.getElementById('volumeValue');
    const resetBtn = document.getElementById('resetBtn');
    const statusMessage = document.getElementById('statusMessage');
    const activeSwitch = document.getElementById('activeSwitch');
    const presetChips = document.querySelectorAll('.chip');
    const bassBoost = document.getElementById('bassBoost');
    const limiter = document.getElementById('limiter');
    const siteScope = document.getElementById('siteScope');
    const saveSitePreset = document.getElementById('saveSitePreset');

    function safeSetText(el, text) {
        if (el) el.textContent = text;
    }

    if (volumeSlider && volumeValue) {
        volumeSlider.addEventListener('input', (e) => {
            safeSetText(volumeValue, `${e.target.value}%`);
            debounceApply();
        });
    }

    // Preset butonları
    if (presetChips?.length) {
        presetChips.forEach(chip => {
            // Hover efektinde mouse x konumu
            chip.addEventListener('mousemove', (e) => {
                const rect = chip.getBoundingClientRect();
                const mx = ((e.clientX - rect.left) / rect.width) * 100;
                chip.style.setProperty('--mx', `${mx}%`);
            });
            chip.addEventListener('click', () => {
                const level = parseInt(chip.dataset.level);
                if (!isNaN(level) && volumeSlider) {
                    volumeSlider.value = level;
                    safeSetText(volumeValue, `${level}%`);
                    applyVolumeBoost(`Preset %${level} etkinleştirildi`);
                    presetChips.forEach(c => c.classList.remove('active'));
                    chip.classList.add('active');
                }
            });
        });
    }
    if (resetBtn) {
        resetBtn.addEventListener('click', () => {
            resetVolume();
        });
    }
    function setActiveSwitchUI(isActive) {
        if (activeSwitch) activeSwitch.checked = !!isActive;
    }
    if (activeSwitch) {
        chrome.storage?.local?.get(['isActive'], (result) => {
            setActiveSwitchUI(result?.isActive);
        });
        activeSwitch.addEventListener('change', () => {
            const isActive = activeSwitch.checked;
            chrome.storage?.local?.set({ isActive });
            // Aktiflik değiştiğinde content.js'e bildir
            chrome.tabs?.query({ active: true, currentWindow: true }, (tabs) => {
                if (tabs && tabs[0]) {
                    if (!/^https?:/.test(tabs[0].url || '')) return;
                    const customMessage = isActive ? 'Eklenti etkinleştirildi' : 'Eklenti devre dışı bırakıldı';
                    chrome.tabs.sendMessage(tabs[0].id, isActive ? {
                        action: 'applyVolumeBoost',
                        volumeLevel: volumeSlider ? parseInt(volumeSlider.value) : 100,
                        options: { source: 'popup', message: customMessage }
                    } : {
                        action: 'resetVolume',
                        options: { source: 'popup', message: customMessage }
                    });
                }
            });
            showStatus(isActive ? 'Eklenti etkinleştirildi' : 'Eklenti devre dışı bırakıldı', isActive ? 'success' : 'info');
        });
    }
    let debounceTimer;
    let pendingCustomMessage = '';
    function debounceApply(customMessage = '') {
        if (debounceTimer) clearTimeout(debounceTimer);
        pendingCustomMessage = customMessage;
        debounceTimer = setTimeout(() => applyVolumeBoost(pendingCustomMessage), 250);
    }
    function loadSettings() {
        if (!volumeSlider || !volumeValue) return;
        chrome.storage?.local?.get(['volumeLevel', 'isActive', 'bassBoost', 'limiter', 'siteScope'], (result) => {
            const level = result?.volumeLevel || 100;
            volumeSlider.value = level;
            safeSetText(volumeValue, `${level}%`);
            setActiveSwitchUI(result?.isActive);
            if (bassBoost) bassBoost.checked = !!result?.bassBoost;
            if (limiter) limiter.checked = !!result?.limiter;
            if (siteScope) siteScope.value = result?.siteScope || 'tab';
        });
    }
    function saveSettings(level, isActive) {
        const payload = { volumeLevel: level, isActive: isActive };
        if (bassBoost) payload.bassBoost = bassBoost.checked;
        if (limiter) payload.limiter = limiter.checked;
        if (siteScope) payload.siteScope = siteScope.value;
        chrome.storage?.local?.set(payload);
    }
    function showStatus(message, type) {
        if (!statusMessage) return;
        if (message) {
            statusMessage.textContent = message;
            statusMessage.className = `status-message ${type}`;
        } else {
            statusMessage.className = 'status-message';
        }
        if (type === 'success' || type === 'info') {
            setTimeout(() => {
                statusMessage.className = 'status-message';
            }, 2000);
        }
    }
    function applyVolumeBoost(customMessage = '') {
        const level = parseInt(volumeSlider.value);
        saveSettings(level, true);
        chrome.tabs?.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs && tabs[0]) {
                try {
                    const options = {
                        bassBoost: bassBoost?.checked || false,
                        limiter: limiter?.checked || false,
                        scope: siteScope?.value || 'tab'
                    };
                    if (options.scope === 'all') {
                        const opts = { ...options, source: 'popup', message: customMessage };
                        chrome.runtime.sendMessage({ action: 'applyToAllTabs', volumeLevel: level, options: opts }, () => {
                            const msg = customMessage || `Tüm sekmelere %${level} uygulandı`;
                            showStatus(msg, 'success');
                        });
                    } else {
                        // İçerik sekmesi yoksa uyarı göstermeden sessizce geç
                        if (!tabs[0].url || !/^https?:/.test(tabs[0].url)) {
                            showStatus('', '');
                            return;
                        }
                        chrome.tabs.sendMessage(tabs[0].id, {
                            action: 'applyVolumeBoost',
                            volumeLevel: level,
                            options: { ...options, source: 'popup', message: customMessage }
                        }, (resp) => {
                            if (!chrome.runtime.lastError) {
                                const msg = customMessage || `Ses seviyesi %${level} olarak ayarlandı`;
                                showStatus(msg, 'success');
                            }
                        });
                    }
                } catch {
                    // Sessiz geç
                }
            }
        });
    }
    function resetVolume() {
        if (!volumeSlider || !volumeValue) return;
        volumeSlider.value = 100;
        safeSetText(volumeValue, '100%');
        saveSettings(100, true); // Keep extension active, just reset volume to 100%
        chrome.tabs?.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs && tabs[0]) {
                try {
                    if (!tabs[0].url || !/^https?:/.test(tabs[0].url)) {
                        showStatus('' , '');
                        return;
                    }
                    chrome.tabs.sendMessage(tabs[0].id, {
                        action: 'applyVolumeBoost',
                        volumeLevel: 100,
                        options: { source: 'popup', message: 'Ses seviyesi %100\'e sıfırlandı' }
                    }, (resp) => {
                        if (!chrome.runtime.lastError) {
                            showStatus('Ses seviyesi %100\'e sıfırlandı', 'info');
                        }
                    });
                } catch {
                    // Sessiz geç
                }
            }
        });
    }

    // Ayarlar modal aç/kapa
    function setModal(open) {
        if (!settingsModal) return;
        settingsModal.setAttribute('aria-hidden', open ? 'false' : 'true');
    }
    if (openSettings) openSettings.addEventListener('click', () => setModal(true));
    if (closeSettings) closeSettings.addEventListener('click', () => setModal(false));
    if (closeSettingsBtn) closeSettingsBtn.addEventListener('click', () => setModal(false));

    // Bass ve limiter değişimleri
    if (bassBoost) {
        bassBoost.addEventListener('change', () => {
            const msg = bassBoost.checked ? 'Bas güçlendirme açıldı' : 'Bas güçlendirme kapatıldı';
            debounceApply(msg);
        });
    }
    if (limiter) {
        limiter.addEventListener('change', () => {
            const msg = limiter.checked ? 'Limiter açıldı' : 'Limiter kapatıldı';
            debounceApply(msg);
        });
    }

    if (siteScope) {
        siteScope.addEventListener('change', () => {
            const text = siteScope.value === 'all' ? 'Kapsam: Tüm sekmeler' : siteScope.value === 'site' ? 'Kapsam: Bu site' : 'Kapsam: Bu sekme';
            showStatus(text, 'info');
        });
    }

    // Site kapsamı kaydet
    if (saveSitePreset) {
        saveSitePreset.addEventListener('click', () => {
            const level = parseInt(volumeSlider?.value || '100');
            saveSettings(level, true);
            chrome.tabs?.query({ active: true, currentWindow: true }, (tabs) => {
                try {
                    const url = new URL(tabs?.[0]?.url || '');
                    const host = url.hostname;
                    const settings = {
                        volumeLevel: level,
                        isActive: true,
                        bassBoost: bassBoost?.checked || false,
                        limiter: limiter?.checked || false
                    };
                    chrome.runtime.sendMessage({ action: 'saveSiteSettings', host, settings, applyToDomain: true }, () => {
                        showStatus('Siteye özel ayarlar kaydedildi', 'success');
                    });
                } catch (_) {
                    showStatus('Site bilgisi alınamadı', 'error');
                }
            });
        });
    }
    loadSettings();
}); 