# render-mermaid-diagrams.sh

Renders every Mermaid diagram in a markdown file to a PNG or SVG image. The script writes each diagram's source to its own `.mmd` file, named after the heading above it. It writes the image beside it.

The `/diagrams:render` command runs this script.

## When to use it

Use it when a markdown doc with Mermaid diagrams is published somewhere that shows images but shows a `mermaid` block as plain text, such as Confluence. GitHub and most editors draw Mermaid themselves.

The `.mmd` files stay next to the images. Each image can then be traced to its source and rendered again with one command after the doc changes.

## Requirements

- bash, awk, `find` and GNU `mktemp`. The script uses the `--suffix` option of GNU `mktemp`. On macOS, Homebrew's `coreutils` package installs GNU `mktemp` as `gmktemp`. It also puts an unprefixed copy in `$(brew --prefix)/opt/coreutils/libexec/gnubin`, which has to come first on `PATH` for the script.
- Node.js, for `npx`. The script runs `@mermaid-js/mermaid-cli` through `npx`, which downloads it on the first run.
- Chrome or Chromium. mermaid-cli draws each diagram in a headless browser. The script uses whichever version is installed. A different browser version can draw a diagram slightly differently.

The script checks for `npx` and a browser before it writes anything. When either is missing, it exits with a message saying what to install.

## Usage

```sh
bash ~/agent-skills/scripts/render-mermaid-diagrams.sh [--format png|svg] <markdown-file> [output-dir]
```

Running it with no arguments prints the usage text and exits with code 2.

| Argument | Required | What it does |
| --- | --- | --- |
| `<markdown-file>` | Yes | The markdown doc that holds the diagrams. |
| `[output-dir]` | No | Where the `.mmd` files and images go. Default: a `diagrams` directory beside the markdown file. |
| `--format png\|svg` | No | The image format. Default: `png`. |
| `-h`, `--help` | No | Prints the usage text. |

| Environment variable | Value | Why it is set |
| --- | --- | --- |
| `PUPPETEER_EXECUTABLE_PATH` | Path to a Chrome or Chromium binary. | Chooses the browser mermaid-cli uses. When it is unset, the script uses the first of `google-chrome`, `chromium` and `chromium-browser` on `PATH`. |

The script prints the path of each image as it renders it, then a line with the count and the output directory.

## How files are named

A diagram is a fenced block that opens with a line holding only ` ```mermaid ` and closes with a line holding only ` ``` `.

- Each diagram is named after the nearest heading above it. The script lower-cases the heading and turns every run of characters other than `a` to `z` and `0` to `9` into one hyphen. It then drops the hyphens at either end.
- When a name repeats, the second diagram gets `-2`, the third `-3` and so on.
- A diagram with no heading above it is named `diagram`.
- The script skips a heading inside another fenced code block, such as `# comment` in a shell example.
- Each diagram gives `<name>.mmd` and `<name>.png` (or `<name>.svg`) in the output directory.

Before writing, the script deletes every `.mmd` file already in the output directory. The directory then holds the sources of the diagrams in the doc and nothing else, so give each markdown file an output directory of its own.

## How it works

- awk reads the markdown file once and writes each `mermaid` block to its `.mmd` file.
- mermaid-cli renders each `.mmd` file with a white background. The script sets mermaid-cli's `--scale` for a PNG, so the image stays sharp on high-density screens.
- mermaid-cli reads the browser's launch options from a JSON file. The script writes it with `mktemp` and deletes it on exit, whether the run succeeds or fails. It holds `--no-sandbox`, which lets Chrome start on a desktop Linux install without sandbox setup.
- The script locks the mermaid-cli version, so the images change only when someone changes that version in the script.

## Exit codes

| Code | Meaning |
| --- | --- |
| 0 | Every diagram rendered. |
| 1 | A `mermaid` block has no closing line. The message gives the line it opens on. Or mermaid-cli failed on a diagram. The message then names its `.mmd` file. mermaid-cli 12.2.0 exits with 1 on every failure, so read the message to tell the two apart. |
| 2 | Usage error, a missing input file, a missing tool or browser, a markdown file with no `mermaid` blocks, or a failed internal assertion. |
| Other | A tool the script runs, such as `mktemp`, `mkdir` or `find`, failed. Its message above gives the reason. |

## Limits

- The script reads only fences of three backticks at the start of a line. It skips a diagram fenced with `~~~` or indented inside a list.
- Images of a diagram removed from the doc stay in the output directory. Delete them yourself.
- Only headings written with `#` name diagrams. The script reads a heading underlined with `===` or `---` as text.
- Each diagram gets its own mermaid-cli run, which starts its own browser.
- The images still have to be uploaded to the page that shows them. The script writes files only.

## Testing

```sh
bash -n ~/agent-skills/scripts/render-mermaid-diagrams.sh
```

Then run the script on a markdown file that holds several Mermaid diagrams, two of them under one heading. Check that the `.mmd` names match the headings and that each image opens and shows its diagram.
