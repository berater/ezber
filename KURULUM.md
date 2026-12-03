# Ezber'i Cloudflare'de yayınlama

> Diğer seçenek: kendi sunucunda (Hetzner + Caddy) yayınlamak için `deploy/SERVER.md`. O yolda bulut senkronu henüz yok.

Sonuç: `https://ezber-xxx.pages.dev` gibi kendi adresin olur. Telefona uygulama gibi kurulur, internetsiz açılır, ilerlemen bir şifreyle buluta kaydedilir. Hepsi ücretsiz.

## 1. Siteyi GitHub'dan yayınla
1. [dash.cloudflare.com](https://dash.cloudflare.com) adresinde ücretsiz hesap aç ya da giriş yap.
2. Sol menüden **Workers & Pages** → **Create application** → **Pages** → **Connect to Git**.
3. GitHub'ı bağla ve **berater/ezber** deposunu seç.
4. Ayarlar:
   - **Production branch:** `main`
   - **Framework preset:** None
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
5. **Save and Deploy**. Birkaç dakika sonra `….pages.dev` adresin hazır olur. Site bu haliyle çalışır, ilerleme o cihazda saklanır.

## 2. Bulut kaydını aç (telefon + bilgisayar aynı veriyi görsün)
1. Sol menüden **Storage & Databases** → **D1 SQL Database** → **Create**. Adı: `ezber`. Tabloyu uygulama kendisi oluşturur.
2. **Workers & Pages** → **ezber** projesi → **Settings** → **Bindings** → **Add** → **D1 database**:
   - Variable name: `DB`
   - D1 database: `ezber`
3. Yine **Settings** → **Variables and Secrets** → **Add**:
   - Type: **Secret**
   - Variable name: `EZBER_SIFRE`
   - Value: kendi belirlediğin uzun bir şifre (en az 12 karakter)
4. **Deployments** sekmesinde son yayının yanındaki **⋯** → **Retry deployment**. Ayarlar ancak yeni yayında geçerli olur.
5. Siteyi aç. Ana sayfada **"Senkron şifreni gir"** kartı çıkar. Şifreyi her cihazda bir kez gir.

## 3. Telefona kur
- **iPhone (Safari):** Paylaş → **Ana Ekrana Ekle**
- **Android (Chrome):** ⋮ → **Uygulamayı yükle** / **Ana ekrana ekle**

## Notlar
- Kod her güncellendiğinde Cloudflare siteyi kendiliğinden yeniden yayınlar.
- Şifreyi değiştirmek için `EZBER_SIFRE`'yi güncelle ve yeniden yayınla. Cihazlar yeni şifreyi ister, veriler kaybolmaz.
- Ayarlar → **Yedeği indir** ile istediğin zaman bütün verinin JSON yedeğini alabilirsin.
