import * as ts from 'typescript'

export type TypeEnv = {
  /** path of the lib the program starts from, e.g. `/lib/lib.es2022.d.ts` */
  defaultLib: string
  /** absolute in-memory path -> file contents */
  files: Record<string, string>
}

const USER_FILE = '/user.ts'

/**
 * The declaration appended to the player's source. Naming the type and then
 * asking the checker what it is beats walking `schema`'s own type, which for
 * Zod is a deep generic instantiation whose `typeToString` is unreadable.
 */
const PROBE = '\n\ntype __Inferred = z.infer<typeof schema>\n'

const COMPILER_OPTIONS: ts.CompilerOptions = {
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  strict: true,
  noEmit: true,
  skipLibCheck: true,
  // Zod's declarations are the thing being resolved; a missing lib would make
  // every type collapse to `any`, which looks like a working panel and is not.
  noLib: false,
}

/**
 * Builds a reusable `z.infer<typeof schema>` -> string extractor over an
 * in-memory file system.
 *
 * Reusable on purpose: constructing the program over Zod's whole declaration
 * tree is by far the slowest thing the worker does, and passing the previous
 * program as `oldProgram` lets TypeScript reuse every source file that did not
 * change — which is all of them except the player's.
 */
export function createTypeExtractor(env: TypeEnv): (source: string) => string | null {
  const sourceFileCache = new Map<string, ts.SourceFile>()
  let previousProgram: ts.Program | undefined

  const readStatic = (fileName: string): string | undefined => env.files[fileName]

  function staticSourceFile(fileName: string): ts.SourceFile | undefined {
    const cached = sourceFileCache.get(fileName)
    if (cached) return cached
    const text = readStatic(fileName)
    if (text === undefined) return undefined
    const file = ts.createSourceFile(fileName, text, ts.ScriptTarget.ES2022, true)
    sourceFileCache.set(fileName, file)
    return file
  }

  return function extract(source: string): string | null {
    const userText = source + PROBE
    const userFile = ts.createSourceFile(USER_FILE, userText, ts.ScriptTarget.ES2022, true)

    const host: ts.CompilerHost = {
      getSourceFile: (fileName) =>
        fileName === USER_FILE ? userFile : staticSourceFile(fileName),
      getDefaultLibFileName: () => env.defaultLib,
      getDefaultLibLocation: () => '/lib',
      writeFile: () => undefined,
      getCurrentDirectory: () => '/',
      getCanonicalFileName: (fileName) => fileName,
      useCaseSensitiveFileNames: () => true,
      getNewLine: () => '\n',
      fileExists: (fileName) => fileName === USER_FILE || readStatic(fileName) !== undefined,
      readFile: (fileName) => (fileName === USER_FILE ? userText : readStatic(fileName)),
      directoryExists: () => true,
      getDirectories: () => [],
    }

    let program: ts.Program
    try {
      program = ts.createProgram({
        rootNames: [USER_FILE],
        options: COMPILER_OPTIONS,
        host,
        ...(previousProgram ? { oldProgram: previousProgram } : {}),
      })
    } catch {
      return null
    }
    previousProgram = program

    // Syntax errors mean the probe may not even have parsed. Semantic errors
    // are tolerated: a half-written schema still has a type worth showing, and
    // the panel is guidance, not grading.
    if (program.getSyntacticDiagnostics(userFile).length > 0) return null

    const checker = program.getTypeChecker()
    const file = program.getSourceFile(USER_FILE)
    if (!file) return null

    let alias: ts.TypeAliasDeclaration | undefined
    for (const statement of file.statements) {
      if (ts.isTypeAliasDeclaration(statement) && statement.name.text === '__Inferred') {
        alias = statement
      }
    }
    if (!alias) return null

    // If `schema` never resolved, `z.infer<typeof schema>` lands on `any` or
    // `error`. Reporting that as the player's inferred type would be a lie, so
    // check the export exists before trusting the probe.
    const moduleSymbol = checker.getSymbolAtLocation(file)
    const exported = moduleSymbol ? checker.getExportsOfModule(moduleSymbol) : []
    if (!exported.some((symbol) => symbol.name === 'schema')) return null

    const type = checker.getTypeAtLocation(alias.type)
    if (type.flags & ts.TypeFlags.Any) return null

    const printed = checker.typeToString(
      type,
      alias,
      ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.InTypeAlias,
    )
    return printed.length > 0 ? printed : null
  }
}
