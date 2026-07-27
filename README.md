# KPSS Ortaöğretim Sınav Koçu

2026 KPSS Ortaöğretim sınavına hazırlık için kişisel çalışma programı. Kurulum gerektirmeyen,
telefonda uygulama gibi çalışan bir web uygulaması (PWA). Sunucu, hesap, internet bağlantısı
gerekmez — tüm veri telefonun kendi tarayıcısında saklanır.

## Ne yapıyor

- **Geri sayım:** Sınava ve konuların bitmesi gereken tarihe kalan süre.
- **Bugünün planı:** O güne düşen videolar (tıklayınca YouTube'da o video açılır), soru bankası
  görevleri ve tekrarlar. Tik kutularıyla işaretlenir.
- **Kendini yeniden hesaplayan program:** Plan her açılışta bugünden konu bitişine kadar
  yeniden dağıtılır. Bir gün kaçırılırsa kalan günlere otomatik yayılır; statik bir tablo gibi
  bir haftada geçersiz hâle gelmez.
- **Yük dengesi:** Her ders kendi süresine göre pay alır. Vatandaşlık (en kısa müfredat, en
  garanti net) erken bitirilir; Türkçe ve Matematik süreklilik için sona kadar yayılır.
- **Aralıklı tekrar:** Bitirilen her konu 1., 7. ve 21. günlerde tekrar listesine düşer.
- **Deneme takibi:** Ders bazlı doğru/yanlış girilir, net ve tahmini P94 puanı hesaplanır,
  gelişim grafiği çizilir.
- **Hata defteri:** Yanlış yapılan soruların konusu kaydedilir.
- **Son 20 gün:** Deneme + full tekrar fazı gün gün hazır.
- **Yedekleme:** Tüm ilerleme tek dosya olarak indirilip geri yüklenebilir.

## Sınav bilgileri

| | |
|---|---|
| Sınav tarihi | 25 Ekim 2026, Pazar, saat 10.15 |
| Başvuru | 27 Ağustos – 8 Eylül 2026 (geç başvuru 15-16 Eylül) |
| Sonuç | 19 Kasım 2026 |
| Soru dağılımı | Türkçe 30, Matematik 30, Tarih 27, Coğrafya 18, Vatandaşlık 9, Güncel 6 |
| Süre | 120 soru / 130 dakika |
| Puan türü | P94 (Genel Yetenek %50 + Genel Kültür %50) |

Puan tahmini ÖSYM'nin yayımlanmış net–puan tablolarına oturtulmuş doğrusal yaklaşımdır:
`P94 ≈ 54.775 + 0.3162 × GY_net + 0.4772 × GK_net`. Dört kontrol noktasında tablo değerleriyle
birebir örtüşüyor (bkz. `tools/test_plan.py`). Buradan çıkan önemli sonuç: **Genel Kültür neti,
Genel Yetenek netinden yaklaşık 1.5 kat değerli.**

## Nasıl açılır

### 1. Bilgisayarda hızlı bakış

`index.html` dosyasına çift tıkla. Her şey çalışır (yalnızca offline önbellek devre dışı kalır).

### 2. Telefondan — aynı wifi üzerinden

`serve.ps1` dosyasına sağ tıkla → **PowerShell ile çalıştır**. Pencerede yazan
`http://192.168.x.x:8123` adresini telefonun tarayıcısına yaz.

- Telefon ve bilgisayar aynı wifi ağında olmalı.
- Windows Güvenlik Duvarı ilk seferde izin isteyecek: **Özel ağlar**'a izin ver.
- Bilgisayar kapalıyken çalışmaz.

### 3. Telefondan — her yerden (önerilen)

GitHub Pages ile ücretsiz, kalıcı ve HTTPS'li bir adres alınır:

```bash
# 1) github.com'da yeni bir repo aç (adı: kpss-kocu). Private de olabilir,
#    ancak GitHub Pages'in ücretsiz sürümü için Public seçmek gerekir.

# 2) Bu klasörde (git deposu hazır, dosyalar eklenmiş durumda):
git commit -m "KPSS Ortaöğretim çalışma programı"
git branch -M main
git remote add origin https://github.com/KULLANICI_ADIN/kpss-kocu.git
git push -u origin main
```

Sonra GitHub'da repo → **Settings → Pages → Source: Deploy from a branch → Branch: main / (root)**
→ Save. Birkaç dakika içinde adres hazır olur:
`https://KULLANICI_ADIN.github.io/kpss-kocu/`

> Modemde port yönlendirme yapmak da teknik olarak mümkün ama önerilmez: çoğu operatör
> CGNAT kullandığı için sabit dış IP yok, ayrıca ev ağını internete açmak güvenlik riski.

### iPhone'a uygulama gibi kurmak

Safari'de adresi aç → **Paylaş** → **Ana Ekrana Ekle**. Ana ekranda ikonlu, tam ekran,
adres çubuğu olmayan bir uygulama olarak açılır ve internet olmadan da çalışır.

## Programın mantığı

Playlist'lerden çekilen gerçek video süreleri üzerinden hesaplanır:

| Ders | Kalan video | Kalan süre |
|---|---|---|
| Matematik (31. videodan) | 78 | 34.6 saat |
| Tarih (19. videodan) | 78 | 44.5 saat |
| Coğrafya (7. videodan) | 43 | 20.7 saat |
| Türkçe (baştan) | 41 | 25.8 saat |
| Vatandaşlık (baştan) | 58 | 19.3 saat |
| **Toplam** | **298** | **144.9 saat** |

Varsayılan ayarlar: günde 5.5 saat, haftada 6 gün konu + Pazar yarım gün deneme, 1x video hızı,
video süresinin 0.8 katı soru çözme. Buna göre 5 Ekim'e kadar 60 çalışma günü ve
300 saat kapasite var; toplam iş yükü 261 saat, yani **%87 doluluk** — makul bir pay bırakıyor.

Ayarlar sekmesinden günlük süre, video hızı, soru oranı ve izin günü değiştirilebilir;
program anında yeniden hesaplanır. Süre yetmiyorsa uygulama uyarır ve ne yapılması
gerektiğini söyler.

## Veriyi güncelleme

Playlist'lere yeni video eklenirse:

```bash
python -m pip install -r requirements.txt
python tools/fetch_playlists.py    # playlist verisini yeniden çeker
python tools/build_plan.py         # assets/js/data.js dosyasını üretir
```

`tools/build_plan.py` içindeki `SUBJECTS` listesinden hedef netler, ders renkleri ve her dersin
programdaki zaman penceresi (`window`) ayarlanabilir.

## Testler

```bash
python tools/jscheck.py     # JS sözdizimi kontrolü
python tools/test_plan.py   # program motoru + puan formülü doğrulaması
python tools/test_ui.py     # tüm ekranların hatasız render edilmesi
```

`tools/shots.ps1` ise (sunucu açıkken) her sekmenin ekran görüntüsünü alır.

## Klasör yapısı

```
index.html              uygulama
manifest.webmanifest    PWA tanımı (ana ekrana ekleme)
sw.js                   offline önbellek
serve.ps1               yerel ağ sunucusu
assets/css/app.css      arayüz
assets/js/data.js       üretilen veri (elle düzenlenmez)
assets/js/store.js      kalıcı durum + tarih yardımcıları
assets/js/scheduler.js  program motoru + puan hesabı
assets/js/app.js        arayüz mantığı
data/playlists.json     playlist'lerden çekilen ham veri
tools/                  veri üretme, ikon üretme ve test scriptleri
```

## Kaynaklar

- [ÖSYM 2026 sınav takvimi](https://osym.gov.tr/)
- [KPSS konuları ve soru dağılımı](https://www.testyurdu.com/sinav/kpss/konular/)
- [Ortaöğretim net–puan tablosu](https://www.osymli.com/kpss/kpss-ortaogretim-kac-net-kac-puan.html)
