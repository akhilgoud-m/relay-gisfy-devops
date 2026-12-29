#!/usr/bin/env bash
set -euo pipefail
tf(){ terraform -chdir=infra "$@"; }
server=$(tf output -raw server)
worker=$(tf output -raw worker)
private=$(tf output -raw private)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
printf '%s\n' "$SSH_KEY" > "$work/key"
chmod 600 "$work/key"
unset SSH_KEY
# Pin keys from the authenticated EC2 console log. Never trust a network scan.
for i in 0 1; do
  id=$(tf output -json ids | jq -r ".[$i]")
  ip=$server
  if [[ $i == 1 ]]; then ip=$worker; fi
  hostkey=''
  for attempt in {1..30}; do
    hostkey=$(aws ec2 get-console-output --latest --instance-id "$id" --query Output --output text | awk '/BEGIN SSH HOST KEY KEYS/{inside=1} /END SSH HOST KEY KEYS/{inside=0} inside {for(i=1;i<NF;i++)if($i=="ssh-ed25519")print $i,$(i+1)}' | tail -1)
    if [[ $hostkey =~ ^ssh-ed25519\ [A-Za-z0-9+/=]+$ ]]; then break; fi
    sleep 10
  done
  [[ $hostkey =~ ^ssh-ed25519\ [A-Za-z0-9+/=]+$ ]] || { echo "Missing verified SSH host key for $id"; exit 1; }
  echo "$ip $hostkey" >> "$work/hosts"
done
remote(){ ssh -o BatchMode=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile="$work/hosts" -i "$work/key" "ubuntu@$1" "$2"; }
remote "$server" 'set -eo pipefail; cloud-init status --wait; if ! command -v k3s; then curl -fsSL https://get.k3s.io | sudo sh -s - server --node-name relay-server; fi; sudo systemctl is-active k3s'
remote "$server" 'sudo cat /var/lib/rancher/k3s/server/node-token' | remote "$worker" 'set -eo pipefail; read -r token; cloud-init status --wait; if ! command -v k3s; then curl -fsSL https://get.k3s.io | sudo K3S_URL=https://'$private':6443 K3S_TOKEN="$token" sh -s - agent --node-name relay-worker; fi; sudo systemctl is-active k3s-agent'
k(){ remote "$server" "sudo k3s kubectl $*"; }
for i in {1..60}; do if k get node relay-worker; then break; fi; sleep 5; done
k wait --for=condition=Ready nodes/relay-worker nodes/relay-server --timeout=300s
k label node relay-worker relay-gisfy=worker --overwrite
k create namespace relay-gisfy --dry-run=client -o yaml | k apply -f -
remote "$server" 'set -eo pipefail; if ! sudo k3s kubectl -n relay-gisfy get secret credentials; then umask 077; tmp=$(mktemp); trap "rm -f $tmp" EXIT; openssl rand -hex 32 | tr -d "\n" > "$tmp"; sudo k3s kubectl -n relay-gisfy create secret generic credentials --from-file=password="$tmp"; fi'
[[ $DOCKER_USER =~ ^[a-z0-9_-]+$ && $GITHUB_SHA =~ ^[a-f0-9]{40}$ ]]
sed -E "s|IMAGE_([a-z]+)|$DOCKER_USER/relay-gisfy-\\1:$GITHUB_SHA|g" k8s/app.yaml | k apply -f -
for obj in statefulset/db deployment/api deployment/web; do
  k -n relay-gisfy rollout status "$obj" --timeout=360s
done
remote "$server" 'curl -fsS --retry 15 --retry-all-errors --retry-delay 4 http://127.0.0.1/api/notes >/dev/null && curl -fsS http://127.0.0.1/ >/dev/null'
echo "Viewer URL http://$server"
