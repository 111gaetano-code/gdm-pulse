#!/bin/bash
# Junta a página e os cálculos (que ficam na raiz do repositório) dentro do app.
set -e; cd "$(dirname "$0")"; cp ../core.js web/core.js
cp ../index.html web/index.html; rm -rf web/fontes web/imagens; cp -R ../fontes web/fontes; cp -R ../imagens web/imagens
