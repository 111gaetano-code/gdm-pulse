#!/bin/bash
# Prova o despertador com o AlarmKit de verdade no simulador: primeiro o dedo (ligar, permitir, travar, tocar, parar), depois as contas do motor. Uso: ios/toque.sh pasta-das-fotos
set -euo pipefail
P=$1; . "$P/.id"; rm -rf /tmp/toque; mkdir -p /tmp/toque; ( cd ios/Toque && xcodegen generate -q )
# A primeira abertura de cada app numa máquina fria leva minutos: esquenta antes.
ios/abre.sh "$P" "-simular -aba puls" 10; xcrun simctl launch "$ID" com.apple.Preferences >/dev/null; sleep 40; xcrun simctl terminate "$ID" com.apple.Preferences || true
R=0; xcodebuild test -project ios/Toque/Toque.xcodeproj -scheme Toque -destination "id=$ID" -derivedDataPath ios/toque-dd CODE_SIGNING_ALLOWED=NO > /tmp/toque/xcodebuild.log 2>&1 || R=$?
grep -E 'TOQUE |error:|Test Case|\*\* TEST' /tmp/toque/xcodebuild.log | cut -c1-300 | tail -40; mkdir -p "$P/toque"; cp /tmp/toque/* "$P/toque/"; [ $R = 0 ]
ios/abre.sh "$P" "-simular -provar-despertador -aba despertador" 5
for _ in $(seq 1 120); do grep -qE 'prova despertador: (PASSOU|FALHOU)' "$P/log.txt" && break; sleep 1; grep -q 'TOCANDO' "$P/log.txt" && [ ! -f "$P/toque/8-motor.png" ] && xcrun simctl io "$ID" screenshot "$P/toque/8-motor.png" >/dev/null 2>&1; done
grep -E 'prova despertador|despertador:|erro no motor' "$P/log.txt" | cut -c1-240; grep -q 'prova despertador: PASSOU' "$P/log.txt"
