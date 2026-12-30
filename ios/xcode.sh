#!/bin/bash
# Escolhe o Xcode com o SDK do iPhone Duo: 27.2 se a máquina tiver, senão 27.1. Com SDK mais velho o app abre em tamanho de iPhone comum.
set -euo pipefail
X=$(ls -d /Applications/Xcode_27.2*.app /Applications/Xcode_27.1*.app 2>/dev/null | grep -vi -E 'beta|candidate' | sort -rV | head -1 || true)
[ -n "$X" ] || { echo "::error::Esta máquina não tem Xcode 27.1 nem 27.2"; ls /Applications | grep -i xcode; exit 1; }
sudo xcode-select -s "$X/Contents/Developer"; xcodebuild -version; uname -m; xcrun --sdk iphoneos --show-sdk-version
