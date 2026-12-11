# screenshots

A Bun and TypeScript tool that drives a web app in headless Chrome and writes one PNG per shot listed in a JSON shots file. It can draw numbered badges, labels and arrows on the page first, from the same file.

Everything about a screenshot lives in the shots file. That covers the page, the window size and the steps that drive the page. It also covers the annotations and the fixed responses that replace outside services. Retaking and relabelling every screenshot is one command.

## What it is for

- **Testing an app.** The tool loads the app and clicks and types as a user would. It fails when an element it waits for or annotates never appears. Looking at the PNG then shows what the app displayed. Use `--plain` for screenshots without annotations.
- **Documentation.** Numbered badges, labels and arrows point the reader at the controls a step uses. When the app changes, rerun the command and every screenshot in the doc is up to date. To change a label, edit the shots file and rerun.

Mocks return fixed JSON for HTTP requests to outside services, such as an API that needs an account. The screenshots then use test data and show the same data every run.

## Requirements

- [Bun](https://bun.sh/) to install the packages and run the tool.
- Node.js, for Jest.
- Google Chrome or Chromium.

## Layout

```
screenshots/
├── src/
│   ├── take-screenshots.ts   Command-line entry: reads the shots file, starts Chrome and writes the PNGs.
│   ├── shots-file.ts         Shots file types and the checks that reject a bad field with its path.
│   ├── capture.ts            Takes one shot: loads the page, returns the mocked responses, runs actions and draws annotations.
│   ├── overlay.ts            Works out where outlines, badges, labels and arrows go and builds their HTML.
│   ├── mocks.ts              Matches HTTP requests to mocks and builds the responses.
│   └── test/                 Unit tests.
├── example/
│   ├── app.html              Small offline app the example drives.
│   └── shots.json            Example shots file.
└── package.json              Dependencies and the scripts below.
```

## How to run

Go to the tool's directory:

```sh
cd ~/agent-skills/scripts/screenshots
```

Install the packages once:

```sh
bun install
```

Run the example. It writes its PNGs into `example/screenshots/`:

```sh
bun run example
```

Run your own shots file:

```sh
bun run shots <shots-file>
```

| Argument | Required | What it does |
| --- | --- | --- |
| `<shots-file>` | Yes | Path of the shots file. The tool reads relative paths inside it from the shots file's directory. |
| `--plain` | No | Writes each screenshot without annotations, as `<name>.plain.png`, so the annotated files stay as they are. |
| `--chrome <path>` | No | Chrome or Chromium binary to run. Default: `/usr/bin/google-chrome`. |
| `-h`, `--help` | No | Prints the usage text. |

The tool prints one line per shot, prefixed with the shot's name. It goes on to the next shot after a failure.

| Exit code | Meaning |
| --- | --- |
| 0 | Every shot was written. |
| 1 | At least one shot failed, or Chrome did not start. |
| 2 | The command line or the shots file is wrong. |

### Using it for an app

1. Copy this directory, without `node_modules/`, into the app's repo, next to the doc that uses the screenshots. Write a shots file there.
2. Run `bun install` in that directory.
3. Start the app locally.
4. Run `bun run shots <shots-file>` from that directory.
5. Open each PNG and check it before using it.

Keep the shots file and the tool in the repo next to the doc that uses the screenshots, so anyone can retake them.

## Shots file format

The example is [example/shots.json](example/shots.json). Every object takes the fields listed below. Any other field stops the run. The message gives the field's path in the file.

### Top level

| Field | Required | What it holds |
| --- | --- | --- |
| `outputDir` | Yes | Directory the PNG files go in, relative to the shots file. The tool creates it. |
| `shots` | Yes | List of shots, taken in order. |

### Shot

| Field | Required | What it holds |
| --- | --- | --- |
| `name` | Yes | Kebab-case name, unique in the file. The PNG is `<name>.png`. |
| `url` | Yes | Page to load. The tool loads a URL with a scheme as written. It reads anything else as a file path relative to the shots file. |
| `viewport` | Yes | Browser window size, as an object with `width` and `height` in CSS pixels. |
| `mocks` | No | HTTP requests the tool returns fixed JSON for. The first matching mock wins. |
| `actions` | No | Steps run in order after the page loads. |
| `crop` | No | Part of the page to keep, as an object with `x`, `y`, `width` and `height` in CSS pixels from the top-left corner of the page. It can reach below the window. Without it the screenshot is the whole window. |
| `annotations` | No | Marks drawn on the page before the screenshot. |

Each shot starts in a fresh browser context, so each shot has its own cookies and storage. A shot that needs the user signed in runs the sign-in actions itself.

### Action

| Field | Required | What it holds |
| --- | --- | --- |
| `action` | Yes | `click`, `type` or `waitFor`. |
| `selector` | Yes | CSS selector of the element. Every action first waits for the element to be visible, up to the step timeout in `capture.ts`. |
| `text` | For `type` | Text to type into the element. |

Use `waitFor` after an action that loads data, with a selector for an element the page draws from that data.

### Mock

| Field | Required | What it holds |
| --- | --- | --- |
| `url` | Yes | URL pattern matched against the whole URL of the HTTP request. Each `*` in the pattern matches any run of characters. |
| `method` | No | HTTP method in capitals, such as `GET`. Without it the mock matches every method. |
| `status` | No | HTTP status code. Default: 200. |
| `json` | Yes | Response body, written as JSON. |

### Annotation

| Field | Required | What it holds |
| --- | --- | --- |
| `selector` | Yes | CSS selector that must match exactly one visible element. The tool draws an outline around it. |
| `number` | No | Number shown in a badge on the outline's top-left corner. |
| `label` | No | Text shown in a box beside the element, on one line. |
| `side` | No | Only with `label`. Edge of the element the label sits beyond: `top`, `right`, `bottom` or `left`. Default: `right`. |
| `arrow` | No | Only with `label`. `true` puts the label further out and draws an arrow from it to the outline. Default: `false`. |

The tool draws the annotations as HTML and SVG on top of the page, in the page's own coordinates, so they line up with the elements at any window size.

## Adding mocks

1. Open the page in Chrome and use the app as the shot does. Note in the Network tab of Chrome's developer tools which HTTP requests go to outside services.
2. Add one mock per HTTP request, with a `url` pattern and the JSON the page expects. Copy a real response and replace any real names, IDs and tokens with test data.
3. Add a `waitFor` action for an element the page draws from the mocked data, so the screenshot waits for it.
4. To show an error state, give the mock the error `status` the outside service returns.

Mocked responses carry CORS headers that allow any origin. The tool returns its own response to the browser's CORS preflight (`OPTIONS`) request for a mocked URL. A page on `localhost` can then read a mocked response for another origin.

## Example

[example/app.html](example/app.html) is a sign-in form that fetches a list of orders from `https://api.example.com/orders`. [example/shots.json](example/shots.json) signs in, waits for the orders from a mock and annotates the form and the table.

## Limits

- The tool takes screenshots at one device pixel per CSS pixel.
- The tool scrolls the page to the top before it measures and draws. Use `crop` to capture a part of the page below the window.
- A shot fails when an annotated element or a label falls outside the screenshot. Change the crop, the viewport or the label's side.
- Labels and badges keep the positions the layout gives them, even when they overlap each other or the page. Look at each PNG.
- The tool matches selectors in the main document.
- HTTP requests that match no mock go to the network. Add a mock for every outside service the page calls, so every run uses test data.
- Mocks return JSON bodies.
- The tool loads the URL it is given. Start the app before the run.

## Testing

```sh
bun run test
```

```sh
bun run typecheck
```

The unit tests cover the code that runs outside the browser. To test the browser code, run the example and look at the PNGs:

```sh
bun run example
```

Expect exit code 0 and one PNG per shot in `example/screenshots/`, each showing the annotations from the shots file.

`package.json` locks TypeScript to 6.0.3, because ts-jest 29.4.15 requires a TypeScript version below 7 (checked on 2026-12-10).
