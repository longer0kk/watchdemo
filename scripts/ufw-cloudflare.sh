#!/usr/bin/env bash
# =====================================================================
# UFW: разрешить доступ к порту ТОЛЬКО с IP Cloudflare.
# Прямые подключения с остальных IP блокируются.
#
# Использование:  sudo ./ufw-cloudflare.sh <порт>
# Пример:         sudo ./ufw-cloudflare.sh 2053
#
# ВАЖНО: Cloudflare проксирует только порты:
#   HTTP :  80, 8080, 8880, 2052, 2082, 2086, 2095
#   HTTPS:  443, 2053, 2083, 2087, 2096, 8443
# Порт 8083 Cloudflare НЕ проксирует — выберите порт из списка выше.
# =====================================================================
set -euo pipefail

PORT="${1:-8083}"
COMMENT="cf-$PORT"

[ "$(id -u)" -eq 0 ] || { echo "Запусти через sudo"; exit 1; }
command -v ufw >/dev/null || { echo "ufw не установлен: apt install ufw"; exit 1; }

echo "==> Получаю актуальные диапазоны Cloudflare..."
CF_V4=$(curl -fsS --max-time 15 https://www.cloudflare.com/ips-v4) || { echo "Не удалось получить список IPv4"; exit 1; }
CF_V6=$(curl -fsS --max-time 15 https://www.cloudflare.com/ips-v6 || true)
echo "    IPv4-диапазонов: $(echo "$CF_V4" | grep -c . ), IPv6-диапазонов: $(echo "$CF_V6" | grep -c . || echo 0)"

echo "==> Удаляю старые правила для порта $PORT (в обратном порядке)..."
mapfile -t NUMS < <(ufw status numbered | grep -E "(^|[^0-9])$PORT([^0-9]|$)" | tac | sed -E 's/^\[ *([0-9]+)\].*/\1/')
for n in "${NUMS[@]}"; do
  echo "y" | ufw delete "$n" >/dev/null 2>&1 || true
done
echo "    Удалено правил: ${#NUMS[@]}"

echo "==> Разрешаю только Cloudflare (IPv4)..."
while read -r ip; do
  [ -n "$ip" ] || continue
  ufw allow proto tcp from "$ip" to any port "$PORT" comment "$COMMENT" >/dev/null
done <<< "$CF_V4"

if [ -n "${CF_V6:-}" ]; then
  echo "==> Разрешаю только Cloudflare (IPv6)..."
  while read -r ip; do
    [ -n "$ip" ] || continue
    ufw allow proto tcp from "$ip" to any port "$PORT" comment "$COMMENT" >/dev/null
  done <<< "$CF_V6"
fi

echo "==> Запрещаю всем остальным..."
ufw deny proto tcp from any to any port "$PORT" comment "no-direct-$PORT" >/dev/null

ufw --force enable >/dev/null 2>&1 || true

echo "==> Готово. Действующие правила для порта $PORT:"
ufw status | grep -F "$PORT/" | sed 's/^/    /'
echo
echo "Проверь: сайт открывается через домен (через Cloudflare), а прямой IP:$PORT — не отвечает."
