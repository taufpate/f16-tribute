#!/bin/sh
# Compila y sube el sitio a la Raspberry. Uso: deploy/publicar.sh https://dominio [usuario@host]
set -e
cd "$(dirname "$0")/.."; URL="${1:?Falta el dominio, por ejemplo https://f16.ejemplo.com}"; HOST="${2:-$(cat deploy/.destino 2>/dev/null || true)}"; [ -n "$HOST" ] || { echo "Falta el servidor: pásalo como segundo argumento o escríbelo en deploy/.destino" >&2; exit 1; }
SITE_URL="$URL" npm run build
find out -name '*.gz' -delete; find out -type f \( -name '*.html' -o -name '*.js' -o -name '*.css' -o -name '*.txt' -o -name '*.svg' -o -name '*.xml' -o -name '*.glb' -o -name '*.hdr' -o -name '*.bin' \) -exec gzip -9nk {} +
ssh "$HOST" 'mkdir -p ~/f16/site ~/.config/systemd/user'
rsync -a --delete out/ "$HOST:f16/site/"
rsync -a deploy/serve.py "$HOST:f16/serve.py"; rsync -a deploy/f16.service "$HOST:.config/systemd/user/f16.service"
ssh "$HOST" 'systemctl --user daemon-reload && systemctl --user enable f16 2>/dev/null; systemctl --user restart f16; sleep 1; curl -s -o /dev/null -w "Raspberry responde %{http_code}\n" http://127.0.0.1:8416/'
