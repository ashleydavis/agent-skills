runsheet

Commands for runsheets: the step-by-step procedures an operator follows to make a change, usually
to production. Each runsheet is a local markdown file under runsheets/.

The commands

  /runsheet:create     Interview the human and create a new runsheet as a local markdown file
                       under runsheets/.

  /runsheet:download   Download the latest Confluence runsheet into a local markdown file under
                       runsheets/. Can create a new local file or refresh an existing one.

  /runsheet:publish    Publish a local runsheet markdown file under runsheets/ to Confluence.
                       Updates an existing page when the local file has a Confluence page id.
                       Creates a new page when it does not.

  /runsheet:review     Review a local runsheet with the human. Apply their feedback. Keep the
                       runsheet rules and these commands in sync.

  /runsheet:run        Walk the human through running a runsheet, one step per message. The human
                       runs every command that changes anything.

Running a runsheet

    /runsheet:run runsheets/<name>.md

Without a file, /runsheet:run uses the runsheet being worked on in the conversation. The agent
gives one step per message: the command with real IDs filled in, copied to the clipboard, a table
of what to type at each prompt and what the command should print. You run every command that
changes anything. The agent runs only read-only commands, to fill in IDs and to check a step.

At each step, type:

    n                  go to the next step
    h                  hide this step in every later run, and go to the next step
    <pasted output>    the agent checks the output against the runsheet
    <a question>       the agent answers it, then shows the step again

h puts <!-- walkthrough: hidden --> on its own line above the step's command block in the
runsheet, and later runs skip that step. When you change how a step is done, the agent changes
the runsheet to match in the same turn.
