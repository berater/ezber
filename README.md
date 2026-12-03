# Ezber

Kur'an ezber takibi ve günlük zikir sayacı. Telefon öncelikli, açık/koyu temalı web uygulaması.

- **Ezber:** ayet ayet veya sayfa sayfa işaretleme (çalışıyorum / ezberledim / tekrar gerekiyor), kelime ağırlıklı ezber yüzdesi, 604 sayfalık Mushaf haritası
- **Okuma modları:** Mushaf (Allah lafzı kırmızı), Elmalılı meali, kelime kelime Türkçe anlam, gizleyerek kendini test etme; claude.ai dışında yayınlandığında Hayrat sayfa görüntüsü
- **Sayfa düzeni:** Hayrat Mushafı ile aynı: 604 sayfa, her cüz 20 sayfa (7. cüz 122. sayfada "ve izâ semiû" ile başlar)
- **Zikir:** istendiği zaman eklenip düzenlenen/arşivlenen zikirler, tesbih sayacı, seri ve 15 haftalık takvim
- **Kelimeler:** kelime defteri ve kartlarla çalışma

## Yayınlama

- Cloudflare Pages + D1 (bulut senkronu ile): [KURULUM.md](KURULUM.md)
- Kendi sunucu (Hetzner + Caddy): [deploy/SERVER.md](deploy/SERVER.md)
- Proje notları ve yol haritası: [docs/NOTLAR.md](docs/NOTLAR.md)

## Geliştirme

```bash
npm install
npm run dev              # yerel geliştirme
npm run build            # dist/ (herhangi bir statik barındırmaya konabilir)
npm run build:data       # Kur'an verisini Quran.com API'den yeniden üretir (public/data)
npm run build:artifact -- <klasör>   # claude.ai sayfası olarak paketler
```

Veri kaynakları: Arapça metin, Elmalılı Hamdi Yazır meali (id 52) ve kelime kelime Türkçe anlamlar Quran.com API v4'ten alınır.

Kayıt: claude.ai içinde açıldığında kişiye özel bulut kaydı; başka bir adreste tarayıcının yerel depolaması. Ayarlardan JSON yedek alınıp geri yüklenebilir.
