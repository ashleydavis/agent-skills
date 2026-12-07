# zig-functions.zig

Lists the functions and top-level declarations in Zig source files for the review checklists. It reads each file with `std.zig.Ast`, the Zig parser in the standard library, so a declaration is found the way the compiler sees it.

## Usage

```bash
zig run ~/agent-skills/review/zig-functions.zig -- <file>...
```

- `<file>...`: the Zig files to read, normally passed by `source-functions.ts`.

## Output

One line per declaration, tab separated:

```
F  <file>  <first line>  <last line>  function  <visibility>  <qualified name>
G  <file>  <first line>  <last line>  <kind>    <visibility>  <name>
```

Visibility is `public` or `private`, taken from the `pub` keyword. A function's qualified name is its own name with the names of the types and functions that enclose it, such as `Thing.init` or `Wrapper.get`. A type a function returns is named after that function. `extern` declarations and test blocks are skipped because they have no function body.

A `G` line is a declaration at the top of the file with nothing enclosing it, and its kind is `struct`, `union`, `enum`, `opaque`, `variable` or `constant`. An `@import` binding, an alias such as `const errors = utils.errors` and a declaration inside a test block are skipped.

A file that does not parse as Zig is reported instead:

```
E  <file>  <error count>
```
