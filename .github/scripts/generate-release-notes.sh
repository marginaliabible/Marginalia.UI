#!/usr/bin/env bash
# Aggregate #feat / #fix lines from Marginalia product repos into release notes.
#
# Usage:
#   generate-release-notes.sh <since-iso-or-empty> <output-file> [ui-dir] [repos-dir]
#
# ui-dir: Marginalia.UI checkout (default: .)
# repos-dir: sibling clones of other repos (default: repos)
#
# Env (optional): none required.

set -euo pipefail

SINCE="${1-}"
OUT="${2:?output file required}"
UI_DIR="${3:-.}"
REPOS_DIR="${4:-repos}"

ORG="marginaliabible"

# name|path|visibility|badge
# path is relative to cwd; UI uses UI_DIR, others live under REPOS_DIR.
repos=(
  "Marginalia.UI|${UI_DIR}|public|"
  "Marginalia.Research|${REPOS_DIR}/Marginalia.Research|public|"
  "Marginalia.Translations|${REPOS_DIR}/Marginalia.Translations|public|"
  "Marginalia.Help|${REPOS_DIR}/Marginalia.Help|public|"
  "Marginalia.MarkupServer|${REPOS_DIR}/Marginalia.MarkupServer|private|server"
  "Marginalia.CloudControlService|${REPOS_DIR}/Marginalia.CloudControlService|private|services"
  "Marginalia.UI.Sanctum|${REPOS_DIR}/Marginalia.UI.Sanctum|private|internal"
  "Marginalia.Watchman|${REPOS_DIR}/Marginalia.Watchman|private|watchman"
)

# Collect lines as: timestamp|kind|bullet_markdown
# kind is feat or fix
entries=()

capitalize() {
  local s="$1"
  if [ -z "$s" ]; then
    printf '%s' "$s"
    return
  fi
  local first rest
  first="$(printf '%s' "$s" | cut -c1)"
  rest="$(printf '%s' "$s" | cut -c2-)"
  first="$(printf '%s' "$first" | tr '[:lower:]' '[:upper:]')"
  printf '%s%s' "$first" "$rest"
}

