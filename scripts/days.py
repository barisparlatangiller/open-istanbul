#!/usr/bin/env python3
"""The 30-day series: scenes and texts in one place -> public/data/galata/days.json and one share page per day (public/day/NN/).
Numbers come from scripts/day-facts.ts."""
import html, json
from pathlib import Path
R = Path(__file__).parents[1]; URL = "https://barisparlatangiller.github.io/open-istanbul/"
def orb(c, r, h, a, fov=50): return dict(k="orbit", c=c, r=r, h=h, a=a, fov=fov)
def line(p, q, l, m=None, fov=50): return dict(k="line", p=p, q=q, l=l, m=m or l, fov=fov)
def ride(a, b, v=6, view=0, how="short", cuts=None): return dict(k="ride", a=a, b=b, v=v, view=view, how=how, cuts=cuts or [0.02])
T, K, TOP = [27, -18], [85, -375], [653, 160]
D = []
def day(block, en, tr, shot, hour, month=6, wx="clear", T=10, video=False, layer=None, note=None, **anim):
    D.append(dict(id=len(D) + 1, block=block, en=en, tr=tr, shot=shot, hour=hour, month=month, wx=wx, T=T, video=video, layer=layer, note=note, anim=anim))
MODEL = ["Model result. Building heights are mostly estimated and the terrain is 30 m data.", "Model sonucu. Bina yüksekliklerinin çoğu tahmin, zemin 30 m çözünürlüklü veri."]
WATER = ["A picture, not a flood map. The terrain data can be off by several metres and there is no wave, drain or wall in it.", "Bu bir görselleştirme, taşkın haritası değil. Zemin verisi birkaç metre yanılabilir; dalga, kanal ve duvar hesaba katılmadı."]
# 1-8 ride
KEYS = [[0, 6.3, 160, "clear"], [2.6, 12.5, 190, "clear"], [5.4, 19.2, 245, "partly"], [7.2, 21.2, 300, "rain"], [10.2, 25, 335, "rain"], [11.6, 31.8, 375, "snow"], [15, 37, 400, "snow"], [17, 41, 440, "partly"], [21, 43.3, 500, "clear"], [24, 44.9, 510, "clear"], [27, 54.3, 525, "clear"]]
day("ride", ["One year on a bicycle", "I rebuilt a corner of Istanbul from open map data: 2,900 buildings, 87 km of streets, 108 flights of stairs. Then I let a whole year pass during one ride across Galata Bridge. The sun stands where it really would at each date and hour.", "Which month would you ride in?"],
    ["Bisikletle bir yıl", "İstanbul’un bir köşesini açık harita verisinden yeniden kurdum: 2.900 bina, 87 km sokak, 108 merdiven. Sonra Galata Köprüsü’nü bir kez geçerken bütün bir yılın akmasını sağladım. Güneş, her tarih ve saatte gerçekten olacağı yerde duruyor.", "Sen hangi ayda sürerdin?"],
    ride([-205, -855], [44, -389], 8, cuts=[0.1]), 6.3, 6, T=24, video=True, keys=KEYS)
day("ride", ["From the tower to the sea", "620 metres by bike, 39 metres down. The route is short, but parts of it are steeper than most cycle paths will ever be. In the model, braking matters more than pedalling.", "Would you ride this in real life?"],
    ["Kuleden denize", "Bisikletle 620 metre, 39 metre iniş. Yol kısa, ama bazı yerleri çoğu bisiklet yolunun hiç olmayacağı kadar dik. Modelde fren, pedaldan daha çok iş görüyor.", "Gerçek hayatta bunu iner miydin?"],
    ride(T, K, 6.5, cuts=[0.02, 0.34, 0.7]), 17.3, 5, T=12, video=True)
day("ride", ["How steep is Galata?", "I coloured every street by its slope. One fifth of the street length is steeper than 8 %, the usual upper limit for a wheelchair ramp. One twentieth is steeper than 15 %.", "What is the steepest street you walk regularly?"],
    ["Galata ne kadar dik?", "Her sokağı eğimine göre renklendirdim. Sokakların beşte biri %8’den dik; bu, tekerlekli sandalye rampaları için alışılmış üst sınır. Yirmide biri %15’ten de dik.", "Düzenli yürüdüğün en dik sokak hangisi?"],
    line([60, -760, 560], [60, -700, 540], [40, 20, 20], fov=52), 13, 6, layer="slope", note=MODEL)
