#!/bin/sh
# JELLYFIN_URL, np. http://192.168.0.10:8096: strona sama przekazuje ruch do Jellyfina i nie pyta o adres.
# Bez tej zmiennej każdy wpisuje adres serwera przy logowaniu.
set -eu
rm -f /etc/nginx/jellyfin.inc
url="${JELLYFIN_URL:-}"
url="${url%/}"
if [ -z "$url" ]; then
  echo '{ "server": "" }' > /usr/share/nginx/html/config.json
  exit 0
fi
case "$url" in
  *[!A-Za-z0-9.:/_~%-]*) echo "JELLYFIN_URL ma niedozwolone znaki" >&2; exit 1 ;;
  http://*|https://*) ;;
  *) echo "JELLYFIN_URL musi zaczynać się od http:// albo https://" >&2; exit 1 ;;
esac
echo '{ "server": "/jf" }' > /usr/share/nginx/html/config.json
cat > /etc/nginx/jellyfin.inc <<EOF
location /jf/ {
  proxy_pass $url/;
  proxy_http_version 1.1;
  proxy_ssl_server_name on;
  proxy_set_header Host \$proxy_host;
  proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
  proxy_set_header X-Forwarded-Proto \$scheme;
  proxy_set_header Upgrade \$http_upgrade;
  proxy_set_header Connection \$connection_upgrade;
  # Film idzie prosto do widza, bez zapisywania na dysku kontenera.
  proxy_buffering off;
  proxy_read_timeout 10m;
  client_max_body_size 20m;
}
EOF
