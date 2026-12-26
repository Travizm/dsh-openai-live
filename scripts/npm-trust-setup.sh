#!/usr/bin/env bash
# npm-trust-setup.sh — register the publish trusted publisher for every publishable package.
#
# `npm trust` (npm >= 11.15) is the CLI equivalent of
#   npmjs.com → package → Settings → Trusted publisher → GitHub Actions
# It needs a logged-in npm session and account 2FA. The FIRST grant opens a browser approval page;
# choosing "skip 2FA for the next 5 minutes" there lets the rest of the loop finish without prompts.
#
# Idempotent: a package that already has a trust record is reported and skipped. Nothing is revoked.
#
# Usage: bash scripts/npm-trust-setup.sh [--dry-run]
set -uo pipefail

REPO="Travizm/dsh-openai-live"
WORKFLOW="publish.yml"
# `npm trust` arrived in 11.15.0. Pinned so the script does not depend on the local npm (macOS ships 10.x).
NPM_VERSION="11.21.3"
NPM=(npx -y "npm@$NPM_VERSION")
DRY_RUN=0
[ "${1:-}" = "--dry-run" ] && DRY_RUN=1

cd "$(dirname "$0")/.." || exit 1

echo "== publishable packages in $REPO"
PACKAGES=()
for manifest in package.json packages/*/package.json; do
  name=$(node -p "require('./$manifest').name")
  private=$(node -p "String(require('./$manifest').private === true)")
  version=$(node -p "require('./$manifest').version")
  if [ "$private" = "true" ]; then
    echo "  skip (private) $name@$version"
    continue
  fi
  PACKAGES+=("$name")
  echo "  $name@$version"
done
[ "${#PACKAGES[@]}" -gt 0 ] || { echo "FAIL: no publishable packages found" >&2; exit 1; }

echo "== npm trust available?"
if ! "${NPM[@]}" trust --help >/dev/null 2>&1; then
  echo "FAIL: npm@$NPM_VERSION trust is not runnable — check npx and the network" >&2
  exit 1
fi
echo "  npm $("${NPM[@]}" --version 2>/dev/null)"

if [ "$DRY_RUN" = "1" ]; then
  echo "== dry run — nothing is sent"
  for pkg in "${PACKAGES[@]}"; do
    echo "  would run: npm trust github $pkg --repo $REPO --file $WORKFLOW --allow-publish --yes"
  done
  exit 0
fi

echo "== npm session"
if ! "${NPM[@]}" whoami >/dev/null 2>&1; then
  echo "Not logged in. Run this, complete the browser prompt, then run this script again:" >&2
  echo "  npx -y npm@$NPM_VERSION login" >&2
  exit 1
fi
echo "  logged in as $("${NPM[@]}" whoami 2>/dev/null)"

echo "== granting"
echo "  the FIRST call opens a 2FA approval in the browser; on that page choose"
echo "  \"skip 2FA for the next 5 minutes\" so the remaining packages need no prompt."
FAILED=()
for pkg in "${PACKAGES[@]}"; do
  out=$("${NPM[@]}" trust github "$pkg" --repo "$REPO" --file "$WORKFLOW" --allow-publish --yes 2>&1)
  rc=$?
  if [ $rc -eq 0 ]; then
    echo "  ok      $pkg granted"
  elif printf '%s' "$out" | grep -qiE "already|exist|conflict|E409"; then
    echo "  exists  $pkg already has a trusted publisher"
  else
    echo "  FAILED  $pkg (exit $rc)"
    printf '%s\n' "$out" | tail -5 | sed 's/^/          /'
    FAILED+=("$pkg")
  fi
  sleep 2
done

echo "== verify — read back from the registry"
RC=0
for pkg in "${PACKAGES[@]}"; do
  printf '  %s: ' "$pkg"
  if "${NPM[@]}" trust list "$pkg" 2>&1 | grep -qi "$WORKFLOW"; then
    echo "trusted publisher names $WORKFLOW"
  else
    echo "NO trusted publisher naming $WORKFLOW"
    RC=1
  fi
done

if [ "${#FAILED[@]}" -gt 0 ]; then
  echo "FAIL: ${#FAILED[@]} package(s): ${FAILED[*]}" >&2
  exit 1
fi
exit $RC