# Strip #feat/#fix (any case) from start or end; strip leading bullet; capitalize.
# Prints: kind<TAB>text   where kind is feat|fix
# Returns 1 if line has no tag.
parse_tagged_line() {
  local line="$1"
  local kind="" text=""

  # Trim trailing CR (Windows)
  line="${line%$'\r'}"

  if [[ "$line" =~ ^[[:space:]]*#[Ff][Ee][Aa][Tt]([[:space:]]+|$) ]]; then
    kind="feat"
    text="$(printf '%s' "$line" | sed -E 's/^[[:space:]]*#[Ff][Ee][Aa][Tt][[:space:]]*//')"
  elif [[ "$line" =~ ^[[:space:]]*#[Ff][Ii][Xx]([[:space:]]+|$) ]]; then
    kind="fix"
    text="$(printf '%s' "$line" | sed -E 's/^[[:space:]]*#[Ff][Ii][Xx][[:space:]]*//')"
  elif [[ "$line" =~ [[:space:]]#[Ff][Ee][Aa][Tt][[:space:]]*$ ]]; then
    kind="feat"
    text="$(printf '%s' "$line" | sed -E 's/[[:space:]]*#[Ff][Ee][Aa][Tt][[:space:]]*$//')"
  elif [[ "$line" =~ [[:space:]]#[Ff][Ii][Xx][[:space:]]*$ ]]; then
    kind="fix"
    text="$(printf '%s' "$line" | sed -E 's/[[:space:]]*#[Ff][Ii][Xx][[:space:]]*$//')"
  else
    return 1
  fi

  # Strip leading bullet
  text="$(printf '%s' "$text" | sed -E 's/^[[:space:]]*[-*•][[:space:]]+//')"
  # Trim
  text="$(printf '%s' "$text" | sed -E 's/^[[:space:]]+//; s/[[:space:]]+$//')"
  if [ -z "$text" ]; then
    return 1
  fi
  text="$(capitalize "$text")"
  printf '%s\t%s' "$kind" "$text"
}

attribution_suffix() {
  local repo="$1" visibility="$2" badge="$3" sha="$4"
  local short="${sha:0:7}"
  if [ "$visibility" = "public" ]; then
    printf ' [%s](https://github.com/%s/%s/commit/%s)' "$short" "$ORG" "$repo" "$sha"
  else
    printf ' `%s` <!-- ref:%s -->' "$badge" "$short"
  fi
}

scan_repo() {
  local name="$1" path="$2" visibility="$3" badge="$4"

  if [ ! -d "$path/.git" ] && [ ! -f "$path/.git" ]; then
    echo "Warning: skipping ${name} (not a git checkout at ${path})" >&2
    return 0
  fi

  local log_args=(log --reverse --pretty=format:'>>>COMMIT %H %ct%n%B%n<<<END')
  if [ -n "$SINCE" ]; then
    log_args+=(--since="$SINCE")
  fi

  local log
  log="$(git -C "$path" "${log_args[@]}" 2>/dev/null || true)"
  if [ -z "$log" ]; then
    return 0
  fi

  local sha="" ts="" in_msg=0
  while IFS= read -r line || [ -n "$line" ]; do
    if [[ "$line" =~ ^\>\>\>COMMIT\ ([0-9a-f]+)\ ([0-9]+)$ ]]; then
      sha="${BASH_REMATCH[1]}"
      ts="${BASH_REMATCH[2]}"
      in_msg=1
      continue
    fi
    if [[ "$line" == "<<<END" ]]; then
      in_msg=0
      sha=""
      ts=""
      continue
    fi
    if [ "$in_msg" -ne 1 ] || [ -z "$sha" ]; then
      continue
    fi

    local parsed kind text suffix bullet
    if ! parsed="$(parse_tagged_line "$line")"; then
      continue
    fi
    kind="${parsed%%$'\t'*}"
    text="${parsed#*$'\t'}"
    suffix="$(attribution_suffix "$name" "$visibility" "$badge" "$sha")"
    bullet="- ${text}${suffix}"
    # Zero-pad timestamp for sort; keep insertion order via line index in entries
    entries+=("$(printf '%010d' "$ts")|${kind}|${bullet}")
  done <<< "$log"
}

for spec in "${repos[@]}"; do
  IFS='|' read -r name path visibility badge <<< "$spec"
  scan_repo "$name" "$path" "$visibility" "$badge"
done

# Sort chronologically (timestamp), stable for equal timestamps via original order
# bash sort -s is stable
mapfile -t sorted < <(printf '%s\n' "${entries[@]+"${entries[@]}"}" | LC_ALL=C sort -s -t'|' -k1,1)

features=()
fixes=()
for entry in "${sorted[@]+"${sorted[@]}"}"; do
  [ -z "$entry" ] && continue
  kind="${entry#*|}"
  kind="${kind%%|*}"
  bullet="${entry#*|*|}"
  if [ "$kind" = "feat" ]; then
    features+=("$bullet")
  else
    fixes+=("$bullet")
  fi
done

{
  if [ "${#features[@]}" -eq 0 ] && [ "${#fixes[@]}" -eq 0 ]; then
    echo "This was a minor release with no tagged features or fixes since the previous release."
  else
    if [ "${#features[@]}" -gt 0 ]; then
      echo "## Features"
      echo
      printf '%s\n' "${features[@]}"
      if [ "${#fixes[@]}" -gt 0 ]; then
        echo
      fi
    fi
    if [ "${#fixes[@]}" -gt 0 ]; then
      echo "## Fixes"
      echo
      printf '%s\n' "${fixes[@]}"
    fi
  fi
} > "$OUT"

echo "Wrote release notes to ${OUT} (${#features[@]} features, ${#fixes[@]} fixes)"
