#!/bin/bash
# Abre uma tela e espera ela desenhar. Uso: ios/abre.sh pasta "argumentos" [segundos a mais]
set -euo pipefail
P=$1; . "$P/.id"; conta() { grep -c 'GDM tela desenhada' "$P/log.txt" || true; }; n=$(conta)
xcrun simctl terminate "$ID" br.gdm.pulse 2>/dev/null || true; xcrun simctl launch "$ID" br.gdm.pulse $2 >/dev/null
# O primeiro abrir numa máquina fria pode levar mais de um minuto.
for _ in $(seq 1 150); do [ "$(conta)" -gt "$n" ] && break; sleep 1; done
[ "$(conta)" -gt "$n" ] || { echo "SEM TELA: $2"; echo "$2" >> "$P/sem-tela.txt"; }
sleep "${3:-3}"
