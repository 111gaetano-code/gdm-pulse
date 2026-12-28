#!/bin/bash
# Lê as chaves guardadas no GitHub, esconde tudo do registro e confere com a Apple.
set -euo pipefail
erro() { echo "::error::$1"; exit 1; }
# A chave vem do segredo CHAVE (página chave.html, já com os identificadores na 1ª linha) ou de ASC_KEY_P8.
# Os identificadores também podem vir do pedido de envio; são lidos do arquivo do evento para não saírem no registro.
P8="${CHAVE:-${P8:-}}"
[[ "$P8" == *-----BEGIN* ]] || erro "Não achei a chave no GitHub. Ela precisa estar em ASC_KEY_P8 (ou CHAVE), com a linha BEGIN."
IDS="${P8%%-----BEGIN*}"; P8="-----BEGIN${P8#*-----BEGIN}"
[ -n "${IDS//[[:space:]]/}" ] || IDS=$(node -p 'try{JSON.parse(require("fs").readFileSync(process.env.GITHUB_EVENT_PATH)).inputs.ids||""}catch{""}')
read -r TIME ASC_KEY_ID ASC_ISSUER_ID RESTO <<< "$(printf '%s' "$IDS" | tr '\r\n\t,;' '     ')"
[[ "$TIME" =~ ^[A-Z0-9]{10}$ && "$ASC_KEY_ID" =~ ^[A-Z0-9]{10}$ && "$ASC_ISSUER_ID" =~ ^[0-9a-f-]{36}$ && -z "$RESTO" ]] || erro "Os identificadores não estão no formato: equipe, id da chave, issuer."
for v in "$TIME" "$ASC_KEY_ID" "$ASC_ISSUER_ID"; do echo "::add-mask::$v"; done
[[ "$P8" == *"BEGIN PRIVATE KEY"* && "$P8" == *"END PRIVATE KEY"* ]] || erro "A chave precisa do texto inteiro do arquivo, com as linhas BEGIN e END."
umask 077
# Refaz as quebras de linha, caso o celular tenha juntado tudo numa linha só.
C=$(printf '%s' "$P8" | tr -d '\r\n\t ' | sed -E 's/-+BEGINPRIVATEKEY-+//; s/-+ENDPRIVATEKEY-+//')
{ echo "-----BEGIN PRIVATE KEY-----"; printf '%s\n' "$C" | fold -w 64; echo "-----END PRIVATE KEY-----"; } > "$RUNNER_TEMP/chave.p8"
{ echo "TIME=$TIME"; echo "ASC_KEY_ID=$ASC_KEY_ID"; echo "ASC_ISSUER_ID=$ASC_ISSUER_ID"; } >> "$GITHUB_ENV"
export ASC_KEY_ID ASC_ISSUER_ID ASC_KEY_FILE="$RUNNER_TEMP/chave.p8"
[ -n "${SO_LER:-}" ] || node "$(dirname "$0")/apple.mjs"
