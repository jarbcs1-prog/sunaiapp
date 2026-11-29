#!/bin/sh
set -eu

: "${DUCKDNS_TOKEN:?DUCKDNS_TOKEN must be set}"
: "${DUCKDNS_IP:?DUCKDNS_IP must be set}"
DUCKDNS_DOMAIN="${DUCKDNS_DOMAIN:-sunaiapp}"

while :; do
  if ! response="$(curl --get --silent --show-error --fail --max-time 20 \
    --data-urlencode "domains=${DUCKDNS_DOMAIN}" \
    --data-urlencode "token=${DUCKDNS_TOKEN}" \
    --data-urlencode "ip=${DUCKDNS_IP}" \
    https://www.duckdns.org/update)"; then
    echo "DuckDNS update request failed; exiting so the container restarts." >&2
    exit 1
  fi

  case "$response" in
    OK|NOCHANGE)
      printf 'DuckDNS update succeeded: domain=%s expected_ip=%s result=%s\n' \
        "$DUCKDNS_DOMAIN" "$DUCKDNS_IP" "$response"
      ;;
    *)
      printf 'DuckDNS returned an unexpected response: %s; exiting.\n' "$response" >&2
      exit 1
      ;;
  esac

  sleep 300
done
