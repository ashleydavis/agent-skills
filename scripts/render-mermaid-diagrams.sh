#!/usr/bin/env bash
#
# Renders every Mermaid diagram in a markdown file to an image, for publishing the doc somewhere
# that shows images but shows Mermaid as plain text, such as Confluence. The script writes each
# fenced mermaid block to its own .mmd file, named after the nearest heading above it. mermaid-cli
# renders that file to a PNG or SVG beside it. The .mmd files stay with the images, so a diagram
# can be traced back to its source and rendered again.
#
# Usage: render-mermaid-diagrams.sh [--format png|svg] <markdown-file> [output-dir]
# See render-mermaid-diagrams.md beside this script.
#
set -euo pipefail

#
# The mermaid-cli release every run uses, locked to an exact version so the images change only
# when someone changes this version. It was chosen on 2026-12-10.
#
MERMAID_CLI_PACKAGE="@mermaid-js/mermaid-cli@12.2.0"

#
# Prints the usage text, so a run with no arguments or with --help shows how to call the script.
#
print_usage() {
  cat <<'EOF'
Usage: render-mermaid-diagrams.sh [--format png|svg] <markdown-file> [output-dir]

Writes each fenced mermaid block in <markdown-file> to its own .mmd file, named after the
nearest heading above it. Renders each .mmd file to an image beside it.

Arguments:
  <markdown-file>         The markdown doc that holds the diagrams.
  [output-dir]            Where the .mmd files and images go. Default: a diagrams directory
                          beside <markdown-file>.

Options:
  --format png|svg        The image format. Default: png.
  -h, --help              Print this text.

Before writing, the script deletes every .mmd file already in [output-dir], so the directory
holds the sources of the diagrams in the doc and nothing else.
EOF
}

#
# Prints an error to stderr and exits with code 2, so a wrong command line or a missing tool is
# reported before any file is written.
#
fail() {
  local message="$1"
  printf 'Error: %s\n' "$message" >&2
  exit 2
}

#
# Runs the given test command and exits with code 2 when it fails, so a broken assumption inside
# the script stops the run instead of producing wrong images.
#
assert() {
  if ! "$@"; then
    printf 'Error: Internal assertion failed: %s. This is a bug in render-mermaid-diagrams.sh.\n' "$*" >&2
    exit 2
  fi
}

#
# Prints the path of the browser mermaid-cli drives to draw each diagram. PUPPETEER_EXECUTABLE_PATH
# wins when it is set, so a caller can choose the browser. Otherwise the first of google-chrome,
# chromium and chromium-browser on PATH is used, because those are the names Chrome and Chromium
# install under on Linux.
#
browser_path() {
  if [[ -n "${PUPPETEER_EXECUTABLE_PATH:-}" ]]; then
    if [[ ! -x "$PUPPETEER_EXECUTABLE_PATH" ]]; then
      fail "PUPPETEER_EXECUTABLE_PATH is set to $PUPPETEER_EXECUTABLE_PATH, which is not an executable file. Point it at a Chrome or Chromium binary, or unset it to use the browser on PATH."
    fi
    printf '%s\n' "$PUPPETEER_EXECUTABLE_PATH"
    return 0
  fi
  local browser_name
  for browser_name in google-chrome chromium chromium-browser; do
    if command -v "$browser_name" >/dev/null; then
      command -v "$browser_name"
      return 0
    fi
  done
  fail "No browser found. mermaid-cli needs Chrome or Chromium to draw diagrams. Install google-chrome, chromium or chromium-browser, or set PUPPETEER_EXECUTABLE_PATH to the path of a Chrome or Chromium binary."
}

#
# Writes each fenced mermaid block in the markdown file to its own .mmd file in the output
# directory, so mermaid-cli can render each diagram on its own. main calls it with the markdown
# file and the output directory. Each file is named after the nearest heading above its block, so
# the name shows which diagram it is. Exits with code 1 when a mermaid block has no closing line,
# because its diagram would be cut short.
#
split_diagrams() {
  #
  # The awk program names each file after the heading, lower-cased with every run of other
  # characters turned into a hyphen. A block with no heading above it is named "diagram". When a
  # name repeats, the second file gets "-2", the third "-3" and so on. Headings inside other
  # fenced code blocks are skipped, because a line such as "# comment" in a shell example is code.
  #
  local markdown_file="$1"
  local output_dir="$2"
  assert test -f "$markdown_file"
  assert test -d "$output_dir"
  awk -v output_dir="$output_dir" -v markdown_file="$markdown_file" '
    in_mermaid {
      if ($0 ~ /^```[[:space:]]*$/) {
        in_mermaid = 0
        close(mmd_file)
        next
      }
      print >> mmd_file
      next
    }
    in_other_fence {
      if ($0 ~ /^```/) {
        in_other_fence = 0
      }
      next
    }
    /^```mermaid[[:space:]]*$/ {
      name = heading
      if (name == "") {
        name = "diagram"
      }
      name_count[name]++
      if (name_count[name] > 1) {
        name = name "-" name_count[name]
      }
      mmd_file = output_dir "/" name ".mmd"
      printf "" > mmd_file
      in_mermaid = 1
      opening_line = NR
      next
    }
    /^```/ {
      in_other_fence = 1
      next
    }
    /^#+[[:space:]]/ {
      heading = tolower($0)
      sub(/^#+[[:space:]]+/, "", heading)
      gsub(/[^a-z0-9]+/, "-", heading)
      gsub(/^-+|-+$/, "", heading)
      next
    }
    END {
      if (in_mermaid) {
        printf "Error: The mermaid block that opens on line %d of %s has no closing ``` line. Close the block and run again.\n", opening_line, markdown_file > "/dev/stderr"
        exit 1
      }
    }
  ' "$markdown_file"
}

