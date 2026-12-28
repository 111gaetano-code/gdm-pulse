#!/bin/bash
# Junta a página e os cálculos (que ficam na raiz do repositório) dentro do app.
set -e; cd "$(dirname "$0")"; cp ../core.js web/core.js
python3 - <<'P'
import re
s = open('../index.html', encoding='utf-8').read()
n = re.sub(r'<link rel="stylesheet" href="https://fonts\.googleapis\.com[^>]*>', '<link rel="stylesheet" href="fontes/fontes.css">', s)
assert n != s, 'não achei a fonte na página'
open('web/index.html', 'w', encoding='utf-8').write(n)
P
