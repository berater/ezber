# Ezber

Kur'an ezber takibi ve günlük zikir sayacı. Kullanıcı Türkçe konuşur, telefondan kullanır. Yanıtlar ve arayüz metinleri Türkçe.

**Önce `docs/NOTLAR.md` dosyasını oku.** Bütün kararlar, araştırma bulguları, mevcut durum ve yapılacaklar orada.

## Değişmeyecek kararlar
- Mushaf: **Hayrat Neşriyat**. Sayfa numaraları Medine ile aynı (604 sayfa), ama cüz sayfa bazlı: her cüz 20 sayfa (`juzOfPage`: 1. cüz 1–21, n. cüz 20(n-1)+2).
- Meal: **Elmalılı Hamdi Yazır** (Quran.com translation id 52). Kıraat sesi yok, toplu ezber girişi yok.
- Ezber yüzdesi kelime ağırlıklı; durum 2 (ezber) ve 3 (tekrar) ezberlenmiş sayılır.
- Hayrat sayfa görüntüleri telifli: kopyalanmaz, depolanmaz, engellenirse aşılmaya çalışılmaz.

## Komutlar
- `npm run dev` / `npm run build` / `npx tsc -b`
- `npm run build:data`: `public/data`'yı Quran.com API v4'ten yeniden üretir
- `npm run build:artifact -- <klasör>`: claude.ai sayfası paketi. Yayın: https://claude.ai/artifact/2yPvLbbcsHAv5s1e3nMEca (başka oturumdan güncellerken önce Artifact `read`, sonra `url` ile yayınla; capabilities: db, user, downloads)
- Ana dal `main`.
- Yayın A, Cloudflare Pages: build `npm run build`, çıktı `dist`, Functions `functions/api/`, D1 bağlantısı `DB`, gizli değişken `EZBER_SIFRE` (bkz. `KURULUM.md`)
- Yayın B, Hetzner + Caddy (`manzlytics.com`): `deploy/SERVER.md`, `deploy/deploy.sh`. Statik; `/api` yok, senkron için sunucu tarafı yapılacak.

## Kod
- Vite + React 19 + TypeScript + Tailwind v4, lucide-react. Yönlendirme hash ile: `#sayfa-N`, `#kuran`, `#zikir`, `#kelimeler`.
- Kayıt katmanı `src/lib/store.ts`: claude.ai db, Cloudflare `/api/sync` veya localStorage; doküman modeli `h-SSS`, `zikirs`, `zl-YYYY-MM`, `words`, `settings`.
- Renk tokenları `src/index.css` içinde `:root` + koyu tema; yeni renk eklerken token kullan.
