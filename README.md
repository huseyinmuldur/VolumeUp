# VolumeUp - Video Ses Artırıcı Chrome Eklentisi

Bu Chrome eklentisi, web sayfalarındaki videolardaki sesi kaliteyi bozmadan %600'e kadar artırmanızı sağlar.

## 🚀 Özellikler

- **Yüksek Ses Artırma**: Videolardaki sesi %600'e kadar artırın
- **Ses Kalitesi Korunur**: Web Audio API kullanarak ses kalitesini koruyun
- **Responsive Tasarım**: Modern ve kullanıcı dostu arayüz
- **MVVM Mimarisi**: Temiz ve sürdürülebilir kod yapısı
- **Otomatik Algılama**: Yeni eklenen videoları otomatik algılar
- **Ayarları Hatırlama**: Kullanıcı tercihlerini kaydeder

## 📦 Kurulum

### Geliştirici Modunda Yükleme

1. Bu projeyi bilgisayarınıza indirin
2. Chrome tarayıcınızı açın
3. Adres çubuğuna `chrome://extensions/` yazın
4. Sağ üst köşedeki "Geliştirici modu"nu açın
5. "Paketlenmemiş öğe yükle" butonuna tıklayın
6. Bu projenin klasörünü seçin
7. Eklenti yüklenecek ve hazır olacak

## 🎯 Kullanım

1. **Eklentiyi Etkinleştirin**: Chrome araç çubuğundaki VolumeUp simgesine tıklayın
2. **Ses Seviyesini Ayarlayın**: Slider'ı kullanarak %100-%600 arası ses seviyesi seçin
3. **Uygulayın**: "Uygula" butonuna tıklayın
4. **Videoları İzleyin**: Artık tüm videolar artırılmış sesle çalacak

## 🛠️ Teknik Detaylar

### Mimari
- **MVVM (Model-View-ViewModel)**: Temiz kod yapısı için
- **Content Scripts**: Web sayfalarındaki videoları kontrol eder
- **Background Service Worker**: Eklenti durumunu yönetir
- **Popup Interface**: Kullanıcı arayüzü

### Teknolojiler
- **Web Audio API**: Ses kalitesini korumak için
- **MutationObserver**: Yeni videoları algılamak için
- **Chrome Extension API**: Tarayıcı entegrasyonu için

### Dosya Yapısı
```
VolumeUp/
├── manifest.json          # Eklenti konfigürasyonu
├── popup.html            # Popup arayüzü
├── popup.css             # Popup stilleri
├── popup.js              # Popup JavaScript (MVVM)
├── content.js            # Content script (Video Controller)
├── background.js         # Background service worker
├── icons/                # Eklenti ikonları
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── README.md             # Bu dosya
```

## 🔧 Geliştirme

### Gereksinimler
- Chrome tarayıcısı
- Modern web standartları desteği

### Geliştirme Adımları
1. Kodu düzenleyin
2. Chrome'da `chrome://extensions/` sayfasına gidin
3. Eklentinin yanındaki "Yenile" butonuna tıklayın
4. Değişiklikler otomatik olarak uygulanacak

## ⚠️ Önemli Notlar

- **Kulak Sağlığı**: Çok yüksek ses seviyeleri kulak sağlığınız için zararlı olabilir
- **Ses Kalitesi**: %600'e kadar artırma mümkün olsa da, çok yüksek seviyelerde ses kalitesi etkilenebilir
- **Uyumluluk**: Tüm video formatları desteklenir

## 🐛 Bilinen Sorunlar

- Bazı web sitelerinde video elementleri dinamik olarak yüklendiği için geç algılanabilir
- Web Audio API desteklenmeyen eski tarayıcılarda standart ses kontrolü kullanılır

## 📝 Lisans

Bu proje MIT lisansı altında lisanslanmıştır.

## 🤝 Katkıda Bulunma

1. Bu repository'yi fork edin
2. Yeni bir branch oluşturun (`git checkout -b feature/yeni-ozellik`)
3. Değişikliklerinizi commit edin (`git commit -am 'Yeni özellik eklendi'`)
4. Branch'inizi push edin (`git push origin feature/yeni-ozellik`)
5. Pull Request oluşturun

## 📞 İletişim

Sorularınız veya önerileriniz için issue açabilirsiniz.

---

**VolumeUp** - Videolardaki sesi kaliteyi bozmadan artırın! 🔊 