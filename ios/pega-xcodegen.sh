#!/bin/bash
# Baixa o XcodeGen oficial, versão fixa e conferida, sem depender do Homebrew.
set -e; cd "${RUNNER_TEMP:-/tmp}"
curl -fsSL --retry 3 -o xcodegen.zip https://github.com/yonaskolb/XcodeGen/releases/download/2.49.1/xcodegen.zip
echo "85a9fc411a8d0c1679093b9cd56f6cc4d6b360758eb8a0819cc730e10730f63b  xcodegen.zip" | shasum -a 256 -c -
unzip -qo xcodegen.zip; echo "$PWD/xcodegen/bin" >> "$GITHUB_PATH"
