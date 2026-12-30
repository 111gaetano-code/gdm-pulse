#!/bin/bash
# O app é compilado sem assinatura, e sem assinatura as permissões (HealthKit) se perdem no caminho. Aqui elas entram no arquivo antes de a Apple assinar.
# Uso: ios/assina.sh poe Caminho/GDMPulse.app   |   ios/assina.sh confere Caminho/GDMPulse.app
set -euo pipefail
E="$(cd "$(dirname "$0")" && pwd)/GDMPulse.entitlements"; A=$2
le() { codesign -d --entitlements - --xml "$A" 2>/dev/null; }
tem() { le | plutil -extract "$(sed 's/\./\\./g' <<< "$1")" raw -o - - 2>/dev/null; }
if [ "$1" = poe ]; then test -s "$E"; codesign --force --sign - --timestamp=none --entitlements "$E" --generate-entitlement-der "$A"; fi
for k in com.apple.developer.healthkit com.apple.developer.healthkit.background-delivery; do [ "$(tem $k)" = true ] || { echo "::error::A permissão $k não está no app"; exit 1; }; echo "permissão no app: $k"; done
