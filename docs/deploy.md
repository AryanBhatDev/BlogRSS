# Deploying Rill

From a fresh AWS account to a live site, then day-to-day operation.
`deploy/setup-aws.sh` is an interactive wizard that does the setup steps below
in order, checks each one and can be re-run safely. This page is the same path
in prose, plus everything after it.

## Architecture

```
browser ──https──▶ nginx :443 ─┬─ /api/* ──▶ api :8080 (Go) ──▶ Neon Postgres (pooled)
  (one EC2 t3.small,           └─ /*     ──▶ web :3000 (Next.js) ──▶ api (server-side calls)
   Docker Compose, /opt/blogrss)
```

- One EC2 instance runs three containers from `deploy/docker-compose.prod.yml`:
  `nginx` (TLS, routing, gzip, headers), `web` (Next.js standalone) and `api`
  (Go; it runs the goose migrations, then serves). They share a Docker network
  with the fixed subnet `172.28.0.0/24`.
- The database is [Neon](https://neon.com). The API uses the pooled
  connection; migrations use the direct one. Nothing on the instance holds
  data except the TLS certificate in `/etc/letsencrypt`.
- GitHub Actions builds the images and pushes them to Amazon ECR
  (`blogrss-api`, `blogrss-web`), signing in to AWS through GitHub OIDC, with
  no stored keys. It deploys through AWS Systems Manager (SSM) Run Command, so
  the instance has no SSH port; only 80 and 443 are open.
- certbot on the instance gets and renews the Let's Encrypt certificate
  (webroot through nginx).

## Files

| Path | What it is |
| --- | --- |
| `apps/api/Dockerfile`, `apps/api/docker-entrypoint.sh` | API image: static binary, goose, migrations |
| `apps/web/Dockerfile` | Web image: Next.js `output: "standalone"` |
| `deploy/docker-compose.prod.yml` | The stack; `/opt/blogrss/docker-compose.yml` on the server |
| `deploy/nginx/` | nginx config: `http/` before the certificate exists, `https/` after (`pick-config.envsh` chooses) |
| `deploy/.env.prod.example` | Every production variable |
| `deploy/aws/` | IAM trust and permission policies, the instance role, the ECR lifecycle policy |
| `deploy/bootstrap-server.sh` | One-time server preparation (Docker, certbot, SSM agent) |
| `deploy/ssm-run.sh` | Runs a script on the instance through SSM and waits |
| `deploy/ssm-deploy.sh` | Deploys an image tag (used by CI, and by you to roll back) |
| `deploy/setup-aws.sh` | The setup wizard |
| `.github/workflows/ci.yml`, `deploy.yml` | CI, and build + push + deploy on `master` |

## Environment variables

The server's `/opt/blogrss/.env` (owner root, mode 600). Template:
`deploy/.env.prod.example`.

| Variable | What it is |
| --- | --- |
| `DATABASE_URL` | Neon **pooled** connection string (host contains `-pooler`), with `sslmode=require` and **without** `channel_binding` (the API's driver, lib/pq, sends unknown parameters to the server, which rejects it). The API's connection. |
| `DATABASE_URL_UNPOOLED` | Neon **direct** connection string, for the goose migrations on startup (they need a session; PgBouncer in transaction mode doesn't keep one). goose uses pgx, which understands `channel_binding=require`, so it may stay. If unset, migrations use `DATABASE_URL`. |
| `JWT_SECRET` | Signs access tokens. At least 32 characters: `openssl rand -base64 48`. Changing it signs everyone out. |
| `DOMAIN` | The site's domain, no scheme. nginx's `server_name` and certificate path. |
| `CERTBOT_EMAIL` | Let's Encrypt account email (expiry warnings). Used when issuing the first certificate. |
| `AWS_REGION` | Region of the instance and ECR, e.g. `ap-southeast-1`. |
| `ECR_REGISTRY` | `<account-id>.dkr.ecr.<region>.amazonaws.com`. Image names are `$ECR_REGISTRY/blogrss-{api,web}:$IMAGE_TAG`. |
| `PORT` | The API's port in the network. Keep `8080`: nginx and the healthcheck use it. |
| `TRUSTED_PROXIES` | `172.28.0.0/24`, the compose network. The API believes `X-Forwarded-For` only from these addresses, so its login rate limit sees the real client IP (nginx appends it) and clients can't spoof one. |
| `IMAGE_TAG` | The git commit SHA running. Each deploy rewrites it; set it by hand only to roll back. |

The file is in Docker's env-file format, not shell: Neon's direct string
contains `&`, so `source`-ing it in a shell fails. Read one value with
`grep '^KEY=' .env | cut -d= -f2-` instead.

Set in the compose file, not in `.env`: the web app's `API_ORIGIN`
(`http://api:8080`, also baked in at build time for the `/api` rewrite).
`COOKIE_SECURE`, `ALLOW_PRIVATE_FEEDS` and `FEED_REFRESH_INTERVAL` are for
development only and must stay unset.

GitHub **repository variables** (Settings → Secrets and variables → Actions →
Variables; no secrets are needed):

| Variable | Value |
| --- | --- |
| `AWS_REGION` | e.g. `ap-southeast-1` |
| `AWS_ROLE_ARN` | `arn:aws:iam::<account-id>:role/blogrss-github-deploy` |
| `EC2_INSTANCE_ID` | e.g. `i-0123456789abcdef0` |

## What runs today

| Thing | Value |
| --- | --- |
| Site | https://rss.littlelift.tech (DNS: an `A` record `rss` at Squarespace) |
| Region | `ap-southeast-1` (Singapore), Neon in the same region |
| Instance | t3.small, Amazon Linux 2023, with an Elastic IP |
| ECR | `blogrss-api` and `blogrss-web` |
| Deploy role | `blogrss-github-deploy` |
| Certificate | Let's Encrypt, renewed by `certbot-renew.timer` |

## Setup, step by step

Run `deploy/setup-aws.sh` from a checkout of the repository. It needs the AWS
CLI v2, the GitHub CLI, `jq`, `curl` and `openssl`, and keeps the values it
collects in `deploy/.env.prod` (git-ignored, mode 600). It asks before it
creates anything and never deletes anything. The steps it walks through:

1. **AWS CLI login and region.** Sign in as an administrator (`aws login`,
   `aws configure sso` or an access key), pick a region (`ap-southeast-1` by
   default) and sign in to `gh`.
2. **ECR repositories.** `blogrss-api` and `blogrss-web`, scan on push,
   mutable tags (`latest` is re-pushed each deploy) and a lifecycle policy that
   keeps the 30 newest images.
3. **GitHub OIDC provider.** `token.actions.githubusercontent.com` with the
   audience `sts.amazonaws.com`.
4. **Instance role** `blogrss-ec2` and its instance profile:
   `AmazonSSMManagedInstanceCore` (SSM) and `AmazonEC2ContainerRegistryReadOnly`
   (pull images). See `deploy/aws/ec2-instance-role.json`.
5. **The instance.** A `t3.small` (x86_64), 20 GB encrypted gp3, IMDSv2 only,
   tagged `Name=blogrss`, in the default VPC, from the latest Amazon Linux 2023
   (default) or Ubuntu 24.04 AMI. The security group `blogrss-web` opens 80 and
   443 to the world and nothing else; no SSH. Its default egress rule allows
   the outbound traffic it needs: Neon on 5432, ECR, SSM and Let's Encrypt.
   The wizard waits until the SSM agent reports in.
6. **Elastic IP**, tagged `Name=blogrss`, attached to the instance.
7. **Deploy role** `blogrss-github-deploy` for GitHub Actions. Its trust policy
   (`deploy/aws/github-oidc-trust-policy.json`) accepts only GitHub Actions
   workflows running on `master` of `AryanBhatDev/rill`. GitHub signs
   in with the repository's permanent IDs; for a fork, get yours with
   `gh api repos/<owner>/<repo>/actions/oidc/customization/sub`. Its permissions
   (`deploy/aws/github-deploy-role-policy.json`): push to the two ECR
   repositories, `ssm:SendCommand` on this instance with `AWS-RunShellScript`,
   and `ssm:GetCommandInvocation` (which AWS doesn't scope to a resource).
8. **Neon project.** In the [Neon console](https://console.neon.tech) create a
   project (Postgres 17) in the same AWS region, or the nearest. Click
   **Connect**: with **Connection pooling** on, copy the pooled string
   (`DATABASE_URL`, remove `&channel_binding=require`); with it off, copy the
   direct string (`DATABASE_URL_UNPOOLED`).
9. **DNS.** At your DNS provider create an `A` record for the domain pointing
   at the Elastic IP, and remove other `A`/`AAAA` records for it. The wizard
   waits until it resolves.
10. **GitHub repository variables** `AWS_REGION`, `AWS_ROLE_ARN` and
    `EC2_INSTANCE_ID`, via `gh variable set`.
11. **Prepare the server.** `deploy/bootstrap-server.sh` runs on the instance
    through SSM. On Amazon Linux 2023 or Ubuntu 24.04 it installs Docker with
    the compose plugin, the SSM agent and the AWS CLI if they're missing, and
    certbot; enables certbot's renewal timer with a hook that reloads nginx;
    creates `/opt/blogrss`; and logs in to ECR with the instance role. It is
    idempotent.
12. **Copy the config and `.env`.** Writes `/opt/blogrss/.env` (root, 600),
    `docker-compose.yml` and `nginx/`. A generated `JWT_SECRET` is added if you
    have none. The file travels inside an SSM command, which SSM keeps in the
    account's command history. To avoid that, write it yourself in a shell on
    the instance: `aws ssm start-session --target <instance-id>` (needs the
    [Session Manager plugin](https://docs.aws.amazon.com/systems-manager/latest/userguide/session-manager-working-with-install-plugin.html)),
    then `sudo -i`, `cd /opt/blogrss`, create `.env` from
    `deploy/.env.prod.example` and `chmod 600 .env`.
13. **First deploy.** Merge this work into `master` and push, or run the
    **Deploy** workflow by hand (`gh workflow run deploy.yml --ref master`).
    The site comes up on plain HTTP: nginx serves `nginx/http/` until a
    certificate exists. Signing in doesn't work yet, because session cookies are
    `Secure`.
14. **First certificate.** On the instance:
    `certbot certonly --webroot -w /opt/blogrss/certbot-www -d $DOMAIN --email $CERTBOT_EMAIL --agree-tos --no-eff-email --non-interactive`,
    then `docker compose restart nginx`: nginx finds the certificate and serves
    `nginx/https/` (HTTP redirects to HTTPS, HSTS on). The wizard runs this
    through SSM and finishes with `certbot renew --dry-run`.

## How a deploy happens

1. A push to `master` (or **Run workflow** on Deploy) starts
   `.github/workflows/deploy.yml`.
2. It runs CI first (`ci.yml`: lint, type checks, unit and Go tests, the
   Playwright suite). Nothing ships if CI fails.
3. It assumes `AWS_ROLE_ARN` through OIDC, logs in to ECR, builds both images
   for `linux/amd64` and pushes them tagged with the commit SHA and `latest`.
4. `deploy/ssm-deploy.sh` sends one SSM command to `EC2_INSTANCE_ID` and waits
   for it. On the instance it:
   - writes this commit's `docker-compose.yml` and `nginx/` into `/opt/blogrss`;
   - logs in to ECR and pulls the new tag (if the pull fails, nothing changes);
   - sets `IMAGE_TAG` in `.env` and runs `docker compose up -d --wait`.
     The API container migrates the database (`goose up` on
     `DATABASE_URL_UNPOOLED`) before it serves;
   - if any container isn't healthy within 5 minutes, it puts the previous
     `IMAGE_TAG` back, starts that again and fails the job;
   - restarts nginx if its config changed, and prunes unused images older than
     a week.
5. The job fails if the command fails, and its log shows the command's output.

A deploy takes about 35–40 minutes, nearly all of it CI: the Playwright suite
runs on one worker for about 25 minutes. Deploys don't overlap (`concurrency: deploy`). The API and web containers are
replaced in place, so a deploy has a few seconds of downtime.

## Rollback

Every deployed commit has an image tagged with its SHA (ECR keeps the newest
30). To go back, deploy an older SHA from your machine with the AWS CLI signed
in as an administrator:

```sh
AWS_REGION=ap-southeast-1 deploy/ssm-deploy.sh <instance-id> <account-id>.dkr.ecr.ap-southeast-1.amazonaws.com <older-commit-sha>
```

The script ships the compose and nginx config from your checkout, so check out
that commit (or one with the same `deploy/` folder) first. The next push to
`master` deploys the new head again. Migrations are not rolled back: goose
migrations only go forward here, so an older API must work with the newer
schema, or you restore the database (below).

To see what's running: `deploy/ssm-run.sh <instance-id> - <<< 'grep IMAGE_TAG /opt/blogrss/.env; docker compose -f /opt/blogrss/docker-compose.yml ps'`.

## Backups and restore

Neon keeps the database's history, so there is no `pg_dump` on the instance.

- **Point-in-time restore.** Neon keeps a restore window (by default 1 day on
  the Free plan, longer on paid plans; set it under Project settings → Instant
  restore). To undo a bad migration or a deletion: in the Neon console open
  the project → **Backup & Restore** (Instant restore), pick the `main` branch
  and a time before the problem, then **Restore**. Neon keeps the state it
  replaced as a backup branch, so a restore can itself be undone. The
  connection strings don't change, so the app needs no redeploy; restart the
  API so its connections start fresh (`docker compose restart api`).
- **Look before restoring.** Create a branch from a past point in time
  (Branches → New branch → *from a point in time*), connect to it with `psql`
  and check the data. Then restore `main`, or copy rows across.
- **Optional offsite copy.** For a copy outside Neon, run `pg_dump` against
  the **direct** connection string from any machine, e.g.
  `pg_dump "$DATABASE_URL_UNPOOLED" -Fc -f blogrss-$(date +%F).dump`, and keep
  the file somewhere safe (an S3 bucket with a lifecycle rule, say). Restore
  it with `pg_restore --clean --no-owner -d "$DATABASE_URL_UNPOOLED" blogrss-<date>.dump`.

## Viewing logs

Open a shell on the instance (`aws ssm start-session --target <instance-id>`,
then `sudo -i` and `cd /opt/blogrss`), or send one command with
`deploy/ssm-run.sh <instance-id> -` and the script on stdin.

```sh
docker compose ps                        # state and health of each container
docker compose logs -f --tail 100 api    # the API (goose output comes first)
docker compose logs -f --tail 100 web
docker compose logs -f --tail 100 nginx  # access log: real client IPs
journalctl -u certbot.timer -u certbot-renew.timer   # renewals
```

Logs are capped at 5 files of 10 MB per container.

## Running migrations

Migrations live in `apps/api/sql/schema` and run automatically: the API
container runs `goose up` before it starts, retrying for about 25 seconds while
a Neon compute wakes up from scale-to-zero. To add one, add the next numbered
file there and deploy.

To run goose by hand (status, or a one-off `down`), on the instance:

```sh
cd /opt/blogrss
docker compose run --rm --entrypoint sh api -c 'goose -dir /app/migrations postgres "${DATABASE_URL_UNPOOLED:-$DATABASE_URL}" status'
```

## TLS renewal

certbot's systemd timer (`certbot.timer` on Ubuntu, `certbot-renew.timer` on
Amazon Linux) runs `certbot renew` twice a day. It renews a certificate in its
last 30 days through the same webroot (`/opt/blogrss/certbot-www`, which nginx
serves at `/.well-known/acme-challenge/`), and the hook
`/etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh` reloads nginx. Check
it with `certbot renew --dry-run`.

## Notes

- **Neon scale-to-zero.** A suspended compute takes a moment to wake. The API
  container retries its migrations 5 times, 5 seconds apart, and its
  healthcheck (`/api/v1/ready`) doesn't touch the database, so a slow first
  connection doesn't crash-loop the container. The API's feed scraper queries
  the database every 30 seconds, though, so in practice the compute never
  suspends.
- **Instance size.** `t3.small` is x86_64, and the workflow builds
  `linux/amd64` images. For a Graviton instance (`t4g.small`), change
  `platforms` in `deploy.yml` to `linux/arm64` and the AMI parameter in the
  wizard to the `arm64` one.
- **Content-Security-Policy** isn't set: Next.js inline scripts would need
  nonces. The other security headers are in `deploy/nginx/security-headers.conf`.
