#!/usr/bin/env bash
# Deploys one image tag to the BlogRSS instance through AWS SSM Run Command.
# The deploy workflow runs it after pushing the images; run it yourself to
# roll back to an older tag (a git commit SHA that was deployed before).
#
#   deploy/ssm-deploy.sh <instance-id> <ecr-registry> <image-tag>
#
# On the instance it writes this checkout's docker-compose.prod.yml and
# nginx/ into /opt/blogrss, logs in to ECR, sets IMAGE_TAG in .env, pulls,
# restarts and waits until every container is healthy. If they aren't, it
# puts the previous tag back and fails.
set -euo pipefail

if [[ $# -ne 3 ]]; then
  echo "usage: $0 <instance-id> <ecr-registry> <image-tag>" >&2
  exit 2
fi
instance=$1
registry=$2
tag=$3
region=${AWS_REGION:-$(aws configure get region || true)}
[[ $registry =~ ^[0-9]{12}\.dkr\.ecr\.[a-z0-9-]+\.amazonaws\.com$ ]] || { echo "not an ECR registry: $registry" >&2; exit 2; }
[[ $tag =~ ^[A-Za-z0-9._-]+$ ]] || { echo "not an image tag: $tag" >&2; exit 2; }
[[ -n $region ]] || { echo "set AWS_REGION" >&2; exit 2; }

here=$(cd "$(dirname "$0")" && pwd)
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
cp "$here/docker-compose.prod.yml" "$stage/docker-compose.yml"
cp -R "$here/nginx" "$stage/nginx"
config=$(COPYFILE_DISABLE=1 tar -C "$stage" -czf - docker-compose.yml nginx | base64 | tr -d '\n')

cat > "$stage/remote.sh" <<REMOTE
set -eu
cd /opt/blogrss
test -f .env || { echo "/opt/blogrss/.env is missing (see deploy/.env.prod.example)" >&2; exit 1; }
before=\$(cat docker-compose.yml nginx/*.conf nginx/*.envsh nginx/*/*.template 2>/dev/null | sha256sum)
echo "$config" | base64 -d | tar -xzf - --no-same-owner
after=\$(cat docker-compose.yml nginx/*.conf nginx/*.envsh nginx/*/*.template | sha256sum)
aws ecr get-login-password --region $region | docker login --username AWS --password-stdin $registry
set_tag() {
  if grep -q '^IMAGE_TAG=' .env; then sed -i "s/^IMAGE_TAG=.*/IMAGE_TAG=\$1/" .env; else echo "IMAGE_TAG=\$1" >> .env; fi
}
previous=\$(sed -n 's/^IMAGE_TAG=//p' .env)
# Pull first: if the tag doesn't exist, .env and the running stack stay as they are.
IMAGE_TAG=$tag docker compose pull --quiet
set_tag $tag
if ! docker compose up -d --wait --wait-timeout 300 --remove-orphans; then
  echo "Deploy of $tag is unhealthy; going back to \$previous" >&2
  docker compose logs --tail 50 api web nginx >&2 || true
  set_tag "\$previous"
  docker compose up -d --wait --wait-timeout 300 || true
  exit 1
fi
# nginx renders its template only when it starts.
if [ "\$before" != "\$after" ]; then
  echo "nginx config changed; restarting nginx"
  docker compose restart nginx
fi
docker compose ps
# Unused images older than a week; rolling back past that pulls again.
docker image prune -af --filter until=168h > /dev/null
echo "Deployed $tag"
REMOTE

SSM_COMMENT="BlogRSS deploy $tag" "$here/ssm-run.sh" "$instance" "$stage/remote.sh"
