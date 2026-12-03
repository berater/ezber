#!/usr/bin/env bash
# Hetzner sunucusundan Manzlytics'i kaldırır. VARSAYILAN: yalnız plan yazar. `--apply` uygular.
# Kod GitHub'da kalır; GitHub Release arşivleri etkilenmez. Sunucuda yalnız yerel kopya/çalışan servis silinir.
set -uo pipefail
APPLY=false; [ "${1:-}" = "--apply" ] && APPLY=true
[ "$(id -u)" -eq 0 ] || { echo "root gerekli" >&2; exit 1; }

run() { if $APPLY; then echo "[uygula] $*"; "$@" || echo "  (atlandı/hata: $?)"; else echo "[plan]   $*"; fi; }

echo "== bulunanlar =="
systemctl list-units --all --no-legend 'manzlytics*' 2>/dev/null
docker ps -a --format '{{.Names}} {{.Image}}' 2>/dev/null | grep -i -E 'manzlytics|clickhouse'
ls -d /etc/manzlytics /var/lib/manzlytics /var/log/manzlytics /home/manzlytics /root/manzlytics /opt/manzlytics 2>/dev/null
id manzlytics 2>/dev/null
echo "== yerel kopyada gönderilmemiş iş var mı? =="
for d in /root/manzlytics /home/manzlytics/manzlytics /opt/manzlytics; do
  [ -d "$d/.git" ] && { echo "$d:"; git -C "$d" status -sb | head -5; git -C "$d" log origin/main..HEAD --oneline 2>/dev/null | head; }
done
$APPLY || echo "-- (yukarıda gönderilmemiş commit/değişiklik görürsen önce push et) --"
echo "== plan =="

for u in $(systemctl list-unit-files --no-legend 'manzlytics*' 2>/dev/null | awk '{print $1}'); do
  run systemctl disable --now "$u"
done
run rm -f /etc/systemd/system/manzlytics-*.service /etc/systemd/system/manzlytics-*.timer
run systemctl daemon-reload

# ClickHouse konteynerleri ve manzlytics'e ait birimler
for c in $(docker ps -a --format '{{.Names}}' 2>/dev/null | grep -i -E 'manzlytics|clickhouse'); do
  run docker rm -f "$c"
done
for v in $(docker volume ls -q 2>/dev/null | grep -i -E 'manzlytics|clickhouse'); do
  run docker volume rm "$v"
done

run rm -rf /etc/manzlytics /var/lib/manzlytics /var/log/manzlytics /opt/manzlytics /root/manzlytics
if id manzlytics >/dev/null 2>&1; then
  run pkill -u manzlytics
  run userdel -r manzlytics
fi
echo "Not: healthchecks.io'daki manzlytics kontrolünü ve GitHub'daki sunucu PAT/deploy anahtarını elle sil/iptal et."
$APPLY || echo "Uygulamak için: bash $0 --apply"
