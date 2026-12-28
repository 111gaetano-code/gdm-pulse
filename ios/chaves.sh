#!/bin/bash
# Lê as chaves guardadas no GitHub, esconde tudo do registro e confere com a Apple.
set -euo pipefail
erro() { echo "::error::$1"; exit 1; }
# CHAVE = uma linha "equipe id-da-chave issuer" seguida do texto do arquivo .p8 (a página chave.html monta assim).
[[ "${CHAVE:-}" == *-----BEGIN* ]] || erro "Falta guardar CHAVE no GitHub, com o texto copiado da página."
IDS="${CHAVE%%-----BEGIN*}"; P8="-----BEGIN${CHAVE#*-----BEGIN}"
read -r TIME ASC_KEY_ID ASC_ISSUER_ID RESTO <<< "$(printf '%s' "$IDS" | tr '\r\n\t,;' '     ')"
[[ "$TIME" =~ ^[A-Z0-9]{10}$ && "$ASC_KEY_ID" =~ ^[A-Z0-9]{10}$ && "$ASC_ISSUER_ID" =~ ^[0-9a-f-]{36}$ && -z "$RESTO" ]] || erro "A primeira linha da CHAVE não está no formato: equipe, id da chave, issuer."
for v in "$TIME" "$ASC_KEY_ID" "$ASC_ISSUER_ID"; do echo "::add-mask::$v"; done
[[ "$P8" == *"BEGIN PRIVATE KEY"* && "$P8" == *"END PRIVATE KEY"* ]] || erro "A CHAVE precisa do texto inteiro do arquivo, com as linhas BEGIN e END."
umask 077
# Refaz as quebras de linha, caso o celular tenha juntado tudo numa linha só.
C=$(printf '%s' "$P8" | tr -d '\r\n\t ' | sed -E 's/-+BEGINPRIVATEKEY-+//; s/-+ENDPRIVATEKEY-+//')
{ echo "-----BEGIN PRIVATE KEY-----"; printf '%s\n' "$C" | fold -w 64; echo "-----END PRIVATE KEY-----"; } > "$RUNNER_TEMP/chave.p8"
{ echo "TIME=$TIME"; echo "ASC_KEY_ID=$ASC_KEY_ID"; echo "ASC_ISSUER_ID=$ASC_ISSUER_ID"; } >> "$GITHUB_ENV"
export ASC_KEY_ID ASC_ISSUER_ID ASC_KEY_FILE="$RUNNER_TEMP/chave.p8"
[ -n "${SO_LER:-}" ] || node "$(dirname "$0")/apple.mjs"
