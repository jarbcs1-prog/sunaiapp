#!/bin/sh
set -eu

EXPECTED_IP="${EXPECTED_IP:-${DNS_EXPECTED_IP:-}}"
: "${EXPECTED_IP:?Set DNS_EXPECTED_IP or EXPECTED_IP}"
DOMAIN="${DOMAIN:-sunaiapp.duckdns.org}"
RESOLVERS="${DNS_RESOLVERS:-1.1.1.1 8.8.8.8 9.9.9.9}"
ALERT_EMAIL="${DNS_ALERT_EMAIL:-}"
failed=0
mismatches=""

for resolver in $RESOLVERS; do
  if ! actual="$(dig +time=3 +tries=1 +short A "$DOMAIN" "@$resolver" 2>/dev/null | sort -u)"; then
    actual=""
  fi

  if [ "$actual" != "$EXPECTED_IP" ]; then
    printf 'DNS MISMATCH: domain=%s resolver=%s expected=%s actual=%s\n' \
      "$DOMAIN" "$resolver" "$EXPECTED_IP" "${actual:-<no A record>}" >&2
    failed=1
    mismatches="${mismatches}${resolver}: ${actual:-<no A record>}\n"
  else
    printf 'DNS OK: domain=%s resolver=%s address=%s\n' \
      "$DOMAIN" "$resolver" "$actual"
  fi
done

if [ "$failed" -ne 0 ] && [ -n "$ALERT_EMAIL" ] && command -v mail >/dev/null 2>&1; then
  printf 'DNS mismatch for %s. Expected %s. Resolver results:\n%b' \
    "$DOMAIN" "$EXPECTED_IP" "$mismatches" |
    mail -s "DuckDNS DNS mismatch: $DOMAIN" "$ALERT_EMAIL" ||
    echo "Failed to send DNS alert email." >&2
fi

exit "$failed"