day("ride", ["Climbing Kumbaracı Yokuşu", "450 metres at an average of about 13 %. On a normal bike that is roughly 58 metres of climbing in one street. In the model the rider gets slower and slower, because the physics does not cheat.", "Push the bike or ride it?"],
    ["Kumbaracı Yokuşu’nu çıkmak", "450 metre, ortalama yaklaşık %13 eğim. Tek sokakta 58 metreye yakın tırmanış demek. Modelde bisikletçi giderek yavaşlıyor, çünkü fizik hile yapmıyor.", "Bisikleti iter miydin, sürer miydin?"],
    ride([372, 159], [130, 470], 3.2, cuts=[0.52]), 10.5, 5, note=MODEL)
day("ride", ["108 flights of stairs", "About 2 km of this district is stairs. For most maps they are a thin dashed line. For anyone with a pram, a suitcase or a wheelchair they are a wall. This one, on Set Sokağı, climbs almost 12 metres.", "Which stairs in your city do you avoid?"],
    ["108 merdiven", "Bu bölgenin yaklaşık 2 kilometresi merdiven. Çoğu haritada ince kesikli bir çizgi. Bebek arabası, valiz veya tekerlekli sandalyesi olan için ise duvar. Bu, Set Sokağı’ndaki; neredeyse 12 metre tırmanıyor.", "Şehrinde hangi merdivenden kaçınırsın?"],
    dict(k="stairs", n="Set Sokağı"), 13.5, 6)
day("ride", ["Sunrise on Galata Bridge", "The sun is where it really is at this hour in June, calculated for Istanbul’s coordinates. The anglers are invented, but I could not leave the bridge without them.", "Early ride or late sleep?"],
    ["Galata Köprüsü’nde gün doğumu", "Güneş, haziranda bu saatte gerçekten olduğu yerde; İstanbul’un koordinatlarına göre hesaplanıyor. Balıkçılar hayal ürünü, ama köprüyü onlarsız bırakamadım.", "Erken sürüş mü, geç uyku mu?"],
    ride([-205, -855], [44, -389], 7, cuts=[0.12, 0.6]), 6.0, 6, T=10, video=True)
day("ride", ["There is no easy way up", "I asked the model for the shortest ride from Karaköy to the tower, and then for the gentlest. Shortest: 620 m with 39 m of climbing. Gentlest: 651 m with 37 m. The hill always wins.", "Do you plan by distance or by effort?"],
    ["Kolay yol yok", "Modele Karaköy’den kuleye en kısa bisiklet yolunu, sonra en az yoranı sordum. En kısa: 620 m, 39 m tırmanış. En az yoran: 651 m, 37 m tırmanış. Tepe her zaman kazanıyor.", "Yolu mesafeye göre mi seçersin, yorgunluğa göre mi?"],
    line([330, -470, 300], [300, -440, 285], [55, -175, 25], fov=50), 15, 5, layer="routes", note=MODEL)
day("ride", ["Handlebar view, evening", "The same data, seen from 1.5 metres above the ground. Maps show where a street is. Only at eye level do you feel how narrow it is.", "Do planners look at cities from eye level often enough?"],
    ["Gidondan akşam", "Aynı veri, bu kez yerden 1,5 metre yüksekten. Harita sokağın nerede olduğunu gösterir. Ne kadar dar olduğunu ancak göz hizasında hissedersin.", "Plancılar şehre yeterince göz hizasından bakıyor mu?"],
    ride([98, 117], [300, 215], 5, view=1, cuts=[0.55]), 18.4, 6)
