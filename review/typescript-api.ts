// The parts of the TypeScript compiler API the review scanner uses. They are
// declared here so the scanner and the test fakes share one shape.

export interface ITypeScriptNode {
    kind: number;
    name?: ITypeScriptNode;
    body?: ITypeScriptNode;
    initializer?: ITypeScriptNode;
    type?: ITypeScriptNode;
    text?: string;
    getStart(sourceFile: ITypeScriptSourceFile): number;
    getEnd(): number;
}

export interface ITypeScriptSourceFile extends ITypeScriptNode {
    getLineAndCharacterOfPosition(position: number): { line: number };
}

export interface ITypeScriptSyntaxKind {
    Identifier: number;
    FunctionDeclaration: number;
    ClassDeclaration: number;
    ClassExpression: number;
    InterfaceDeclaration: number;
    TypeAliasDeclaration: number;
    EnumDeclaration: number;
    ModuleDeclaration: number;
    VariableDeclaration: number;
    MethodDeclaration: number;
    Constructor: number;
    GetAccessor: number;
    SetAccessor: number;
    PropertyDeclaration: number;
    PropertyAssignment: number;
    ArrowFunction: number;
    FunctionExpression: number;
    TypeReference: number;
    PropertyAccessExpression: number;
}

export interface ITypeScript {
    ScriptTarget: { Latest: number };
    SyntaxKind: ITypeScriptSyntaxKind;
    createSourceFile(fileName: string, text: string, target: number, setParentNodes: boolean): ITypeScriptSourceFile;
    forEachChild(node: ITypeScriptNode, visit: (child: ITypeScriptNode) => void): void;
}
