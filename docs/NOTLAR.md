# Ezber: proje notları

Son güncelleme: 3 Aralık 2026 (main birleştirmesi sonrası). Bu dosya projenin bütün kararlarını, bulgularını ve yapılacaklarını tutar. Yeni bir oturumda buradan devam edilir.

---

## 1. Ne istendi

Kullanıcı Kur'an'ı bazen ayet ayet, bazen sayfa sayfa ezberliyor. İstekleri:

- Toplamda yüzde kaç ezberlediğini görmek
- Ezberlediklerini işaretlemek (ayet veya sayfa bazında)
- Bazen meale, bazen Arapça öğrenmek için kelimelerin Türkçe anlamına odaklanmak
- Kur'an'daki kelimelerin Türkçesini ve **çekimlerini** (kök, vezin, fiil/isim, zaman vb.) öğrenmek
- Belirli zikirlerini **günlük** takip etmek
- Modern, açık renkli, iyi bir arayüz; **ağırlıklı olarak telefondan** kullanım
- Kendine ait bir adres (URL)

### Kullanıcının verdiği kararlar
| Konu | Karar |
|---|---|
| Meal | **Elmalılı Hamdi Yazır** |
| Mushaf | **Hayrat Neşriyat Kur'an-ı Kerim** (elindeki basılı Mushaf) |
| Sayfa numarası | Basılı Mushafında **2. cüz 22. sayfada** başlıyor |
| Kıraat sesi | **İstemiyor** |
| Toplu ezber girişi ("30. cüz tamam" gibi) | **İstemiyor**, ayet/sayfa bazında işaretleyecek |
| Zikirler | Listeyi sonra verecek; **sürekli eklemeler olabilir**, düzenlenebilir alan istendi |
| Barındırma | Önce Cloudflare Pages hazırlandı. Paralel bir oturumda **kendi Hetzner sunucusu + `manzlytics.com`** (Caddy, Cloudflare yalnız DNS) yolu da hazırlandı; bkz. `deploy/SERVER.md`. Hangisinin kullanılacağı kullanıcıda. |

---

## 2. Araştırma bulguları

### Hayrat Mushafı = Medine sayfa düzeni (sayfa bazında birebir)
- Hayrat'ın online okuyucusu: `https://kuran.hayrat.com.tr/kuran-oku/`. Veri dosyası `assets/js/quran-reader-data.js` yalnızca sure başlarını, cüz başlarını ve secde sayfalarını içeriyor. Ayet-sayfa eşlemesi yok.
- Sayfa görüntüleri `https://kuran.hayrat.com.tr/Sayfalar/{n}.jpg`, **0'dan başlayan** sıra (0 = Fâtiha). Basılı sayfa P için görüntü `P-1`.
- Sure başları, secde sayfaları ve şu sayfaların ilk/son ayetleri görüntüden tek tek karşılaştırıldı ve hepsi Medine verisiyle aynı çıktı: 101 (Nisâ 141–147), 121 (Mâide 77–82), 122 (Mâide 83–89), 201 (Tevbe 87–93), 202 (Tevbe 94–99), 334 (Hac 16–23), 451.
- **Satır kırılımları farklı**, yalnızca sayfa sınırları aynı. Satır satır birebir Mushaf görünümü bu yüzden yapılmadı.
- **Cüz farkı:** Hayrat'ta (Türkiye mushafları gibi) her cüz tam 20 sayfa. 1. cüz 1–21, n. cüz `20(n-1)+2` sayfasında başlar, 30. cüz 582–604. Medine baskısında bazı cüzler sayfa ortasında başlar (ör. 7. cüz Medine'de Mâide 82, 121. sayfa; Hayrat'ta 122. sayfa, "ve izâ semiû"). Uygulama **sayfa bazlı Hayrat kuralını** kullanıyor (`juzOfPage` fonksiyonu).

