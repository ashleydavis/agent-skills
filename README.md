# agent-skills

Personal slash commands for Claude and Cursor.

## Install

```sh
./bootstrap.sh install
```

This symlinks `commands/` as `~/.claude/commands` and `~/.cursor/commands`. For example, in Claude, type `/huh` or `/plan:create`. See [bootstrap.md](bootstrap.md).

Some commands read rule files from [agent-config](https://github.com/ashleydavis/agent-config) and assume it is checked out at `~/agent-config`.

## Layout

```
├── commands/               # slash commands
│   └── ...                 # nested dirs; other files are for commands to read
│       └── *.md            # plan/create → /plan:create
├── review/                 # the review system's scripts, used by the /review:* commands
└── scripts/                # scripts the commands run, each documented by the .md beside it
```

## Memory tracking

`/memory:run <command>` runs any command line program through `scripts/track-memory.sh`, which samples its memory every two seconds, stops it at an optional time limit, and draws a PNG graph. A run with no time limit runs until the command ends on its own. The script and its options are documented in [scripts/track-memory.md](scripts/track-memory.md); the command is described in `commands/memory/run.README.txt`.

## System performance tracking

`/performance/global/start` starts a background recording of CPU, system RAM, swap, GPU utilisation, VRAM, GPU power and, for a wrapped command, its process group memory, every five seconds. `/performance/global/graph` draws a PNG graph while the recording continues, and `/performance/global/end` stops the recording and draws the graph. The script and its options are documented in [scripts/track-system-performance.md](scripts/track-system-performance.md); the commands are described in `commands/performance/global/README.txt`.

## Flash cards

The `/flash:*` commands keep sets of flash cards and schedule each card the way Anki does: a card recalled well comes back after longer gaps, and a card forgotten comes back the same day. `/flash:random` shows a card's title, takes your description of it, then shows the recorded description and grades your answer. The scripts are in `scripts/flash-cards/`, and the set format is [scripts/flash-cards/flash-card-set-format.md](scripts/flash-cards/flash-card-set-format.md). The command index is `commands/flash/README.txt`.

## Review system

The `/review:*` commands keep a checklist under `<repo>/docs/review`, one markdown file per package, app or library and one entry per function and global declaration. The scripts live in `review/` and are run from the repository being reviewed.

Run `/review:bootstrap` in a repository to set it up. It creates `docs/review`, writes its config and adds the rule that a reviewed item changed in the code has its review reset. Then run `/review:update` and `/review:next`. The command index is `commands/review/README.txt`.

The user guide is [review/USER-GUIDE.md](review/USER-GUIDE.md). The unit tests use a fake environment for every external dependency and run with `bun test` (add `--coverage`). The smoke tests run the system end to end against a scratch repository with `bash review/smoke-tests/run.sh`. See [review/README.md](review/README.md).
