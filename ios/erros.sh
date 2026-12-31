#!/bin/bash
# Falha se a tela do app disse algum erro. Uso: ios/erros.sh pasta
# "Script error." sozinho é o iPhone escondendo o motivo: o erro que a página consegue explicar chega com o texto dele. Esse aparece no resultado, mas não derruba.
set -uo pipefail
L=$(grep 'GDM tela erro' "$1/log.txt" || true); [ -n "$L" ] || exit 0
echo "$L" | cut -c1-500; R=$(echo "$L" | grep -v 'GDM tela erro: Script error\.' || true); [ -z "$R" ] || { echo "ERRO NA TELA"; exit 1; }
