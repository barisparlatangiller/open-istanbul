# Referans analizi

Tarih: 23 Aralık 2026. Her satırda bilginin resmî sayfadan okunup okunmadığı yazılıdır.

| Proje | Yaklaşım ve mimari | Güçlü yan | Sınır | Lisans | Galata’da kullanılan |
|---|---|---|---|---|---|
| [OpenQuake](https://github.com/gem/oq-engine) (GEM) | Python hesap motoru. Fay geometrisi ve yer hareketi modellerinden sarsıntı alanı üretir | Yüzlerce model, tekrarlanabilir hesap | Tarayıcıda çalışmaz; kurulumu GDAL ister | AGPL-3.0, [resmî sayfa](https://globalquakemodel.org/openquake) | **Gerçekten çalıştırıldı** (hazardlib 3.26.2). Sonuçlar dosya olarak yayımlanıyor, OpenQuake kodu siteye konmuyor |
| [OpenSees](https://opensees.berkeley.edu/) | Yapı ve zemin davranışı için sonlu elemanlar | Ayrıntılı taşıyıcı sistem modeli | Yapı bilgisi olmadan kullanılamaz | Eğitim, araştırma ve iç kullanım ücretsiz; ticari ürüne koymak için UC Berkeley izni gerekir, [lisans](https://openseesdocumentation.readthedocs.io/en/latest/developer/license.html) | **Gerçekten çalıştırıldı** (OpenSeesPy 3.8). Tarayıcıdaki salınım çözücüsünün referansı |
| [R2D, İstanbul örneği E12](https://nheri-simcenter.github.io/R2D-Documentation/common/user_manual/examples/desktop/E12IstanbulRegionalSeismicRiskAnalysis/README.html) (NHERI SimCenter) | Orta Marmara’da Mw 7,0. Hercules ile fizik tabanlı kayıtlar, seçilmiş betonarme binalar için OpenSees, Pelicun ile hasar | İstanbul’a özgü, uçtan uca bilimsel zincir | Masaüstü yazılım; örnek 5 örneklem kullanıyor; bina envanteri birkaç yapı | Araç sayfasından doğrulanmadı | Aynı büyüklükte senaryo seçildi. Kayıt seti DesignSafe’te ([doi](https://doi.org/10.17603/ds2-e7nq-8d52)); ikinci aşamada karşılaştırma için en değerli kaynak |
| [PLATEAU deprem araçları](https://github.com/Project-PLATEAU/Earthquake-simulation-tools) (Japonya, MLIT) | SvelteKit, MapLibre, Deck.gl arayüz; AWS üzerinde kuyruk ve hesap; hesap JAMSTEC ortamında | Yönetici ve izleyici uygulamalarının ayrılması; hasar ve yol kapanması panoları | Hesap için JAMSTEC ortamı ve ayrı sözleşme gerekebilir; bulut maliyeti | Depoda yazılım lisansı belirtilmemiş; belgeler PLATEAU site politikasına bağlı | Yalnızca fikir: hesap ve gösterim ayrı, geçmiş sonuçlar listelenebilir. Kod alınmadı |
| [ShakeMap](https://ghsc.code-pages.usgs.gov/esi/shakemap/manual4_0/ug_background.html) (USGS) | Kayıt ve modelleri birleştirip sarsıntı ve şiddet haritası üretir | Büyüklük ile yerel şiddeti açıkça ayırır | Yaşanmış depremler için; canlı kayıt ister | İncelenmedi | Şiddet dönüşümü (Worden vd. 2012) ve büyüklük/şiddet ayrımı |
| bikearoundnyc.com | Tarayıcıda bisikletle şehir gezisi | Hemen anlaşılan deneyim | Sayfa bu çalışmada açılamadı, aramada da kaynak çıkmadı | Bilinmiyor | Yalnızca kullanıcının tarif ettiği deneyim hedefi. Kod veya görsel alınmadı |
| [İBB ilçe kitapçıkları](https://depremzemin.ibb.istanbul/en/possible-earthquake-loss-estimates-district-booklets) (İBB, Boğaziçi/KRDAE) | Mw 7,5 senaryo, 39 ilçe, mahalle toplamları | Resmî ve yerel | Yayımcı, tahminlerin istatistiksel ortalama olduğunu ve tek bina için kullanılmaması gerektiğini belirtiyor | Açık veri seti İBB Açık Veri Lisansı ile; portala bağlanılamadı | Bağlantı veriliyor. Mahalle katmanı, resmî dosya indirilebildiğinde eklenecek |

## Ne farklı

- Hesap, belirsizlik ve kaynak aynı ekranda. Beş modelin ayrıştığı görülüyor.
- Bilimsel sonuç ile öğretim amaçlı sentetik hareket ayrı etiketleniyor.
- Merdiven ve eğim hesaba katılan yürüme ağı. Galata için genişlik kadar eğim de belirleyici.
- Sunucu yok: hesap önceden yapılıyor, site ücretsiz ve statik kalıyor.

## Veri erişimi ve lisans raporu

| Veri | Durum |
|---|---|
| Bina, sokak, köprü, kıyı | Açık, kullanılıyor (ODbL) |
| Zemin yüksekliği | Açık, kullanılıyor (30 m) |
| Fay geometrisi | Yayımlanmış makale, tablo değerleri kullanılıyor |
| Parsel altındaki zemin sınıfı, Vs30 | İBB mikrobölgeleme haritaları kitapçıklarda görsel olarak var. Sayısal açık dosya bulunamadı |
| Yapım yılı, taşıyıcı sistem | Bina düzeyinde açık veri yok. Mahalle toplamı İBB portalında var, portala bu ortamdan ve kullanıcının tarayıcısından ulaşılamadı |
| Mahalle hasar tahminleri | Aynı portal, aynı engel. İkincil sitelerdeki kopyalar kullanılmadı |
| Fizik tabanlı İstanbul kayıtları | DesignSafe’te. İndirilmedi: boyut ve kullanım koşulu incelenmeli |
