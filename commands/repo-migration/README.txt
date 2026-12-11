repo-migration

Commands for a target repo built from a source repo, such as a port of a library to another language or a move to new Terraform code while the old Terraform repo keeps changing.

The commands

  /repo-migration:update   Bring the source repo's changes since the last recorded source commit into the target repo, run the checks and record the new source commit.

Usage

    /repo-migration:update [source commit, tag or branch]

Run it in the target repo. Without an argument it uses the source's main branch. The target repo's docs must hold the last source commit, the source repo URL, the path map, the list of what is left out, the checks to run and whether each source commit gets a target commit of its own. The command stops and reports what is missing when any of these is absent.
