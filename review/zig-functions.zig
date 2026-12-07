// Lists the functions and top-level declarations in Zig source files for the
// review checklists, read with the Zig parser in the standard library so every
// declaration form is found.
//
// Usage: zig run ~/agent-skills/review/zig-functions.zig -- <file>...
//
// Writes one tab-separated line per declaration:
//   F  <file>  <first line>  <last line>  function  <visibility>  <qualified name>
//   G  <file>  <first line>  <last line>  <kind>    <visibility>  <name>
// A global declaration's kind is struct, union, enum, opaque, variable or
// constant. Visibility is public or private. A file that does not parse as Zig
// is reported instead:
//   E  <file>  <error count>

const std = @import("std");
const Ast = std.zig.Ast;

const Span = struct {
    first: Ast.TokenIndex,
    last: Ast.TokenIndex,
};

const Function = struct {
    node: Ast.Node.Index,
    span: Span,
    name: []const u8,
    public: bool,
};

const Container = struct {
    node: Ast.Node.Index,
    span: Span,
};

const Variable = struct {
    init_node: Ast.Node.Index,
    name: []const u8,
    span: Span,
    mut_token: Ast.TokenIndex,
    public: bool,
};

const Global = struct {
    name: []const u8,
    kind: []const u8,
    span: Span,
    public: bool,
};

const Scope = union(enum) {
    container: Container,
    function: Function,
};

const TokenPosition = struct {
    offset: usize,
    span_index: usize,
    is_end: bool,
};

pub fn main(init: std.process.Init) !void {
    const gpa = init.gpa;
    const io = init.io;
    const allocator = init.arena.allocator();
    const arguments = try init.minimal.args.toSlice(allocator);

    var output: std.ArrayList(u8) = .empty;

    for (arguments[1..]) |path| {
        appendFile(gpa, io, allocator, &output, path) catch |err| {
            const line = try std.fmt.allocPrint(allocator, "E\t{s}\t{s}\n", .{ path, @errorName(err) });
            try output.appendSlice(allocator, line);
        };
    }

    try std.Io.File.stdout().writeStreamingAll(io, output.items);
}

