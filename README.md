# Relay | GISFY DevOps and Cloud Engineer task

Relay is a shared operations journal. Click New note, choose a category, write an update and save. Click any card to edit or delete. Bookmark, search, filter or switch between grid and list. The hosted browser preview uses sample data. This React project uses PostgreSQL and starts empty. No preview records are imported.

## Run locally on Windows 11

Start Docker Desktop with Linux containers and open PowerShell in the extracted folder containing compose.yaml. The first command creates a local database password. Run it once and keep .env private.

```powershell
if (!(Test-Path .env)) { "DB_PASSWORD=$([guid]::NewGuid().ToString('N'))" | Set-Content -Encoding ascii .env }
docker compose up -d --build
docker compose ps
Start-Process http://localhost:8080
```

Add a note, refresh and search. Run `docker compose restart` and reload to demonstrate persistence. Stop with `docker compose down`. The notes volume remains. Do not regenerate the password for an existing database.

## Architecture

- web/ builds React with esbuild and serves it with Nginx. In Compose, Nginx proxies /api to api:3000.
- api/ runs Node with pg. GET /api/notes returns newest first. POST accepts JSON such as {"text":"Updated the web image"}. The server validates 1–4000 characters. PATCH and DELETE use `/api/notes/{id}`. PATCH accepts text and c (0–3), or saved (boolean). /live checks the process and /ready queries the table.
- db/ stages the initial schema and runs PostgreSQL 16. Initialization runs once per empty volume. Plan migrations separately for future schema changes.
- infra/ creates a Stockholm VPC (10.60.0.0/16), internet gateway, routes, two public subnets, security groups and two EC2 instances. One runs the K3s server and the other joins as worker. This is an independent Terraform root. Never reuse a Fieldnotes plan or backend key.
- deploy.sh creates the relay-gisfy namespace and generates a database secret on the server. k8s/app.yaml uses Traefik to route / and /api, ClusterIP services, two replicas each for web and API, a PostgreSQL StatefulSet and a 5 Gi local-path claim. A worker reboot retains data. Losing the worker disk loses data, so back up before maintenance. The single database can pause during updates.
- .github/workflows/ship.yml tests on main pushes. When enabled it publishes three public Docker Hub images tagged by commit, applies a saved Terraform plan rejecting deletes, joins nodes, rolls out the workloads, waits for health checks and tests ingress.

## One-time AWS and GitHub setup

Use an authorized AWS account. Confirm VPC and EC2 quota and review earlier resources separately. No EKS permissions are needed. Use an empty, dedicated, private versioned S3 state bucket in eu-north-1 and a dedicated EC2 key pair. Select an official Ubuntu 24.04 LTS amd64 image for Stockholm with cloud-init SSH public key reporting enabled.

1. Copy this folder including .github into a new GitHub repository with main as default branch. Do not upload .env, keys or Terraform runtime files. Run CI with deployment disabled first.
2. Create a GitHub environment named stockholm, limit it to main and require review where available. Configure a dedicated AWS OIDC role for GitHub with audience sts.amazonaws.com and subject repo:OWNER/REPO:environment:stockholm using the real owner and repository. Have the administrator grant the required project EC2 network, instance, tag, describe and GetConsoleOutput actions, plus ListBucket and object read/write for the new state key and read/write/delete for its .tflock. No credentials belong in the source.
3. Create public Docker Hub repositories relay-gisfy-web, relay-gisfy-api and relay-gisfy-db. Set GitHub variables DOCKER_USER, AWS_ROLE_ARN, STATE_BUCKET, UBUNTU_AMI, KEY_NAME and VIEWER_IP (your browser network's public IPv4, without /32). Set environment secrets DOCKER_TOKEN (push access) and SSH_KEY (the complete matching private key). The job sets SSH ingress to the runner IPv4 and HTTP to VIEWER_IP. Each subsequent run updates the runner IP. The runner rule persists until changed. The app has no login or HTTPS. Use only harmless demo data and keep access restricted.
4. After reviewing the configuration and obtaining permission to provision, set repository variable ENABLE_DEPLOY to true. Run Relay from Actions on main. Future pushes to main trigger the same pipeline. If the EC2 console no longer contains the authenticated SSH public keys, deployment stops before SSH. Verify the hosts through an authorized account channel before changing the trust mechanism. The script uses the K3s stable installer for new hosts. Use matching versions if rebuilding a node.
5. Open the viewer URL from the job output from the permitted network. Capture the workflow result, the deployed page and the Kubernetes output below from an authorized server session. Retain the state and never apply unrelated saved plans.

```bash
sudo k3s kubectl get nodes
sudo k3s kubectl -n relay-gisfy get deployments,sts,pods,svc,pvc,ingress
sudo k3s kubectl -n relay-gisfy rollout status deployment/web
sudo k3s kubectl -n relay-gisfy rollout status deployment/api
```

## Verification boundary

React built locally. A simulated DOM test created a note through React, bookmarked it and verified both after reloading from the real Node API and PostgreSQL. API validation, insertion, server timestamp and readback, category updates, edits, bookmarks and deletion passed against a temporary PostgreSQL 19 test instance. YAML parsing, Bash syntax and Terraform formatting were checked. AWS provider installation succeeded but the workspace disallowed its Unix socket. Run the included CI checks for Terraform validation and the PostgreSQL 16 Docker integration test. AWS resources, registry pushes, K3s rollouts and GitHub Actions have not been run here. This package is source for the task, not evidence of a live deployment.
