# GALATA 3D: Open Istanbul

**[Aç / Open](https://barisparlatangiller.github.io/open-istanbul/)**

![Karaköy](docs/img/karakoy.jpg)

Galata ve Karaköy'de yürü, bisiklete bin, uç. Tarayıcıda çalışır, kurulum gerekmez. Binalar, sokaklar, merdivenler, kıyı ve köprüler açık harita verisinden gelir.

Walk, cycle and fly through Galata and Karaköy in the browser. Buildings, streets, stairs, shoreline and bridges come from open map data.

| | |
|---|---|
| ![](docs/img/bicycle.jpg) | ![](docs/img/night.jpg) |

![Kar / snow](docs/img/snow.jpg)

**v0.2:** yağmur, kar, sis, mevsimler ve gerçek güneş konumu; canlı İstanbul havası (isteğe bağlı); insanlar ve araçlar; eğitim amaçlı deprem simülasyonu.
Rain, snow, fog, seasons and true sun position; optional live Istanbul weather; people and cars; an educational earthquake simulation.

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

Veriyi yeniden üretmek için / to rebuild the data: Python 3.11+, `pip install -r scripts/requirements.txt`, `npm run data`.

## Belgeler / Documents

[Mimari](ARCHITECTURE.md), [Veri kaynakları](DATA_SOURCES.md), [Yol haritası](ROADMAP.md), [Görevler ve bilinen sorunlar](TASKS.md), [Katkı](CONTRIBUTING.md), [Performans](docs/reports/performance.md)

## Lisans / Licence

Kod / code: [MIT](LICENSE). Harita verisi / map data: ODbL, [DATA_SOURCES.md](DATA_SOURCES.md).
© OpenStreetMap contributors, Overture Maps Foundation. Terrain: Copernicus WorldDEM-30 © DLR e.V. and Airbus Defence and Space GmbH.
