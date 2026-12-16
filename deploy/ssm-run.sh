#!/usr/bin/env bash
# Runs a shell script on the BlogRSS instance through AWS SSM Run Command
# (as root, under /bin/sh), waits for it, prints its output and exits non-zero
# if it failed. No SSH needed.
#
#   deploy/ssm-run.sh <instance-id> <script-file>     (or - for stdin)
#
# Needs the AWS CLI with ssm:SendCommand on the instance, jq, and AWS_REGION
# (or a configured default region). SSM keeps a command's text in its
# history, so don't put secrets in it unless you accept that.
set -euo pipefail

if [[ $# -ne 2 ]]; then
  echo "usage: $0 <instance-id> <script-file|->" >&2
  exit 2
fi
instance=$1
script=$(cat -- "$2")
region=${AWS_REGION:-$(aws configure get region || true)}
[[ $instance =~ ^i-[0-9a-f]+$ ]] || { echo "not an instance ID: $instance" >&2; exit 2; }
[[ -n $region ]] || { echo "set AWS_REGION" >&2; exit 2; }

params=$(jq -n --arg script "$script" '{commands: [$script], executionTimeout: ["1800"]}')
command_id=$(aws ssm send-command \
  --region "$region" \
  --instance-ids "$instance" \
  --document-name AWS-RunShellScript \
  --comment "${SSM_COMMENT:-BlogRSS}" \
  --parameters "$params" \
  --query Command.CommandId --output text)
echo "SSM command $command_id on $instance"

status=Pending
for _ in $(seq 1 360); do
  sleep 5
  status=$(aws ssm get-command-invocation --region "$region" \
    --command-id "$command_id" --instance-id "$instance" \
    --query Status --output text 2>/dev/null || echo Pending)
  case $status in
    Success | Failed | Cancelled | TimedOut | Undeliverable | Terminated) break ;;
  esac
done

aws ssm get-command-invocation --region "$region" \
  --command-id "$command_id" --instance-id "$instance" \
  --query '[StandardOutputContent, StandardErrorContent]' --output text || true

echo "Status: $status"
[[ $status == Success ]]
