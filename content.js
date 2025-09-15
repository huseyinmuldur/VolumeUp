// MVVM mimarisi için Video Controller sınıfı
class VideoController {
    constructor() {
        this.volumeLevel = 100;
        this.originalVolumes = new Map();
        this.isActive = false;
        this.audioContexts = new Map();
        this.nodeBundles = new Map();
        this.options = { bassBoost: false, limiter: false };
        this.init();
    }

    init() {
        this.setupMessageListener();
        this.observeVideoElements();
        this.loadSettings();
        this.setupPeriodicCheck();
    }

    setupMessageListener() {
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            switch (message.action) {
                case 'applyVolumeBoost':
                    this.applyVolumeBoost(message.volumeLevel, message.options || {});
                    break;
                case 'resetVolume':
                    this.resetVolume();
                    break;
            }
        });
    }

    observeVideoElements() {
        // Mevcut videoları işle
        this.processExistingVideos();

        // Yeni eklenen videoları izle
        const observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                mutation.addedNodes.forEach((node) => {
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        if (node.tagName === 'VIDEO') {
                            this.processVideo(node);
                        } else {
                            const videos = node.querySelectorAll('video');
                            videos.forEach(video => this.processVideo(video));
                        }
                    }
                });
            });
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    setupPeriodicCheck() {
        // Her 2 saniyede bir yeni videoları kontrol et
        setInterval(() => {
            const videos = document.querySelectorAll('video');
            videos.forEach(video => {
                if (!this.originalVolumes.has(video)) {
                    this.processVideo(video);
                }
            });
        }, 2000);
    }

    processExistingVideos() {
        const videos = document.querySelectorAll('video');
        videos.forEach(video => this.processVideo(video));
    }

    processVideo(video) {
        if (!video || this.originalVolumes.has(video)) {
            return;
        }

        // Orijinal ses seviyesini kaydet
        this.originalVolumes.set(video, video.volume);

        // Video yüklendiğinde ses seviyesini ayarla
        if (video.readyState >= 2) {
            this.applyVolumeToVideo(video);
        } else {
            video.addEventListener('loadedmetadata', () => {
                this.applyVolumeToVideo(video);
            });
        }

        // Video ses değişikliklerini izle
        video.addEventListener('volumechange', () => {
            if (!this.isActive) {
                this.originalVolumes.set(video, video.volume);
            }
        });

        // Video oynatma durumunu izle
        video.addEventListener('play', () => {
            if (this.isActive) {
                this.applyVolumeToVideo(video);
            }
        });

        // Video yüklendiğinde tekrar kontrol et
        video.addEventListener('loadeddata', () => {
            if (this.isActive) {
                this.applyVolumeToVideo(video);
            }
        });
    }

    applyVolumeToVideo(video) {
        if (this.isActive && this.volumeLevel > 100) {
            const boostMultiplier = this.volumeLevel / 100;
            
            // Web Audio API kullan
            this.setupWebAudio(video, boostMultiplier);
            
            // Standart ses kontrolü de uygula
            const newVolume = Math.min(1.0, video.volume * boostMultiplier);
            video.volume = newVolume;
        }
    }

    setupWebAudio(video, boostMultiplier) {
        try {
            // Önceden oluşturulmuş zincir varsa değerleri güncelle
            if (this.nodeBundles.has(video)) {
                const bundle = this.nodeBundles.get(video);
                bundle.gain.gain.value = boostMultiplier;
                bundle.biquad.type = 'lowshelf';
                bundle.biquad.frequency.value = 200;
                bundle.biquad.gain.value = this.options.bassBoost ? 8 : 0;
                bundle.limiter.threshold.value = this.options.limiter ? -3 : 0; // sade bir limiter için threshold
                return;
            }

            // Yeni audio context ve zincir oluştur
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const source = audioContext.createMediaElementSource(video);
            const gainNode = audioContext.createGain();
            const biquad = audioContext.createBiquadFilter();
            biquad.type = 'lowshelf';
            biquad.frequency.value = 200;
            biquad.gain.value = this.options.bassBoost ? 8 : 0;
            // Limiter yerine hafif bir dynamics compressor kullan
            const compressor = audioContext.createDynamicsCompressor();
            compressor.threshold.value = this.options.limiter ? -12 : 0;
            compressor.knee.value = 15;
            compressor.ratio.value = this.options.limiter ? 12 : 1;
            compressor.attack.value = 0.003;
            compressor.release.value = 0.25;

            source.connect(gainNode);
            gainNode.connect(biquad);
            biquad.connect(compressor);
            compressor.connect(audioContext.destination);

            gainNode.gain.value = boostMultiplier;

            this.audioContexts.set(video, audioContext);
            this.nodeBundles.set(video, { context: audioContext, source, gain: gainNode, biquad, limiter: compressor });
            
        } catch (error) {
            console.log('Web Audio API kullanılamıyor, standart ses kontrolü kullanılıyor');
        }
    }

    async loadSettings() {
        try {
            const result = await chrome.storage.local.get(['volumeLevel', 'isActive']);
            this.volumeLevel = result.volumeLevel || 100;
            this.isActive = result.isActive || false;
            // Bildirim kaldırıldı: sadece applyVolumeBoost/resetVolume tetikleyebilir
            if (this.isActive) {
                this.applyVolumeBoost(this.volumeLevel);
            }
        } catch (error) {
            console.error('Ayarlar yüklenirken hata:', error);
        }
    }

    applyVolumeBoost(volumeLevel, options) {
        this.volumeLevel = volumeLevel;
        this.isActive = true;
        this.options = { ...this.options, ...(options || {}) };

        const videos = document.querySelectorAll('video');
        videos.forEach(video => {
            if (!this.originalVolumes.has(video)) {
                this.originalVolumes.set(video, video.volume);
            }

            const boostMultiplier = volumeLevel / 100;
            
            // Web Audio API ile ses kalitesini koru
            this.setupWebAudio(video, boostMultiplier);
            
            // Standart ses kontrolü
            const newVolume = Math.min(1.0, video.volume * boostMultiplier);
            video.volume = newVolume;
        });

        this.saveSettings();
        if (options && options.source === 'popup') {
            const message = options.message || `Ses seviyesi %${volumeLevel} olarak ayarlandı`;
            this.showNotification(message);
        }
    }

    resetVolume(options) {
        this.isActive = false;
        this.volumeLevel = 100;

        const videos = document.querySelectorAll('video');
        videos.forEach(video => {
            const originalVolume = this.originalVolumes.get(video);
            if (originalVolume !== undefined) {
                video.volume = originalVolume;
            }

            // Web Audio API'yi sıfırla
            if (this.nodeBundles.has(video)) {
                const bundle = this.nodeBundles.get(video);
                try {
                    bundle.gain.gain.value = 1.0;
                    bundle.biquad.gain.value = 0;
                    bundle.limiter.threshold.value = 0;
                    bundle.context.close();
                } catch (e) {}
                this.nodeBundles.delete(video);
            }
        });

        this.saveSettings();
        if (options && options.source === 'popup') {
            const message = options.message || 'Ses seviyesi sıfırlandı';
            this.showNotification(message);
        }
    }

    async saveSettings() {
        try {
            await chrome.storage.local.set({
                volumeLevel: this.volumeLevel,
                isActive: this.isActive
            });
        } catch (error) {
            console.error('Ayarlar kaydedilirken hata:', error);
        }
    }

    showNotification(message) {
        // Sayfa üzerinde bildirim göster
        const notification = document.createElement('div');
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: linear-gradient(135deg, #667eea, #764ba2);
            color: white;
            padding: 10px 16px;
            border-radius: 8px;
            font-family: 'Segoe UI', sans-serif;
            font-size: 12px;
            font-weight: 500;
            z-index: 10000;
            box-shadow: 0 4px 15px rgba(0,0,0,0.2);
            animation: slideIn 0.3s ease-out;
        `;
        
        notification.textContent = message;
        document.body.appendChild(notification);

        // 2 saniye sonra kaldır
        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease-in';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }, 2000);

        // CSS animasyonları
        if (!document.getElementById('volumeup-styles')) {
            const style = document.createElement('style');
            style.id = 'volumeup-styles';
            style.textContent = `
                @keyframes slideIn {
                    from { transform: translateX(100%); opacity: 0; }
                    to { transform: translateX(0); opacity: 1; }
                }
                @keyframes slideOut {
                    from { transform: translateX(0); opacity: 1; }
                    to { transform: translateX(100%); opacity: 0; }
                }
            `;
            document.head.appendChild(style);
        }
    }
}

// Content script başlatıldığında VideoController'ı başlat
const videoController = new VideoController(); 