# 9-16 time
day("time", ["24 hours in 12 seconds", "Sun, shadows and windows follow the real clock. Watch the shadow of the tower: it works like the hand of a clock across the roofs.", "What is your favourite hour in a city?"],
    ["12 saniyede 24 saat", "Güneş, gölgeler ve pencereler gerçek saati izliyor. Kulenin gölgesini izle: çatıların üzerinde akrep gibi dolaşıyor.", "Bir şehirde en sevdiğin saat hangisi?"],
    orb([0, 0, 50], 260, 105, [3.8, 4.15]), 5, 6, T=12, video=True, hr=[4.5, 28.5])
day("time", ["One place, twelve months", "Always 3 pm, from January to December. The buildings do not move, but the street changes completely.", "In which month would you sit here?"],
    ["Bir yer, on iki ay", "Saat hep 15.00, ocaktan aralığa. Binalar yerinden oynamıyor ama sokak tamamen değişiyor.", "Burada hangi ay otururdun?"],
    line([115, -95, 88], [115, -95, 88], [0, 12, 48], fov=50), 15, 1, T=12, video=True, doy=[1, 365])
day("time", ["Snow on Galata", "The steep streets look calm under snow. Anyone who has to walk down them would call it something else. In the model it takes a few seconds and nobody slips.", "Best snowy city you have seen?"],
    ["Galata’da kar", "Dik sokaklar kar altında sakin görünüyor. Oradan inmek zorunda olan biri buna başka bir şey derdi. Modelde birkaç saniye sürüyor ve kimse kaymıyor.", "Karlı halini en sevdiğin şehir hangisi?"],
    line([-70, -120, 74], [-60, -110, 74], [10, 10, 48], fov=52), 16.2, 1, "snow", T=10, video=True)
day("time", ["Fog over the Golden Horn", "Take away the view and you notice other things: the edge of a quay, the outline of a dome, the distance between two lamps.", "Does fog make a city smaller or bigger?"],
    ["Haliç’te sis", "Manzarayı kaldırınca başka şeyleri fark ediyorsun: rıhtımın kenarını, bir kubbenin hattını, iki lamba arasındaki mesafeyi.", "Sis şehri küçültür mü, büyütür mü?"],
    line([165, -470, 10], [150, -468, 10], [20, -405, 13], fov=50), 8.2, 11, "fog")
day("time", ["Rain at night", "Wet stone doubles every light. It is the cheapest beautiful thing a city has.", "Where have you seen the best reflections?"],
    ["Gece yağmuru", "Islak taş her ışığı ikiye katlıyor. Bir şehrin sahip olduğu en ucuz güzellik.", "En güzel yansımaları nerede gördün?"],
    ride([70, -7], [30, 300], 1.4, view=1, cuts=[0.25]), 20.8, 11, "rain")
day("time", ["Hours of sun: 21 June", "I counted direct sunlight for every 2 metres of street and roof on the longest day. A typical street here gets about 9 hours.", "Where would you put a bench on this map?"],
    ["Güneş süresi: 21 Haziran", "En uzun günde, sokak ve çatıların her 2 metresi için doğrudan güneş süresini saydım. Buradaki tipik bir sokak yaklaşık 9 saat güneş alıyor.", "Bu haritada bankı nereye koyardın?"],
    line([40, -700, 640], [40, -660, 620], [30, 10, 20], fov=50), 13, 6, layer="sun", note=MODEL, sun=172)
day("time", ["Hours of sun: 21 December", "On 21 June a typical street here gets about 9 hours of direct sun. On 21 December it is about 2.5, and roughly one street point in three gets less than an hour.", "Should winter sun be a planning rule?"],
    ["Güneş süresi: 21 Aralık", "21 Haziran’da buradaki tipik bir sokak yaklaşık 9 saat doğrudan güneş alıyor. 21 Aralık’ta bu yaklaşık 2,5 saat; sokakların kabaca üçte biri bir saatten az alıyor.", "Kış güneşi bir planlama kuralı olmalı mı?"],
    line([40, -700, 640], [40, -660, 620], [30, 10, 20], fov=50), 13, 6, layer="sun", note=MODEL, sun=355)
