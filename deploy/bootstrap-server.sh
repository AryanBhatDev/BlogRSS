#!/usr/bin/env bash
# Prepares a fresh EC2 instance (Amazon Linux 2023 or Ubuntu 24.04) to run
# BlogRSS. Safe to run again: every step checks before it changes anything.
#
#   sudo bash bootstrap-server.sh <aws-region> <ecr-registry>
#
# e.g. sudo bash bootstrap-server.sh ap-southeast-1 123456789012.dkr.ecr.ap-southeast-1.amazonaws.com
#
# Installs Docker with the compose plugin, the SSM agent if it's missing, the
# AWS CLI if it's missing, and certbot; creates /opt/blogrss; logs in to ECR
# through the instance role; and turns on certbot's renewal timer with a hook
# that reloads nginx. The database is Neon, so nothing here backs data up.
set -euo pipefail

COMPOSE_VERSION=v5.8.1
APP_DIR=/opt/blogrss

if [[ $# -ne 2 ]]; then
  echo "usage: sudo bash $0 <aws-region> <ecr-registry>" >&2
  exit 2
fi
region=$1
registry=$2
[[ $EUID -eq 0 ]] || { echo "run as root (sudo)" >&2; exit 1; }

log() { printf '\n==> %s\n' "$*"; }

# shellcheck source=/dev/null
. /etc/os-release
case "$ID" in
  amzn) os=al2023 ;;
  ubuntu) os=ubuntu ;;
  *) echo "unsupported OS: $ID (use Amazon Linux 2023 or Ubuntu 24.04)" >&2; exit 1 ;;
esac
log "OS: $PRETTY_NAME"

if [[ $os == ubuntu ]]; then
  export DEBIAN_FRONTEND=noninteractive
  apt_updated=false
  apt_install() {
    if [[ $apt_updated == false ]]; then apt-get update -q; apt_updated=true; fi
    apt-get install -y -q "$@"
  }
fi

log "Docker"
if ! command -v docker > /dev/null; then
  if [[ $os == al2023 ]]; then dnf install -y docker; else apt_install docker.io; fi
fi
systemctl enable --now docker

log "Docker Compose plugin"
if ! docker compose version > /dev/null 2>&1; then
  if [[ $os == ubuntu ]]; then
    apt_install docker-compose-v2
  else
    # Amazon Linux 2023 doesn't package the plugin: install Docker's release.
    mkdir -p /usr/local/lib/docker/cli-plugins
    curl -fsSL -o /usr/local/lib/docker/cli-plugins/docker-compose \
      "https://github.com/docker/compose/releases/download/$COMPOSE_VERSION/docker-compose-linux-$(uname -m)"
    chmod 755 /usr/local/lib/docker/cli-plugins/docker-compose
  fi
fi
docker compose version

log "SSM agent"
# Both AMIs ship it (Ubuntu as a snap); install it only if it's missing.
if systemctl list-unit-files amazon-ssm-agent.service > /dev/null 2>&1 \
  || systemctl list-unit-files snap.amazon-ssm-agent.amazon-ssm-agent.service > /dev/null 2>&1; then
  echo "already installed"
elif [[ $os == al2023 ]]; then
  dnf install -y amazon-ssm-agent
  systemctl enable --now amazon-ssm-agent
else
  snap install amazon-ssm-agent --classic
fi

log "AWS CLI"
if ! command -v aws > /dev/null; then
  if [[ $os == al2023 ]]; then dnf install -y awscli-2; else snap install aws-cli --classic; fi
fi
aws --version

log "certbot"
if ! command -v certbot > /dev/null; then
  if [[ $os == al2023 ]]; then dnf install -y certbot; else apt_install certbot; fi
fi
# Renewal: Ubuntu's package enables certbot.timer; Amazon Linux's ships
# certbot-renew.timer disabled. Both run `certbot renew` twice a day, which
# reuses the webroot the first certificate was issued with.
for timer in certbot.timer certbot-renew.timer; do
  if systemctl list-unit-files "$timer" > /dev/null 2>&1; then
    systemctl enable --now "$timer"
    echo "renewal timer: $timer"
  fi
done
# After a renewal, nginx picks up the new certificate.
mkdir -p /etc/letsencrypt/renewal-hooks/deploy
cat > /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh << 'HOOK'
#!/bin/sh
cd /opt/blogrss && docker compose exec -T nginx nginx -s reload
HOOK
chmod 755 /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh

log "$APP_DIR"
mkdir -p "$APP_DIR/nginx" "$APP_DIR/certbot-www"
chmod 755 "$APP_DIR"
if [[ -f $APP_DIR/.env ]]; then
  chown root:root "$APP_DIR/.env"
  chmod 600 "$APP_DIR/.env"
fi

log "ECR login (instance role)"
aws ecr get-login-password --region "$region" \
  | docker login --username AWS --password-stdin "$registry"

log "Done"