### Hayrat görüntüleri ve telif
- Sitede "© Hayrât Neşriyat. Tüm hakları saklıdır." yazıyor. Görüntüler **kopyalanmadı, depolanmadı**. Uygulama sadece Hayrat'ın kendi sunucusundan yüklemeyi deniyor.
- claude.ai sayfalarında dış görseller tamamen engelli, Hayrat görünümü orada hiç çıkmıyor.
- Yerel Cloudflare testinde Chrome görüntüyü `ERR_BLOCKED_BY_ORB` ile engelledi. Sebep Hayrat'ın başka sitelerden gösterimi engellemesi ya da test ortamı olabilir. **Bilerek daha fazla araştırılmadı, aşılmaya çalışılmadı.** Uygulama görüntü yüklenemezse Hayrat sekmesini kendiliğinden gizliyor.
- Kullanıcıya sunulan temiz alternatifler: (a) **kendi PDF'ini yükle**: dosya sadece kendi telefonunda saklanır, henüz yapılmadı; (b) Hayrat'tan izin istemek.
- Kullanıcının fikir olarak paylaştığı `https://kurantv.net/indir/KuranPdf/Kuran.pdf` Cloudflare bot korumasının arkasında. İndirilmedi, korumayı aşmaya çalışılmadı.

### Veri kaynağı: Quran.com API v4
- Arapça metin: `text_uthmani`
- Elmalılı meali: translation id **52** ("Elmalili Hamdi Yazir")
- Kelime kelime Türkçe anlam: `language=tr` ile `words=true`. Kalite basit ama kullanılabilir (ör. الحمد → "hamdolsun").
- Okunuş (transliteration) İngilizce sistemle geliyor.
- Toplam: **6236 ayet, 77.429 kelime** (doğrulandı).
- Morfoloji (kök, vezin, çekim) **henüz yok**. Plan: Quranic Arabic Corpus verisi ve Türkçe dilbilgisi terimlerine çeviri katmanı.

---

## 3. Mevcut durum: ne yapıldı

### Yayında olanlar
- **claude.ai linki (çalışıyor):** https://claude.ai/artifact/2yPvLbbcsHAv5s1e3nMEca
  - Sadece kullanıcıya açık. İlerleme kullanıcının claude.ai hesabına kaydediliyor (`db` capability, `data/users/<id>/`).
  - Hayrat görünümü burada yok (dış görsel engeli).
  - Güncellemek için `npm run build:artifact -- <klasör>`, ardından Artifact aracıyla bu URL'e yayınlanır. Başka oturumdan güncellerken önce `read` ile okunmalı, sonra `url` verilerek yayınlanmalı.
