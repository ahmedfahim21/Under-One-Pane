#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."

if [[ ${1:-} == --help ]]; then
  printf '%s\n' 'Run on the EC2 instance from a complete project checkout.' \
    'Usage: bash scripts/deploy-aws.sh [--local]' \
    'Use --local for a separate, loopback-only Docker stack at http://localhost:18080.' \
    'Optional environment: UOP_DOMAIN (defaults to coop.ahmedfahim.dev).' \
    'To enable analytics, set VERCEL_ANALYTICS_ORIGIN (your-project.vercel.app or .vercel.sh)' \
    'and VERCEL_ANALYTICS_PATH (the path before /script.js in the Vercel dashboard).'
  exit 0
fi
local_mode=false
if [[ ${1:-} == --local ]]; then
  local_mode=true
  shift
fi
if (( $# )); then
  echo 'Run with --help for usage.' >&2
  exit 2
fi

export UOP_DOMAIN=${UOP_DOMAIN:-coop.ahmedfahim.dev}
analytics_origin=${VERCEL_ANALYTICS_ORIGIN:-}
analytics_path=${VERCEL_ANALYTICS_PATH:-}
if [[ ! $UOP_DOMAIN =~ ^[a-zA-Z0-9]([a-zA-Z0-9.-]*[a-zA-Z0-9])?\.[a-zA-Z]{2,}$ ]]; then
  echo 'UOP_DOMAIN must be a public hostname without a scheme, port or path.' >&2
  exit 2
fi

if [[ -n $analytics_origin || -n $analytics_path ]]; then
  if [[ ! $analytics_origin =~ ^[a-zA-Z0-9][a-zA-Z0-9-]*\.vercel\.(app|sh)$ ||
        ! $analytics_path =~ ^(/[a-zA-Z0-9_-]+)+$ ]]; then
    echo 'Set both analytics variables. Use a production Vercel hostname and the path before /script.js.' >&2
    exit 2
  fi
  script_type=$(curl --fail --silent --show-error --max-time 30 --output /dev/null \
    --write-out '%{content_type}' "https://$analytics_origin$analytics_path/script.js")
  if [[ $script_type != *javascript* ]]; then
    echo 'Vercel did not return JavaScript. Enable Web Analytics, redeploy to production and check the path.' >&2
    exit 2
  fi
fi

# Explicit values also prevent the project .env from enabling analytics implicitly.
export VERCEL_ANALYTICS_ORIGIN=$analytics_origin VERCEL_ANALYTICS_PATH=$analytics_path
compose=(docker compose)
if $local_mode; then
  compose+=(-p under-one-pane-local)
  export UOP_SITE_ADDRESS=http://localhost UOP_HTTP_BIND=127.0.0.1:18080 UOP_HTTPS_BIND=127.0.0.1:18443
  # Keep local tests from consuming relay credentials stored in the project's .env.
  export TURN_KEY_ID='' TURN_KEY_API_TOKEN=''
  url=http://localhost:18080
  curl_origin=()
else
  export UOP_SITE_ADDRESS=$UOP_DOMAIN UOP_HTTP_BIND=80 UOP_HTTPS_BIND=443
  url=https://$UOP_DOMAIN
  curl_origin=(--resolve "$UOP_DOMAIN:443:127.0.0.1")
fi

"${compose[@]}" config --quiet
"${compose[@]}" run --rm --no-deps caddy caddy validate --config /etc/caddy/Caddyfile
# Default build attestations change the local image ID on every build.
BUILDX_NO_DEFAULT_ATTESTATIONS=1 "${compose[@]}" build game
"${compose[@]}" up -d --no-build --wait --wait-timeout 120
"${compose[@]}" exec -T caddy caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
if ! status=$(curl --noproxy '*' --fail --silent --show-error --retry 8 --retry-all-errors --retry-delay 3 \
    --retry-max-time 45 --max-time 8 ${curl_origin[@]+"${curl_origin[@]}"} "$url/health") ||
    [[ $status != '{"status":"ok"}' ]]; then
  echo 'Caddy did not return a healthy game response. Recent container logs follow.' >&2
  "${compose[@]}" logs --tail=40 game caddy >&2
  exit 1
fi
"${compose[@]}" ps
printf 'Game verified at %s/health\n' "$url"
