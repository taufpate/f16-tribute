#!/bin/sh
# Compila «F-16 Desktop.app» en desktop/build a partir del sitio exportado. Requiere las herramientas de línea de comandos de Xcode.
set -e
cd "$(dirname "$0")/.."
[ -f out/escritorio/index.html ] || npm run build
A="desktop/build/F-16 Desktop.app/Contents"; rm -rf "desktop/build"; mkdir -p "$A/MacOS" "$A/Resources/site/en"
for d in _next models liveries env escritorio en/desktop; do [ -e "out/$d" ] && cp -R "out/$d" "$A/Resources/site/$d"; done
cat > "$A/Info.plist" <<P
<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>CFBundleIdentifier</key><string>local.f16.desktop</string><key>CFBundleName</key><string>F-16 Desktop</string><key>CFBundleExecutable</key><string>f16</string><key>CFBundlePackageType</key><string>APPL</string><key>CFBundleShortVersionString</key><string>1.0</string><key>LSMinimumSystemVersion</key><string>13.3</string><key>LSUIElement</key><true/><key>NSHighResolutionCapable</key><true/></dict></plist>
P
swiftc -O -swift-version 5 -o "$A/MacOS/f16" desktop/main.swift
codesign --force --sign - "desktop/build/F-16 Desktop.app"
echo "Listo: desktop/build/F-16 Desktop.app"
