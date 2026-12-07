# source-functions.ts

Finds the functions and global declarations in a repository's source. It is a module for `update-checklist.ts` and `next-unchecked.ts`, not a command.

It walks the repository, skipping tests, `build.zig`, `scripts` directories, dependencies, build output, copies of the source and anything in the ignore list. Files are grouped under the package, app or library that owns them: the nearest directory above the file with `package.json`, `build.zig.zon` or `build.zig`, the repository root package when the root has one of those, or the file's top directory.

Zig files are read with the Zig parser in the standard library, by `zig-functions.zig`. Functions are named after the struct, union or enum that encloses them, and a type declared inside a function carries the function's name. `extern` declarations and test blocks carry no function body to review, so they are skipped. A declaration at the top of the file is listed as a global of its kind: `struct`, `union`, `enum`, `opaque`, `variable` or `constant`. An `@import` binding is not listed.

TypeScript files are read with TypeScript's own parser. It records every function with a name and a body: function declarations, methods, constructors, getters and setters, class and object properties that hold a function, and arrow or function expressions bound to a variable. Each one is named after the names that enclose it, such as `Counter.increment` or `stories.render`. An anonymous callback has no name to review, so it is skipped. A getter and a setter of the same property are named `name.get` and `name.set`. At the top of the file it also records a class, interface, type, enum, namespace or variable as a global of its kind. A type that only names another type, such as `type Alias = OtherType`, and a value that only names another declaration are skipped as aliases.

A global's checklist entry shows its name and kind, such as `Thing (struct)`. When two entries in one file share a label, each repeat after the first is numbered in source order.

TypeScript is loaded from the repository's own install, so the repository needs `typescript` in its `node_modules`.

Every entry carries its line range.

## Exports

- `findSourcePackages(repoDir, typeScriptSearchDirs, ignore)`: every package in the repository, its source files and each file's entries. The search directories are where a TypeScript install is looked for. The ignore list holds bare names, which match a file or directory of that name anywhere, and paths, which match from the repository root or this repository.
- `itemLabel(item)`: the name a checklist entry shows.
