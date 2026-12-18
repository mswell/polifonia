git clone https://github.com/mswell/polifonia.git &&
cd polifonia &&
docker build -t polifonia:local . &&

(umask 077 && set -C &&
  secret=$(openssl rand -base64 32) &&
  echo "POLIFONIA_SECRET=$secret" > .env) &&
docker run -d --name polifonia --env-file .env \
  -p 127.0.0.1:3000:3000 -v polifonia-data:/data \
  --add-host host.docker.internal:host-gateway \
  polifonia:local &&
docker logs -f polifonia
