#!/usr/bin/env bash
# Runs the review system end to end against a scratch git repository, with the
# real Bun, Zig and TypeScript. TypeScript is used only when TYPESCRIPT_DIR
# names an installed typescript directory.
set -uo pipefail

script_dir="$(dirname "$(realpath "$0")")"
review_dir="$(dirname "$script_dir")"
work_dir="$(mktemp -d)"
trap 'rm -rf "$work_dir"' EXIT

usage() {
    echo "Usage: bash ~/agent-skills/review/smoke-tests/run.sh"
    echo "Runs the review system's smoke tests. Set TYPESCRIPT_DIR to a typescript install to test TypeScript scanning."
}

case "${1:-}" in
    "")
        ;;
    -h|--help)
        usage
        exit 0
        ;;
    *)
        usage
        exit 1
        ;;
esac

fail() {
    echo "FAIL: $*"
    exit 1
}

pass() {
    echo "PASS: $*"
}

command -v bun >/dev/null || fail "bun is not on the PATH"
command -v zig >/dev/null || fail "zig is not on the PATH"
command -v git >/dev/null || fail "git is not on the PATH"

repo="$work_dir/repo"
mkdir -p "$repo/src"
git -C "$repo" init -q

cat > "$repo/build.zig.zon" <<'ZON'
.{
    .name = .smoke,
    .version = "0.0.0",
    .fingerprint = 0x1,
    .minimum_zig_version = "0.16.0",
    .dependencies = .{},
}
ZON

cat > "$repo/src/main.zig" <<'ZIG'
// A smoke test fixture.
pub fn double(value: u32) u32 {
    return value * 2;
}
ZIG

run() {
    (cd "$repo" && bun "$review_dir/$1" "${@:2}")
}

output="$(run bootstrap.ts)" || fail "bootstrap exited with $?"
grep -q "Review system ready" <<<"$output" || fail "bootstrap output: $output"
[ -f "$repo/docs/review/config.json" ] || fail "bootstrap did not write docs/review/config.json"
grep -q "If a reviewed item is changed in the code" "$repo/CLAUDE.md" || fail "bootstrap did not add the CLAUDE.md rule"
pass "bootstrap"

output="$(run update-checklist.ts)" || fail "update exited with $?"
grep -q "1 functions" <<<"$output" || fail "update output: $output"
checklist="$repo/docs/review/root.md"
[ -f "$checklist" ] || fail "update did not write docs/review/root.md"
grep -q '^- `double`' "$checklist" || fail "the checklist has no entry for double"
pass "update"

output="$(run next-unchecked.ts)" || fail "next exited with $?"
grep -q "^declaration: double$" <<<"$output" || fail "next output: $output"
grep -q "^lines: 2-4$" <<<"$output" || fail "next output: $output"
pass "next"

output="$(run list-actions.ts)" || fail "actions-list exited with $?"
grep -q "No actions are pending." <<<"$output" || fail "actions-list output: $output"
pass "actions-list"

output="$(run reset-skips.ts)" || fail "reset-skips exited with $?"
grep -q "Nothing is skipped." <<<"$output" || fail "reset-skips output: $output"
pass "reset-skips"

sed -i '/^  - \[ \] Approved$/a\  - Action: Rename double.' "$checklist"
output="$(run list-actions.ts)" || fail "actions-list exited with $?"
grep -q "Rename double." <<<"$output" || fail "actions-list did not show the action: $output"
output="$(run next-unchecked.ts)" || fail "next exited with $?"
grep -q "No unchecked declarations remain." <<<"$output" || fail "next did not skip the pending action: $output"
pass "actions"

output="$(run ignore-path.ts src)" || fail "ignore exited with $?"
grep -q "Ignoring: src" <<<"$output" || fail "ignore output: $output"
[ -f "$checklist" ] && fail "the checklist for src was not removed"
output="$(run ignore-path.ts --remove src)" || fail "ignore --remove exited with $?"
grep -q "Reviewing again: src" <<<"$output" || fail "ignore --remove output: $output"
[ -f "$checklist" ] || fail "the checklist was not rebuilt"
pass "ignore"

if [ -n "${TYPESCRIPT_DIR:-}" ] && [ -d "${TYPESCRIPT_DIR:-}" ]; then
    mkdir -p "$repo/node_modules" "$repo/packages/ts/src"
    ln -s "$TYPESCRIPT_DIR" "$repo/node_modules/typescript"
    printf '{\n    "name": "ts"\n}\n' > "$repo/packages/ts/package.json"
    printf 'export function greet(name: string): string {\n    return `hi ${name}`;\n}\n' > "$repo/packages/ts/src/greet.ts"

    output="$(run update-checklist.ts)" || fail "update with TypeScript exited with $?"
    grep -q '^- `greet`' "$repo/docs/review/ts.md" || fail "the TypeScript checklist has no entry for greet"
    id="$(grep -o 'REP-[0-9A-F]*' "$repo/docs/review/ts.md" | head -1)"
    output="$(run show-review.ts "$id")" || fail "show exited with $?"
    grep -q "^Declaration: greet$" <<<"$output" || fail "show output: $output"
    pass "typescript"
else
    echo "SKIP: TypeScript (set TYPESCRIPT_DIR to test it)"
fi

echo "All smoke tests passed."
