mkdir polifonia &&
cd polifonia &&
curl -fLO https://raw.githubusercontent.com/mswell/polifonia/main/compose.yaml &&

(umask 077 && set -C &&
  secret=$(openssl rand -base64 32) &&
  echo "POLIFONIA_SECRET=$secret" > .env) &&
docker compose up -d --pull always &&
docker compose logs -f polifonia
