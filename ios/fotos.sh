#!/bin/bash
# Abre o app no simulador, com a pulseira simulada, e guarda as fotos. Uso: ios/fotos.sh duo|comum app pasta [versão do iOS]
set -euo pipefail
TIPO=$1; APP=$2; P=$3; V=${4:-}; B=br.gdm.pulse; mkdir -p "$P"
read -r ID NOME <<< "$(xcrun simctl list devices available -j | TIPO=$TIPO V=$V python3 -c "
import json,sys,os,re
d=json.load(sys.stdin)['devices']; duo=os.environ['TIPO']=='duo'; v=os.environ['V']; l=[]
for k,a in d.items():
    m=re.search(r'iOS-(\d+)-(\d+)',k)
    if not m or (v and v!='.'.join(m.groups())) or int(m[2])>2: continue
    for x in a:
        n=x['name']
        if (n=='iPhone Duo') if duo else (n in ('iPhone 18 Pro','iPhone 17')): l.append(((int(m[1]),int(m[2])),n,x['udid']))
l.sort(); print(l[-1][2],l[-1][1],l[-1][0])")"
# A noite de mentira acaba de manhã, e antes das 4h o app ainda não fecha noite nenhuma. Por isso a máquina finge que são 10h, qualquer que seja a hora em que isto roda.
H=$(( (10 - 10#$(date -u +%H) + 36) % 24 - 12 )); Z=Etc/GMT$([ $H -le 0 ] && echo "+$((-H))" || echo "-$H"); if [ -n "${CI:-}" ]; then sudo ln -sf "$(readlink /etc/localtime | sed 's|/zoneinfo/.*|/zoneinfo/|')$Z" /etc/localtime || echo "sem acertar o relógio"; fi; echo "Relógio: $(date)"
echo "Simulador: $NOME $ID"; echo "ID=$ID" > "$P/.id"
xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" -b; xcrun simctl ui "$ID" appearance dark; xcrun simctl install "$ID" "$APP"
(xcrun simctl spawn "$ID" log stream --style compact --predicate 'process == "GDMPulse" AND eventMessage CONTAINS "GDM "' > "$P/log.txt" &) ; sleep 3
