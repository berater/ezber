#!/usr/bin/env bash
# SALT OKUNUR sunucu envanteri: hiçbir şeyi değiştirmez/silmez. Çıktıyı sohbete yapıştır.
# Çalıştır: sudo bash deploy/server-envanter.sh
# Çıktıda şifre/token olmaması için ortam değişkenleri ve dosya içerikleri yazılmaz; yalnız adlar.
sec() { echo; echo "=== $* ==="; }
sec "sistem";            . /etc/os-release; echo "$PRETTY_NAME"; uname -m; uptime -p
sec "disk";              df -h / | tail -1; echo; timeout 90 du -xsh /var/lib/docker /var/lib/clickhouse /var/lib/manzlytics /opt/* /home/* /root /srv/* 2>/dev/null | sort -rh | head -15
sec "bellek";            free -h | head -2
sec "açık portlar";      ss -tulnH 2>/dev/null | awk '{print $1, $5}' | sort -u
sec "çalışan servisler"; systemctl list-units --type=service --state=running --no-legend | awk '{print $1}'
sec "zamanlayıcılar";    systemctl list-timers --all --no-legend | awk '{print $NF, $(NF-1)}' | head -20
sec "docker";            docker ps -a --format '{{.Names}}\t{{.Image}}\t{{.Status}}' 2>&1 | head -20; docker volume ls -q 2>/dev/null | head -20
sec "kullanıcılar";      awk -F: '$3>=1000 && $1!="nobody"{print $1, $6}' /etc/passwd
sec "ssh anahtarları (yalnız sayı)"; for h in /root /home/*; do [ -f $h/.ssh/authorized_keys ] && echo "$h: $(grep -c . $h/.ssh/authorized_keys) anahtar"; done
sec "cron";              for u in $(cut -d: -f1 /etc/passwd); do crontab -l -u $u 2>/dev/null | grep -v '^#' | sed "s/^/$u: /"; done; ls /etc/cron.d 2>/dev/null
sec "web sunucusu";      ls /etc/caddy /etc/nginx/sites-enabled /etc/apache2/sites-enabled 2>/dev/null
sec "güvenlik duvarı";   ufw status 2>/dev/null | head -12
sec "git klonları";      find / -maxdepth 4 -name .git -type d -not -path '*/node_modules/*' 2>/dev/null | sed 's#/.git##' | while read d; do echo "$d  $(git -C $d remote get-url origin 2>/dev/null | sed 's#//[^@/]*@#//#')"; done
sec "bekleyen güncelleme"; apt list --upgradable 2>/dev/null | tail -n +2 | wc -l