day("time", ["Blue hour", "Twenty minutes in which the sky and the windows are equally bright. Photographers wait for it. I just moved a slider.", "Sunset or blue hour?"],
    ["Mavi saat", "Gökyüzüyle pencerelerin eşit parladığı yirmi dakika. Fotoğrafçılar bunu bekler, ben bir sürgüyü kaydırdım.", "Gün batımı mı, mavi saat mi?"],
    orb([0, 0, 52], 215, 84, [4.5, 5.0]), 20.75, 6, video=True, hr=[20.75, 21.7])
# 17-22 water
day("water", ["Where would the rain run?", "Suppose no drain works and nothing soaks in. Every drop then takes the steepest way down between the buildings. The streets become the river system.", "Does your street carry water or collect it?"],
    ["Yağmur nereye akardı?", "Hiçbir kanal çalışmasa ve toprak suyu emmese, her damla binaların arasından en dik yolu seçerdi. Sokaklar akarsu ağına dönüşüyor.", "Senin sokağın suyu taşıyor mu, topluyor mu?"],
    line([80, -690, 520], [80, -640, 500], [60, -20, 20], fov=52), 13, 11, layer="flow", note=MODEL)
day("water", ["Follow one raindrop", "It lands beside Galata Tower, 34 metres above the sea. About 700 metres of streets later it reaches the shore at Karaköy. The line is drawn over the roofs so you can follow it between the buildings.", "What should catch it on the way: trees, soil, tanks?"],
    ["Bir damlayı takip et", "Galata Kulesi’nin yanına, denizden 34 metre yukarıya düşüyor. Yaklaşık 700 metre sokak sonra Karaköy’de kıyıya varıyor. Çizgi, binaların arasında izlenebilsin diye çatıların üzerinden görünüyor.", "Yolda onu ne tutmalı: ağaç mı, toprak mı, sarnıç mı?"],
    dict(k="drop", a=[0, -18]), 12, 11, "overcast", T=12, video=True, layer="drop", note=MODEL)
day("water", ["Two metres", "Karaköy lies low. In the model, water standing 2 metres above today’s sea level would reach about 20 hectares and 106 buildings of this small area, mostly along the quays.", "Who should decide what gets protected first?"],
    ["İki metre", "Karaköy alçakta. Modelde su bugünkü deniz seviyesinin 2 metre üstüne çıksa, bu küçük alanda çoğu rıhtım boyunca yaklaşık 20 hektara ve 106 binaya ulaşıyor.", "Önce neyin korunacağına kim karar vermeli?"],
    line([330, -640, 95], [320, -620, 92], [40, -330, 8], fov=50), 17, 9, layer="water", note=WATER, sea=[2, 2])
day("water", ["Zero to five metres", "No forecast, no year on the axis. Just the shape of the land becoming visible as the water climbs. You can move the slider yourself.", "At which metre did it stop being abstract for you?"],
    ["Sıfırdan beş metreye", "Tahmin yok, eksende yıl yok. Yalnızca su yükseldikçe arazinin biçimi görünür oluyor. Sürgüyü sen de oynatabilirsin.", "Kaçıncı metrede soyut olmaktan çıktı?"],
    line([420, -700, 130], [250, -640, 110], [40, -300, 8], fov=50), 16.5, 9, T=12, video=True, layer="water", note=WATER, sea=[0, 5])
day("water", ["What gets cut off", "Let the water stand 2 metres higher and close every street below it. About 16 km of streets are gone. Another 19 km stay dry but cannot be reached from the tower any more, because the bridges start on low ground. That counts only routes inside this small map.", "Do we plan for the wet streets or for the detours?"],
    ["Bağlantısı kopan yerler", "Su 2 metre yükselsin ve altında kalan her sokak kapansın. Yaklaşık 16 km sokak gidiyor. 19 km daha kuru kalıyor ama kuleden ulaşılamıyor, çünkü köprüler alçak zeminden başlıyor. Yalnızca bu küçük haritanın içindeki yollar sayılıyor.", "Islak sokakları mı planlıyoruz, dolambacı mı?"],
    line([90, -760, 520], [90, -720, 500], [60, -90, 15], fov=52), 14, 9, layer="cut", note=WATER, sea=[2, 2])
