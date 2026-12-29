#!/usr/bin/env bash
# =====================================================================
# UFW + DOCKER: контейнерные порты защищаются не через обычный ufw allow
# (Docker пишет свои iptables-правила мимо UFW!), а через цепочку
# DOCKER-USER в /etc/ufw/after.rules.
#
# Скрипт разрешает доступ к публикуемому порту контейнера только с IP
# Cloudflare, остальным — DROP. Правила идемпотентны: повторный запуск
# обновляет блок между маркерами BEGIN/END.
#
# Использование:  sudo ./ufw-docker-cloudflare.sh <порт>
# Пример:         sudo ./ufw-docker-cloudflare.sh 2053
#
# Требования: ufw установлен и включен (ufw enable), Docker уже запущен
# хотя бы раз (цепочка DOCKER-USER существует — скрипт также создает её сам).
# =====================================================================
set -euo pipefail

PORT="${1:-8083}"
AFTER_RULES="/etc/ufw/after.rules"
MARK_BEGIN="# BEGIN WATCHDEMO-DOCKER-CF"
MARK_END="# END WATCHDEMO-DOCKER-CF"

[ "$(id -u)" -eq 0 ] || { echo "Запусти через sudo"; exit 1; }
[ -f "$AFTER_RULES" ] || { echo "$AFTER_RULES не найден (ufw установлен?)"; exit 1; }
command -v ufw >/dev/null || { echo "ufw не установлен"; exit 1; }

echo "==> Получаю диапазоны Cloudflare (IPv4)..."
CF_V4=$(curl -fsS --max-time 15 https://www.cloudflare.com/ips-v4) || { echo "Не удалось получить список"; exit 1; }

echo "==> Генерирую блок DOCKER-USER для порта $PORT..."
BLOCK="$MARK_BEGIN
*filter
:DOCKER-USER - [0:0]
# установленные соединения и локальные сети — всегда разрешены
-A DOCKER-USER -m conntrack --ctstate RELATED,ESTABLISHED -j ACCEPT
-A DOCKER-USER -s 10.0.0.0/8 -j RETURN
-A DOCKER-USER -s 172.16.0.0/12 -j RETURN
-A DOCKER-USER -s 192.168.0.0/16 -j RETURN
-A DOCKER-USER -s 127.0.0.0/8 -j RETURN
# Cloudflare -> контейнер (порт публикации на хосте)"
while read -r ip; do
  [ -n "$ip" ] || continue
  BLOCK+="
-A DOCKER-USER -p tcp -m conntrack --ctorigdstport $PORT -s $ip -j ACCEPT"
done <<< "$CF_V4"
BLOCK+="
# всем остальным прямой доступ к порту закрыт
-A DOCKER-USER -p tcp -m conntrack --ctorigdstport $PORT -j DROP
-A DOCKER-USER -j RETURN
COMMIT
$MARK_END"

echo "==> Обновляю $AFTER_RULES (идемпотентно)..."
sed -i "/^$MARK_BEGIN$/,/^$MARK_END$/d" "$AFTER_RULES"
printf '\n%s\n' "$BLOCK" >> "$AFTER_RULES"

echo "==> Применяю (ufw reload)..."
ufw reload

echo "==> Правила цепочки DOCKER-USER для порта $PORT:"
iptables -S DOCKER-USER 2>/dev/null | grep "$PORT" | sed 's/^/    /' || echo "    (цепочка появится после перезапуска Docker, если его ещё ни разу не запускали)"
echo
echo "Готово. Теперь контейнерный порт $PORT отвечает только на трафик через Cloudflare (IPv4)."
echo "Не забудь: Cloudflare не проксирует порт 8083 — используй 2053/2083/2087/2096/8443 (HTTPS) или 8080/8880/2052/2082/2086/2095 (HTTP)."
