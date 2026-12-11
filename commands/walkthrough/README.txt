walkthrough

/walkthrough:start [<the-topic>]
/walkthrough:show
/walkthrough:next
/walkthrough:pause
/walkthrough:end
/walkthrough:resume [<list-file>]
/walkthrough:restart
/walkthrough:save

Walks you through a list one item at a time. The list is either a markdown file
you name, or a list generated from the topic, such as the functions in a file.
The rules are in ~/agent-config/rules/walkthroughs.md.

    /walkthrough:start docs/testing.md
    /walkthrough:start the functions in src/parse.ts

At each item, type:

    a            approve the item and move on
    r            reject the item and move on
    r: <note>    reject the item with a reason and move on
    n            move on without marking the item
    n: <note>    write a note against the item and stay on it
    d            drop the item from the list and move on

Ask questions or ask for changes at any item; the walkthrough stays on it.

/walkthrough:pause sets the walkthrough aside at its current item, so other work
can go on without the letters above being read as walkthrough marks.
/walkthrough:resume picks it up at the same item. /walkthrough:end ends the
walkthrough, keeping the marks already written.

A generated list is saved under docs/walkthroughs/ when you run /walkthrough:save or when you
first mark an item. You approve the file name before it is written. Marks go
under each item in the file, so /walkthrough:resume in a later session picks up
at the first item with no status.