fn appendFile(
    gpa: std.mem.Allocator,
    io: std.Io,
    allocator: std.mem.Allocator,
    output: *std.ArrayList(u8),
    path: []const u8,
) !void {
    var file_arena = std.heap.ArenaAllocator.init(gpa);
    defer file_arena.deinit();
    const file_allocator = file_arena.allocator();

    const text = try std.Io.Dir.cwd().readFileAlloc(io, path, file_allocator, .unlimited);
    const source = try file_allocator.dupeZ(u8, text);
    var tree = try Ast.parse(file_allocator, source, .zig);
    if (tree.errors.len != 0) {
        const line = try std.fmt.allocPrint(allocator, "E\t{s}\t{d}\n", .{ path, tree.errors.len });
        try output.appendSlice(allocator, line);
        return;
    }

    var functions: std.ArrayList(Function) = .empty;
    var containers: std.ArrayList(Container) = .empty;
    var variables: std.ArrayList(Variable) = .empty;
    var test_spans: std.ArrayList(Span) = .empty;

    var index: u32 = 0;
    while (index < tree.nodes.len) : (index += 1) {
        const node: Ast.Node.Index = @enumFromInt(index);
        const tag = tree.nodeTag(node);
        const tag_name = @tagName(tag);

        if (tag == .test_decl) {
            try test_spans.append(file_allocator, spanOf(tree, node));
            continue;
        }

        if (tag == .fn_decl) {
            var proto_buffer: [1]Ast.Node.Index = undefined;
            const proto = tree.fullFnProto(&proto_buffer, node) orelse continue;
            const name_token = proto.name_token orelse continue;
            try functions.append(file_allocator, .{
                .node = node,
                .span = spanOf(tree, node),
                .name = tree.tokenSlice(name_token),
                .public = proto.visib_token != null,
            });
            continue;
        }

        if (std.mem.startsWith(u8, tag_name, "container_decl") or std.mem.startsWith(u8, tag_name, "tagged_union")) {
            try containers.append(file_allocator, .{
                .node = node,
                .span = spanOf(tree, node),
            });
        }

        if (tree.fullVarDecl(node)) |declaration| {
            const init_node = declaration.ast.init_node.unwrap() orelse continue;
            const name_token = declaration.ast.mut_token + 1;
            if (name_token >= tree.tokens.len) {
                continue;
            }
            if (tree.tokenTag(name_token) != .identifier) {
                continue;
            }
            try variables.append(file_allocator, .{
                .init_node = init_node,
                .name = tree.tokenSlice(name_token),
                .span = spanOf(tree, node),
                .mut_token = declaration.ast.mut_token,
                .public = declaration.visib_token != null,
            });
        }
    }

    // A declaration at the top of the file, with nothing enclosing it, is a
    // global: a type, a constant or a variable.
    var globals: std.ArrayList(Global) = .empty;
    for (variables.items) |variable| {
        if (outerScope(functions.items, containers.items, variable.span) != null) {
            continue;
        }
        // A declaration inside a test block is local to the test.
        if (isInsideAny(test_spans.items, variable.span)) {
            continue;
        }
        // An import binding names a module, and an alias names another
        // declaration, so neither is a declaration to review.
        if (isImport(tree, variable.init_node)) {
            continue;
        }
        if (isAlias(tree, variable.init_node)) {
            continue;
        }
        try globals.append(file_allocator, .{
            .name = variable.name,
            .kind = kindOf(tree, containers.items, variable),
            .span = variable.span,
            .public = variable.public,
        });
    }

    const start_lines = try file_allocator.alloc(u32, functions.items.len);
    const end_lines = try file_allocator.alloc(u32, functions.items.len);
    const function_spans = try file_allocator.alloc(Span, functions.items.len);
    for (functions.items, 0..) |function, function_index| {
        function_spans[function_index] = function.span;
    }
    try lineNumbers(file_allocator, tree, source, function_spans, start_lines, end_lines);

    for (functions.items, 0..) |function, function_index| {
        const name = try qualifiedFunctionName(file_allocator, tree, functions.items, containers.items, variables.items, function, 0);
        const line = try std.fmt.allocPrint(
            allocator,
            "F\t{s}\t{d}\t{d}\tfunction\t{s}\t{s}\n",
            .{ path, start_lines[function_index], end_lines[function_index], visibility(function.public), name },
        );
        try output.appendSlice(allocator, line);
    }

    const global_start_lines = try file_allocator.alloc(u32, globals.items.len);
    const global_end_lines = try file_allocator.alloc(u32, globals.items.len);
    const global_spans = try file_allocator.alloc(Span, globals.items.len);
    for (globals.items, 0..) |global, global_index| {
        global_spans[global_index] = global.span;
    }
    try lineNumbers(file_allocator, tree, source, global_spans, global_start_lines, global_end_lines);

    for (globals.items, 0..) |global, global_index| {
        const line = try std.fmt.allocPrint(
            allocator,
            "G\t{s}\t{d}\t{d}\t{s}\t{s}\t{s}\n",
            .{ path, global_start_lines[global_index], global_end_lines[global_index], global.kind, visibility(global.public), global.name },
        );
        try output.appendSlice(allocator, line);
    }
}

fn visibility(public: bool) []const u8 {
    if (public) {
        return "public";
    }
    return "private";
}

// Whether a declaration's value is an import, such as `const std = @import("std")`.
fn isImport(tree: Ast, init_node: Ast.Node.Index) bool {
    const text = tree.tokenSlice(tree.nodeMainToken(init_node));
    return std.mem.eql(u8, text, "@import") or std.mem.eql(u8, text, "@cImport");
}

// Whether a declaration names another declaration, such as `const errors = utils.errors`
// or `const Alias = Thing`.
fn isAlias(tree: Ast, init_node: Ast.Node.Index) bool {
    return switch (tree.nodeTag(init_node)) {
        .identifier, .field_access => true,
        else => false,
    };
}

// The kind of a top-level declaration: the container it declares, or whether it
// is a variable or a constant.
fn kindOf(tree: Ast, containers: []const Container, variable: Variable) []const u8 {    for (containers) |container| {
        if (container.node == variable.init_node) {
            return tree.tokenSlice(tree.nodeMainToken(container.node));
        }
    }
    if (tree.tokenTag(variable.mut_token) == .keyword_var) {
        return "variable";
    }
    return "constant";
}

fn spanOf(tree: Ast, node: Ast.Node.Index) Span {
    return .{
        .first = tree.firstToken(node),
        .last = tree.lastToken(node),
    };
}

