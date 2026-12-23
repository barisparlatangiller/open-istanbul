# GALATA 3D: Open Istanbul

**[Aç / Open](https://barisparlatangiller.github.io/open-istanbul/)**

![Karaköy](docs/img/karakoy.jpg)

Galata ve Karaköy'de yürü, bisiklete bin, uç. Tarayıcıda çalışır, kurulum gerekmez. Binalar, sokaklar, merdivenler, kıyı ve köprüler açık harita verisinden gelir.

Walk, cycle and fly through Galata and Karaköy in the browser. Buildings, streets, stairs, shoreline and bridges come from open map data.

| | |
|---|---|
| ![](docs/img/bicycle.jpg) | ![](docs/img/night.jpg) |

![Kar / snow](docs/img/snow.jpg)

## 30 Günde Galata / 30 Days of Galata (v0.4)

[Tüm sahneler / all scenes](https://barisparlatangiller.github.io/open-istanbul/?days)

![](public/days/01.jpg)

Bisiklet, zaman, su ve şehir üzerine 30 sahne; her birinin kendi bağlantısı var (`day/01/` … `day/30/`). Güneş süresi, yağmur suyunun yolu, yokuşlar ve yürüme süreleri tarayıcıda hesaplanır. Su sahneleri taşkın haritası değildir.
Thirty scenes about cycling, time, water and the city, each with its own link. Sun hours, rainwater paths, slopes and walking times are computed in the browser. The water scenes are not flood maps.

## Araştırma modu / Research mode (v0.3)

![Senaryo / scenario](docs/img/research.jpg)
![Yürüme süresi / walking time](docs/img/access.jpg)

- **Senaryo:** Marmara'da üç varsayımsal deprem için Galata'daki yer sarsıntısı, OpenQuake ile hesaplandı. Her sonuç olası aralığı, beş modelin ayrı değerlerini ve tüm parametreleri gösterir.
- **Karşılaştır:** iki senaryo yan yana.
- **Erişim:** eğim ve merdivenler hesaba katılarak 5, 10, 15 dakikada yürünebilen sokaklar; varsayımsal sokak kapanmaları.
- **Kaynak ve sınırlar:** ne biliniyor, ne tahmin, ne bilinmiyor.

Three hypothetical Marmara earthquakes computed with OpenQuake, side-by-side comparison, slope-aware walking access, and a plain list of what is known, estimated and unknown.

> **Deprem tahmini, hasar hesabı veya bina güvenliği değerlendirmesi değildir.** Resmî bilgi: AFAD, Kandilli, İBB.
> Not an earthquake prediction, damage estimate or building safety assessment.

## Neyin gerçek, neyin tahmin olduğu / What is real and what is estimated

| Gerçek veri / Real data | Tahmini veya temsili / Estimated or illustrative |
|---|---|
| 2.901 bina taban alanı / building footprints | Bina yüksekliklerinin %97'si / 97% of building heights |
| Sokaklar, adları, 100'den fazla merdiven / streets, names, 100+ stairs | Cepheler, çatılar, balkonlar / façades, roofs, balconies |
| Güneşin konumu (ay ve saate göre) / sun position (by month and time) | Hava durumu, insanlar, araçlar / weather, people, cars |
| Kıyı çizgisi, köprülerin yeri, T1 rayı / shoreline, bridge footprints, T1 track | Zemin (30 m uydu verisinden) / ground (from 30 m satellite data) |
| Dükkân ve mekân adları / shop and place names | Tabelaların tam yeri, ağaç ve lambaların çoğu / exact sign positions, most trees and lamps |

Uygulamada **I** tuşu bir binanın kaynağını gösterir. Ayarlar'daki veri görünümü, binaları yükseklik kaynağına göre boyar.
Press **I** in the app to see a building's source. The data view in Settings colours buildings by height source.

## Çalıştırma / Run

Node 22+

```bash
npm install
npm run dev         # http://localhost:5173
npm run build       # dist/
npm test            # unit tests
npm run test:e2e    # browser tests (after a build; needs: npx playwright install chromium)
npm run test:robot  # robot cyclist on the real street network
```

GitHub'da **Code > Codespaces** ile de açılır / also runs in GitHub Codespaces.

Senaryoları yeniden hesaplamak için / to recompute the scenarios: `engines/openquake/requirements.txt`, sonra/then `python engines/openquake/run_scenarios.py`.

Veriyi yeniden üretmek için / to rebuild the data: Python 3.11+, `pip install -r scripts/requirements.txt`, `npm run data`.

## Belgeler / Documents

[Bilimsel yöntem](SCIENTIFIC_METHODS.md), [Modelin sınırları](MODEL_LIMITATIONS.md), [Doğrulama](VALIDATION.md), [Referans analizi](REFERENCE_ANALYSIS.md), [Mimari](ARCHITECTURE.md), [Veri kaynakları](DATA_SOURCES.md), [Yol haritası](ROADMAP.md), [Görevler ve bilinen sorunlar](TASKS.md), [Katkı](CONTRIBUTING.md), [Performans](docs/reports/performance.md)

## Lisans / Licence

Kod / code: [MIT](LICENSE); `engines/openquake/*.py` AGPL-3.0-or-later. Harita verisi / map data: ODbL, [DATA_SOURCES.md](DATA_SOURCES.md).
© OpenStreetMap contributors, Overture Maps Foundation. Terrain: Copernicus WorldDEM-30 © DLR e.V. and Airbus Defence and Space GmbH.
