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

## Performance tracking

The `/performance:system:*` commands record the whole machine's CPU, RAM, swap, GPU utilisation, VRAM and GPU power. The `/performance:process:*` commands record one process's CPU and memory. Each set has `run <command>` to record a command until it ends, `start` to record in the background, `graph` to draw the graph so far and `end` to stop the recording and draw the graph. Both write a CSV, a PNG graph and a log under `performance/system/` or `performance/process/` in the current directory. Their temporary state and graph working files go under `/tmp/tracking/<random run id>/`.

The scripts are in `scripts/performance/`, each documented by the `.md` beside it, starting with [scripts/performance/track-system-performance.md](scripts/performance/track-system-performance.md) and [scripts/performance/track-process-performance.md](scripts/performance/track-process-performance.md). The command indexes are `commands/performance/system/README.txt` and `commands/performance/process/README.txt`.

## Flash cards

The `/flash:*` commands keep sets of flash cards and schedule each card the way Anki does: a card recalled well comes back after longer gaps, and a card forgotten comes back the same day. `/flash:random` shows a card's title, takes your description of it, then shows the recorded description and grades your answer. The scripts are in `scripts/flash-cards/`, and the set format is [scripts/flash-cards/flash-card-set-format.md](scripts/flash-cards/flash-card-set-format.md). The command index is `commands/flash/README.txt`.

## Review system

The `/review:*` commands keep a checklist under `<repo>/docs/review`, one markdown file per package, app or library and one entry per function and global declaration. The scripts live in `review/` and are run from the repository being reviewed.

Run `/review:bootstrap` in a repository to set it up. It creates `docs/review`, writes its config and adds the rule that a reviewed item changed in the code has its review reset. Then run `/review:update` and `/review:next`. The command index is `commands/review/README.txt`.

The user guide is [review/USER-GUIDE.md](review/USER-GUIDE.md). The unit tests use a fake environment for every external dependency and run with `bun test` (add `--coverage`). The smoke tests run the system end to end against a scratch repository with `bash review/smoke-tests/run.sh`. See [review/README.md](review/README.md).