// Computes the start and end line of every span in one pass over the source,
// rather than scanning from the top of the file for every token.
fn lineNumbers(
    allocator: std.mem.Allocator,
    tree: Ast,
    source: []const u8,
    spans: []const Span,
    start_lines: []u32,
    end_lines: []u32,
) !void {
    var positions: std.ArrayList(TokenPosition) = .empty;
    for (spans, 0..) |span, span_index| {
        try positions.append(allocator, .{
            .offset = tree.tokenStart(span.first),
            .span_index = span_index,
            .is_end = false,
        });
        try positions.append(allocator, .{
            .offset = tree.tokenStart(span.last),
            .span_index = span_index,
            .is_end = true,
        });
    }
    std.mem.sort(TokenPosition, positions.items, {}, earlierPosition);

    var line: u32 = 1;
    var scanned: usize = 0;
    for (positions.items) |position| {
        while (scanned < position.offset) : (scanned += 1) {
            if (scanned < source.len and source[scanned] == '\n') {
                line += 1;
            }
        }
        if (position.is_end) {
            end_lines[position.span_index] = line;
        } else {
            start_lines[position.span_index] = line;
        }
    }
}

fn earlierPosition(_: void, left: TokenPosition, right: TokenPosition) bool {
    return left.offset < right.offset;
}

// The function's name with the names of the types and functions that enclose it.
fn qualifiedFunctionName(
    allocator: std.mem.Allocator,
    tree: Ast,
    functions: []const Function,
    containers: []const Container,
    variables: []const Variable,
    function: Function,
    depth: u32,
) std.mem.Allocator.Error![]const u8 {
    if (depth > 32) {
        return function.name;
    }
    const parent = outerScope(functions, containers, function.span) orelse return function.name;
    const prefix = try qualifiedScopeName(allocator, tree, functions, containers, variables, parent, depth + 1);
    return std.mem.join(allocator, ".", &.{ prefix, function.name });
}

fn qualifiedScopeName(
    allocator: std.mem.Allocator,
    tree: Ast,
    functions: []const Function,
    containers: []const Container,
    variables: []const Variable,
    scope: Scope,
    depth: u32,
) std.mem.Allocator.Error![]const u8 {
    switch (scope) {
        .container => |container| {
            return qualifiedContainerName(allocator, tree, functions, containers, variables, container, depth);
        },
        .function => |function| {
            return qualifiedFunctionName(allocator, tree, functions, containers, variables, function, depth);
        },
    }
}

fn qualifiedContainerName(
    allocator: std.mem.Allocator,
    tree: Ast,
    functions: []const Function,
    containers: []const Container,
    variables: []const Variable,
    container: Container,
    depth: u32,
) std.mem.Allocator.Error![]const u8 {
    if (depth > 32) {
        return "anonymous";
    }

    if (variableNameFor(variables, container)) |own| {
        const parent = outerScope(functions, containers, container.span) orelse return own;
        const prefix = try qualifiedScopeName(allocator, tree, functions, containers, variables, parent, depth + 1);
        return std.mem.join(allocator, ".", &.{ prefix, own });
    }

    // A struct a function returns has no name of its own, so it is named after
    // the function whose type it is.
    if (innermostFunctionContaining(functions, container.span)) |declaring| {
        return qualifiedFunctionName(allocator, tree, functions, containers, variables, declaring, depth + 1);
    }
    return "anonymous";
}

fn variableNameFor(variables: []const Variable, container: Container) ?[]const u8 {
    for (variables) |variable| {
        if (variable.init_node == container.node) {
            return variable.name;
        }
    }
    return null;
}

// The innermost scope that strictly contains a span.
fn outerScope(functions: []const Function, containers: []const Container, span: Span) ?Scope {
    const container = innermostContainerContaining(containers, span);
    const function = innermostFunctionContaining(functions, span);

    if (container == null and function == null) {
        return null;
    }
    if (container == null) {
        return .{ .function = function.? };
    }
    if (function == null) {
        return .{ .container = container.? };
    }
    // The scope that starts later is the inner one.
    if (container.?.span.first > function.?.span.first) {
        return .{ .container = container.? };
    }
    return .{ .function = function.? };
}

fn innermostContainerContaining(containers: []const Container, span: Span) ?Container {
    var found: ?Container = null;
    for (containers) |container| {
        if (!contains(container.span, span)) {
            continue;
        }
        if (found == null or container.span.first > found.?.span.first) {
            found = container;
        }
    }
    return found;
}

fn innermostFunctionContaining(functions: []const Function, span: Span) ?Function {
    var found: ?Function = null;
    for (functions) |function| {
        if (!contains(function.span, span)) {
            continue;
        }
        if (found == null or function.span.first > found.?.span.first) {
            found = function;
        }
    }
    return found;
}

fn contains(outer: Span, inner: Span) bool {
    return inner.first > outer.first and inner.last <= outer.last;
}

fn isInsideAny(spans: []const Span, span: Span) bool {
    for (spans) |outer| {
        if (contains(outer, span)) {
            return true;
        }
    }
    return false;
}