#
# Renders one .mmd file to an image of the given format beside it, through mermaid-cli and the
# given browser. Prints the image's path. Exits with mermaid-cli's exit code when it fails, so the
# run stops at the first diagram that fails to render.
#
render_diagram() {
  local mmd_file="$1"
  local image_format="$2"
  local puppeteer_config="$3"
  assert test -f "$mmd_file"
  assert test -f "$puppeteer_config"
  local image_file="${mmd_file%.mmd}.$image_format"

  #
  # A white background keeps the diagram readable on a dark page. The scale draws a PNG larger
  # than its layout size, so it stays sharp on high-density screens and when a page scales it.
  #
  local render_status=0
  npx --yes "$MERMAID_CLI_PACKAGE" \
    --input "$mmd_file" \
    --output "$image_file" \
    --backgroundColor white \
    --scale 3 \
    --puppeteerConfigFile "$puppeteer_config" \
    --quiet || render_status="$?"
  if [[ "$render_status" -ne 0 ]]; then
    printf 'Error: mermaid-cli could not render %s and exited with code %s. Its output above gives the reason. Fix the diagram in the markdown file and run again.\n' "$mmd_file" "$render_status" >&2
    exit "$render_status"
  fi
  assert test -s "$image_file"
  printf '%s\n' "$image_file"
}

#
# Reads the command line, splits the markdown file's diagrams into .mmd files and renders each one.
# It is the entry point, so the checks on the command line run before any file is written.
#
main() {
  if [[ "$#" -eq 0 ]]; then
    print_usage
    exit 2
  fi

  local image_format="png"
  local positional_arguments=()
  while [[ "$#" -gt 0 ]]; do
    case "$1" in
      --format)
        if [[ "$#" -lt 2 ]]; then
          fail "--format needs a value: png or svg."
        fi
        image_format="$2"
        shift 2
        ;;
      -h | --help)
        print_usage
        exit 0
        ;;
      -*)
        fail "Unknown option: $1. Run with --help to see the options."
        ;;
      *)
        positional_arguments+=("$1")
        shift
        ;;
    esac
  done

  if [[ "$image_format" != "png" ]]; then
    if [[ "$image_format" != "svg" ]]; then
      fail "--format must be png or svg. Pass one of those in place of $image_format."
    fi
  fi
  if [[ "${#positional_arguments[@]}" -eq 0 ]]; then
    fail "Pass the markdown file to render. Run with --help to see the arguments."
  fi
  if [[ "${#positional_arguments[@]}" -gt 2 ]]; then
    fail "Pass the markdown file and at most one output directory. Run with --help to see the arguments."
  fi

  local markdown_file="${positional_arguments[0]}"
  if [[ ! -f "$markdown_file" ]]; then
    fail "The markdown file $markdown_file does not exist. Check the path and run again."
  fi
  if [[ ! -r "$markdown_file" ]]; then
    fail "The markdown file $markdown_file cannot be read. Check its permissions and run again."
  fi
  local output_dir="${positional_arguments[1]:-$(dirname "$markdown_file")/diagrams}"

  if ! command -v npx >/dev/null; then
    fail "npx is not on PATH. mermaid-cli runs through npx, which comes with Node.js. Install Node.js and run again."
  fi
  local browser
  browser="$(browser_path)"
  export PUPPETEER_EXECUTABLE_PATH="$browser"

  #
  # mermaid-cli reads the browser's launch options from a file. --no-sandbox lets Chrome start on
  # a desktop Linux install without setting up Chrome's sandbox. The script creates the file in
  # the system temporary directory and deletes it on exit, whether the run succeeds or fails, so
  # the output directory holds only diagrams.
  #
  local puppeteer_config
  puppeteer_config="$(mktemp --suffix=.json)"
  trap "rm -f -- $(printf '%q' "$puppeteer_config")" EXIT
  printf '{"args":["--no-sandbox"]}\n' >"$puppeteer_config"

  mkdir -p -- "$output_dir"
  find "$output_dir" -maxdepth 1 -type f -name '*.mmd' -delete
  split_diagrams "$markdown_file" "$output_dir"

  local mmd_files=()
  local mmd_file
  for mmd_file in "$output_dir"/*.mmd; do
    if [[ -f "$mmd_file" ]]; then
      mmd_files+=("$mmd_file")
    fi
  done
  if [[ "${#mmd_files[@]}" -eq 0 ]]; then
    fail "$markdown_file has no mermaid blocks. A diagram starts with a line holding only \`\`\`mermaid."
  fi

  local rendered_count=0
  for mmd_file in "${mmd_files[@]}"; do
    render_diagram "$mmd_file" "$image_format" "$puppeteer_config"
    rendered_count=$((rendered_count + 1))
  done
  assert test "$rendered_count" -eq "${#mmd_files[@]}"
  printf 'Rendered %s diagrams from %s into %s.\n' "$rendered_count" "$markdown_file" "$output_dir"
}

main "$@"