day("water", ["Why this is not a flood map", "Going from 2 to 3 metres adds 11 hectares. But the terrain data itself can be wrong by more than that metre. A beautiful picture can hide a big error, so I write the error next to it.", "How do you show uncertainty in your maps?"],
    ["Bu neden bir taşkın haritası değil?", "2 metreden 3 metreye geçmek 11 hektar ekliyor. Ama zemin verisinin kendisi bir metreden fazla yanılabilir. Güzel bir görüntü büyük bir hatayı saklayabilir, bu yüzden hatayı yanına yazıyorum.", "Haritalarında belirsizliği nasıl gösteriyorsun?"],
    line([120, -760, 430], [120, -740, 420], [60, -260, 5], fov=50), 13, 9, layer="uncertain", note=WATER)
# 23-30 city
day("city", ["5, 10, 15 minutes from the tower", "Walking time along real streets, uphill slower than downhill. In 15 minutes you can reach about 63 km of streets.", "What is within 15 minutes of your front door?"],
    ["Kuleden 5, 10, 15 dakika", "Gerçek sokaklar boyunca yürüme süresi; yokuş yukarı daha yavaş. 15 dakikada yaklaşık 63 km sokağa ulaşabiliyorsun.", "Kapından 15 dakikada neler var?"],
    line([20, -780, 640], [20, -740, 620], [0, 0, 20], fov=52), 13, 5, layer="net", note=MODEL)
day("city", ["The same 15 minutes, without steep streets", "Take a 15-minute walk from Galata Tower. Now remove the stairs and every slope above 8 %. The streets you can reach shrink from 63 km to about 2 km. The 15-minute city depends on whose 15 minutes you count.", "Who is missing from your isochrones?"],
    ["Aynı 15 dakika, dik sokaklar olmadan", "Galata Kulesi’nden 15 dakika yürü. Şimdi merdivenleri ve %8’den dik sokakları çıkar. Ulaşabildiğin sokaklar 63 km’den yaklaşık 2 km’ye iniyor. 15 dakikalık şehir, kimin 15 dakikasını saydığına bağlı.", "Senin erişim haritalarında kim eksik?"],
    line([20, -780, 640], [20, -740, 620], [0, 0, 20], fov=52), 13, 5, layer="gentle", note=MODEL)
day("city", ["What I know and what I guessed", "Green and blue: buildings with a recorded height or floor count. Orange: my estimate. It is almost all orange. Every 3D city has this layer. Most do not show it.", "Should every digital twin come with this view?"],
    ["Bildiklerim ve tahmin ettiklerim", "Yeşil ve mavi: kayıtlı yüksekliği veya kat sayısı olan binalar. Turuncu: benim tahminim. Neredeyse hepsi turuncu. Her 3D şehrin böyle bir katmanı var, çoğu göstermiyor.", "Her dijital ikiz bu görünümle mi gelmeli?"],
    orb([20, 40, 40], 330, 190, [3.7, 4.2]), 13, 5, layer="height")
day("city", ["Which roofs get the sun?", "Direct sunlight on 21 June, counted only for the roofs. It is the first question before any solar panel, and it needs no site visit. The next questions do.", "Solar on historic roofs: yes, no, or it depends?"],
    ["Hangi çatılar güneş alıyor?", "21 Haziran’daki doğrudan güneş, yalnızca çatılar için sayıldı. Güneş panelinden önceki ilk soru bu ve saha ziyareti istemiyor. Sonraki sorular istiyor.", "Tarihi çatılarda güneş paneli: evet, hayır, duruma göre?"],
    line([-190, -330, 250], [-160, -300, 235], [40, 60, 30], fov=48), 12.5, 6, layer="roofs", note=MODEL, sun=172)
day("city", ["A city in slices", "The model from the shoreline upwards. You see the hill before you see the buildings, and suddenly the street layout makes sense.", "What would your city look like cut open?"],
    ["Dilim dilim şehir", "Model, kıyıdan yukarıya doğru. Binalardan önce tepeyi görüyorsun ve sokakların düzeni bir anda anlam kazanıyor.", "Senin şehrin kesilse nasıl görünürdü?"],
    orb([20, -60, 30], 420, 190, [3.9, 4.6]), 17, 6, T=12, video=True, clip=[2, 82])
