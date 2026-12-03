# Ezber: sunucu kurulumu (Hetzner, manzlytics.com)

Sıra önemli: önce eski Manzlytics kaldırılır, sonra Ezber kurulur.

## 1. Eski Manzlytics'i sunucudan kaldır
Betik varsayılan olarak yalnız ne yapacağını yazar; `--apply` ile uygular.
```bash
sudo bash deploy/remove-manzlytics.sh          # plan
sudo bash deploy/remove-manzlytics.sh --apply  # uygula
```
Kod ve veri GitHub'da kalır (depo ve `archive-*` Release'leri); sunucudan yalnız çalışan kısım ve yerel kopya silinir.

## 2. Ezber'i kur (Debian/Ubuntu)
```bash
sudo apt-get update && sudo apt-get install -y git curl debian-keyring debian-archive-keyring apt-transport-https
# Node 22
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt-get install -y nodejs
# Caddy
sudo apt-get install -y caddy      # (Ubuntu 24.04+/Debian 13); değilse https://caddyserver.com/docs/install

sudo git clone https://github.com/berater/ezber.git /opt/ezber
sudo mkdir -p /var/www && cd /opt/ezber && sudo bash deploy/deploy.sh
sudo cp deploy/Caddyfile /etc/caddy/Caddyfile && sudo systemctl reload caddy
```
Güvenlik duvarı: 80 ve 443 açık olmalı (Hetzner Cloud Firewall + `ufw`).

## 3. DNS (Cloudflare yalnız DNS olarak kalır)
`manzlytics.com` ve `www` için sunucu IP'sine A kaydı. İlk sertifika alınana kadar proxy KAPALI (gri bulut) olsun;
sonra istenirse açılır (SSL modu «Full (strict)»).

## 4. Cloudflare'dan Manzlytics'i kaldır
Panel → Workers & Pages: `manzlytics-web` ve eski `manzlytics` projelerini sil (özel alan adı bağlantısı da gider).
Eski `NEXT_PUBLIC_*` değişkenleri projeyle gider. DNS'te Pages'e işaret eden CNAME'i yenisiyle değiştir.

## Güncelleme
`cd /opt/ezber && sudo bash deploy/deploy.sh`
