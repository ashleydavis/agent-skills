---
description: Render every Mermaid diagram in a markdown doc to PNG (or SVG) images, keeping each diagram's .mmd source beside its image.
argument-hint: <markdown-file> [output-dir] [--format png|svg]
allowed-tools: Read, Bash(bash ~/agent-skills/scripts/render-mermaid-diagrams.sh *)
---

Render every Mermaid diagram in a markdown doc to an image, using `~/agent-skills/scripts/render-mermaid-diagrams.sh`. The script is documented in [render-mermaid-diagrams.md](../../scripts/render-mermaid-diagrams.md).

1. Take the markdown file from the arguments. Take the output directory only when one was given. Take `--format svg` only when SVG was asked for. Without a markdown file, render the markdown doc being worked on in this conversation.

2. Run:

   ```bash
   bash ~/agent-skills/scripts/render-mermaid-diagrams.sh [--format svg] <markdown-file> [output-dir]
   ```

3. When the script fails, report its error message and the block in the markdown file it points at. Never edit a `.mmd` file or an image to get around the failure: the diagram's source is the block in the markdown file, so a fix goes there, followed by another run of the script.

4. Open each PNG with the Read tool and check that the diagram reads correctly, because Mermaid can lay a diagram out differently from what its source suggests. The Read tool shows an SVG as text, so for an SVG run also render the doc as PNG into the project's `tmp/` and look at those images.

5. Report the path of each `.mmd` file and its image. Then report anything wrong in an image. When the images are for a page that shows Mermaid as plain text, such as Confluence, say which heading of the doc each image belongs under.