day("city", ["Trams, ferries, people", "The tram follows its mapped track. Ferries, cars and people are invented, because no open data tells me who was there. A city model without people is a floor plan.", "What would you add next?"],
    ["Tramvay, vapur, insanlar", "Tramvay haritadaki hattını izliyor. Vapurlar, arabalar ve insanlar hayal ürünü, çünkü kimin orada olduğunu söyleyen açık veri yok. İnsansız bir şehir modeli kat planından ibaret.", "Sırada ne eklerdin?"],
    line([190, -500, 20], [176, -488, 19], [60, -395, 12], fov=54), 17.2, 5, "partly")
day("city", ["Now you drive", "No video today. Open the link, press W, and tell me where you ended up. It runs in the browser, free, without an account.", "Where did you get lost?"],
    ["Şimdi sen sür", "Bugün video yok. Bağlantıyı aç, W’ye bas ve kendini nerede bulduğunu yaz. Tarayıcıda çalışıyor, ücretsiz, üyelik istemiyor.", "Nerede kayboldun?"],
    ride(TOP, K, 6, cuts=[0.74]), 18.6, 5, "partly")
day("city", ["30 days, one hill", "What I take with me: slope matters more than distance, winter sun is scarce, water finds the street first, and an honest estimate is worth more than a confident picture. The code and the data are open.", "Which day should become a real tool?"],
    ["30 gün, bir tepe", "Bana kalanlar: eğim mesafeden önemli, kış güneşi az, su önce sokağı buluyor ve dürüst bir tahmin kendinden emin bir görüntüden değerli. Kod ve veri açık.", "Hangi gün gerçek bir araca dönüşmeli?"],
    orb([0, 0, 52], 300, 120, [5.0, 5.9]), 20.4, 6, T=12, video=True, hr=[17.5, 21.4])
HOOK = ['What if you could cycle through a whole year in 20 seconds?', 'Would you cycle down from Galata Tower?', 'How steep is your daily walk?', 'Would you ride up this street, or push?', 'Who can’t use a city of stairs?', 'What does sunrise look like from Galata Bridge?', 'Is there an easy way up to Galata Tower?', 'How narrow does a street feel from a bike?', 'What does a city do in 24 hours?', 'What changes on one corner in twelve months?', 'What does snow do to a city on a hill?', 'What do you notice when the view disappears?', 'Why does a city look better in the rain?', 'Who gets the sun on the longest day?', 'Who gets the sun in December?', 'When does a city start to glow?', 'Where would the rain go if the drains stopped?', 'Where does one raindrop end up?', 'What would two metres of water reach?', 'At which metre does it stop being abstract?', 'Which dry streets would you lose in a flood?', 'How wrong can a beautiful flood map be?', 'How far can you walk in 15 minutes?', 'Whose 15-minute city is it?', 'How much of a digital twin is guesswork?', 'Which roofs would you put solar on?', 'What does a city look like in slices?', 'What is a city model without people?', 'Where would you ride first?', 'What can one hill teach you in 30 days?']
assert len(D) == len(HOOK) == 30
for d, h in zip(D, HOOK): d['hook'] = h
(R / "public/data/galata/days.json").write_text(json.dumps(D, ensure_ascii=False, separators=(",", ":")))
for d in D:
    n = f"{d['id']:02d}"; o = R / "public/day" / n; o.mkdir(parents=True, exist_ok=True); t, x = html.escape(d["en"][0]), html.escape(d["en"][1])
    (o / "index.html").write_text(f'<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>{t} | 30 Days of Galata</title><meta name="description" content="{x}"><meta property="og:type" content="article"><meta property="og:title" content="Day {d["id"]}: {t}"><meta property="og:description" content="{x}"><meta property="og:image" content="{URL}days/{n}.jpg"><meta property="og:url" content="{URL}day/{n}/"><meta name="twitter:card" content="summary_large_image"><link rel="canonical" href="{URL}day/{n}/"><script>location.replace("../../?day={d["id"]}")</script><p><a href="../../?day={d["id"]}">{t}</a></p></html>\n')
print("videos:", [d["id"] for d in D if d["video"]])