- **GitHub:** `berater/ezber`, ana dal **`main`**. İki oturumun işi burada birleştirildi: `ccr-81c24f03-tusj1l` (uygulama, Cloudflare, notlar) ve `ccr-81db235b-qbvv7x` (Hetzner dağıtımı). PWA çakışmasında birinci oturumun sürümü tutuldu, çünkü veriyi ve Hayrat görüntülerini de önbelleğe alıyor ve `/api` isteklerini atlıyor. İkinci oturumun kullanılmayan simgeleri (`public/icon-*.png`) alınmadı.
- **Yayın yolu A, Cloudflare Pages:** kod hazır ve yerelde test edildi, şifreli bulut senkronu bu yolda var. **Panel kurulumu kullanıcıda.** Adımlar `KURULUM.md` dosyasında, production branch `main`.
- **Yayın yolu B, Hetzner + Caddy (`manzlytics.com`):** `deploy/SERVER.md`, `deploy/deploy.sh` (`main`'i çeker, derler, atomik yayın), `deploy/Caddyfile`. Önce eski Manzlytics'i kaldıran `deploy/remove-manzlytics.sh` var; varsayılan olarak sadece plan yazar, `--apply` ile uygular. **Bu yolda `functions/api` çalışmaz:** uygulama "bu cihazda" kaydına düşer, cihazlar arası senkron yok (yapılacaklar 3).

### Uygulamanın özellikleri
- **Ana sayfa:** kelime ağırlıklı ezber yüzdesi, cüz bazında 30 parçalı çubuk, ayet/kelime/tam sayfa/tam cüz sayıları, çalışılan ve tekrar bekleyen sayılar, kaldığın yer, bugünün zikir özeti ve seri, **604 sayfalık Mushaf haritası** (satır = cüz, kare = sayfa, dokununca sayfa açılır), tekrar bekleyen sayfalar, sure ilerlemeleri (ilk 6, "tümünü göster").
- **Kur'an okuyucu:** sayfa sayfa, Hayrat numaraları.
  - Modlar: **Mushaf** (metin, Allah lafzı kırmızı, ayet numarası halkası ezber durumuna göre renkli), **Meal** (Elmalılı), **Kelime** (her kelimenin altında Türkçe), **Hayrat** (yalnızca görüntü yüklenebilirse).
  - Ayete dokununca alt sayfa açılır: Arapça, meal, durum seçimi, "sayfa başından buraya kadar ezberledim".
  - Sayfanın tamamı için toplu durum düğmeleri.
  - **Gizle:** ayetler bulanıklaşır, dokununca açılır (ezber testi).
  - Sağa kaydırınca sonraki sayfa (Mushaf yönü). Klavyede ← sonraki, → önceki.
  - "Git" penceresi: sayfa numarası, cüz, sure arama.
- **Ezber durumları:** 1 = Çalışıyorum (mavi), 2 = Ezberledim (yeşil), 3 = Tekrar gerekiyor (turuncu). Yüzdeye 2 ve 3 dahil.
- **Zikir:** zikir ekleme, düzenleme ve arşivleme (geçmiş korunur). Alanlar: ad, Arapça (isteğe bağlı), günlük hedef, vakit (sabah / namaz sonrası / gün içinde / akşam). Tam ekran tesbih sayacı (dokun, titreşim, bir geri, onaylı sıfırla), seri sayacı, 15 haftalık takvim. Boş durumda öneri düğmeleri var; **kullanıcının kendi listesi henüz girilmedi**.
- **Kelimeler:** Kelime modunda dokunulan kelime deftere eklenir. Defter listesi ve kartlarla çalışma (biliyorum / tekrar sor).
- **Ayarlar:** Allah lafzı kırmızı (açık/kapalı), Arapça yazı boyutu, kayıt durumu, JSON yedek indir/yükle, senkron şifresi girişi/çıkışı, kaynaklar.

### Kayıt ve senkron mantığı (`src/lib/store.ts`)
- Üç mod: **claude.ai db**, **Cloudflare `/api/sync`** (şifreli), **sadece bu cihaz** (localStorage). Her durumda yerel kopya tutulur.
- Dokümanlar: `h-001`…`h-114` (sure başına ezber durumları `{v:{"2:255":2}}`), `zikirs`, `zl-YYYY-MM` (aylık zikir kaydı `{d:{gün:{id:[sayı,hedef]}}}`), `words`, `settings`.
- Yazmalar ~0,9 sn gecikmeyle toplanır, sadece değişen dokümanlar gönderilir.
- Kaydedilemeyen değişiklik bayrağı (`ezber-unsynced`) varsa açılışta yerel kazanır. İlk girişte yerel ile uzak birleştirilir. Diğer durumlarda uzak kazanır. Sekmeye dönünce uzaktan yeniden çekilir.

### Cloudflare tarafı (`functions/api/`)
- `status.js`: `{enabled}`. D1 bağlantısı `DB` ve gizli değişken `EZBER_SIFRE` varsa true.
- `sync.js`: GET (tüm dokümanlar) / PUT `{set, del}`. `Authorization: Bearer <EZBER_SIFRE>`, sabit zamanlı karşılaştırma, yanlış şifrede 400 ms gecikme. Tabloyu kendisi oluşturur: `docs(id, body, updated)`. Doküman adları `^[a-z0-9-]{1,40}$`.
- `wrangler pages dev` ile yerel test edildi: yanlış şifre 401, kayıt/silme çalışıyor, iki tarayıcı arası senkron doğrulandı.
- PWA: `public/manifest.webmanifest`, `public/icons/`, `public/sw.js` (uygulama, veri ve fontlar önbellekte; Hayrat görüntüleri en çok 200 adet). Service worker yalnızca kendi adresinde ve production'da kaydedilir, claude.ai'de değil.

---

## 4. Yapılacaklar (öncelik sırasıyla)

1. **Kullanıcı:** yayın yolunu seçip kurmak. Cloudflare Pages için `KURULUM.md`, Hetzner için `deploy/SERVER.md`.
2. **Kullanıcı:** zikir listesini verecek. Kendisi uygulamadan da ekleyebilir.
3. **Hetzner seçilirse senkron:** `/api/status` ve `/api/sync` için sunucu tarafı gerekir. Seçenekler: küçük bir Node/Bun servisi + SQLite, Caddy'de `reverse_proxy /api/*`, aynı sözleşme (Bearer şifre, `{docs}` / `{set, del}`). Ya da sadece `/api/*` için Cloudflare Worker + D1.
4. **Kelime çekimleri (morfoloji):** Quranic Arabic Corpus (lisansını kontrol et) ile kök, vezin, isim/fiil/harf, mazi/muzari/emir, şahıs, sayı, i'rab. Terimleri Türkçeleştir (fiil, isim, harf, mazi, muzari, merfû, mansûb, mecrûr…). Kelime kartına ekle. "Bu kök Kur'an'da kaç kez geçiyor" ve geçtiği ayetler. "En sık geçen kelimelerden başla" öğrenme yolu.
5. **Tekrar planlayıcı:** ezberlenen sayfalar için aralıklı tekrar önerisi ("bugün şu sayfaları tekrar et"), tekrar geçmişi.
6. **"Kendi Mushafını yükle" (PDF):** pdf.js ile sadece cihazda, kalibrasyon ("PDF'in x. sayfası = Mushaf 1. sayfa"). Hayrat görüntüsünün temiz alternatifi.
7. Zikir hatırlatıcı bildirimleri (PWA, kendi adresinde).
8. claude.ai linkinin galeri kartı için küçük resim. Kullanıcı Share menüsünden de ekleyebilir.

### Açık sorular / riskler
- Hayrat görüntüleri Cloudflare adresinde gerçek telefonda yükleniyor mu? Yüklenmiyorsa sekme gizlenir.
- claude.ai linkinde bulut kaydının gerçekten açıldığı kullanıcı tarafında görülmedi. Ana sayfada "Kaydediliyor" yazmalı, "Bu cihazda" yazıyorsa incelenmeli.
- Kelime kelime Türkçe anlamlar basit. Morfoloji eklenince zenginleşecek.
- iOS'ta yalnızca yerel kayıtla kullanılırsa Safari verileri silebilir. Cloudflare senkronu veya yedek bunu çözer.

---

## 5. Geliştirme komutları

```bash
npm install
npm run dev                                   # yerel geliştirme (Functions olmadan)
npm run build                                 # dist/
npm run build:data                            # public/data'yı Quran.com'dan yeniden üret
npm run build:artifact -- <klasör>            # claude.ai sayfası paketi (CSS/JS gömülü + data/)
npx wrangler pages dev dist --d1 DB=<id> --binding EZBER_SIFRE=<şifre>   # Functions ile yerel test
```

Dosya haritası:
- `scripts/build-data.mjs`: veri paketi üretimi (Hayrat cüz kuralı burada da uygulanır)
- `scripts/build-artifact.mjs`: claude.ai paketi
- `public/data/index.json`: `{surahs, juzStart, verses:[[sure,ayet,sayfa,cüz,kelimeSayısı]]}`
- `public/data/juz/NN.json`: `{sayfa: [{k, ar, m, w:[[arapça,türkçe,okunuş]], sj?}]}`
- `src/lib/quran.ts`: veri yükleme, `juzOfPage`, `isLafz`, Arapça rakamlar
- `src/lib/store.ts`: durum ve kalıcılık; `src/lib/progress.ts`: yüzde, seri, takvim hesapları
- `src/screens/`: `Home`, `Reader`, `Zikir`, `Words`, `Settings`; `src/components/`: `ui.tsx`, `SyncLogin.tsx`
- `functions/api/`: Cloudflare senkron servisi
- `deploy/`: Hetzner + Caddy dağıtımı (diğer oturumdan)
- Tasarım: açık zemin `#fbfbf6`, zümrüt `#0b7a53` (ezber), mavi (çalışılıyor), turuncu (tekrar), Hayrat kırmızısı lafz, Mushaf kâğıdı `#f5f9e8`; fontlar Outfit + Inter + Amiri Quran; koyu tema var.
