import { rm } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'

const root = import.meta.dir
const dist = resolve(root, 'dist')
const types = resolve(dist, 'types')
const cjsTypes = resolve(dist, 'cjs-types')
const tsRoot = dirname(Bun.resolveSync('typescript/package.json', root))

async function declarations() {
  const compiler = Bun.spawn(
    [process.execPath, resolve(tsRoot, 'bin/tsc'), '-p', 'tsconfig.build.json'],
    { cwd: root, stdout: 'inherit', stderr: 'inherit' }
  )
  if ((await compiler.exited) !== 0) {
    throw new Error('TypeScript declaration build failed.')
  }

  // NodeNext resolves the same declarations under separate ESM and CJS scopes.
  const files = new Bun.Glob('**/*.d.ts').scanSync({ cwd: types })
  await Promise.all(Array.from(files, async (file) => {
    const path = resolve(types, file)
    const source = await Bun.file(path).text()
    const declaration = source.replace(/(['"])(\.\.?\/[^'"]+)\.ts\1/g, '$1$2.js$1')
    if (declaration !== source) {
      await Bun.write(path, declaration)
    }
    await Bun.write(resolve(cjsTypes, file), declaration)
  }))
  await Bun.write(resolve(cjsTypes, 'package.json'), '{"type":"commonjs"}')
}

async function bundle(format: 'esm' | 'cjs') {
  const result = await Bun.build({
    entrypoints: [resolve(root, 'src/index.ts')],
    target: 'node',
    format,
    packages: 'external',
    outdir: dist,
    naming: format === 'cjs' ? 'index.cjs' : 'index.js',
    treeShaking: true,
    // Preserve public class names and readable stack frames.
    minify: { syntax: true, whitespace: true, identifiers: false },
    emitDCEAnnotations: true
  })
  if (!result.success) {
    throw new AggregateError(result.logs, 'Build failed.')
  }
}

await rm(dist, { recursive: true, force: true })
await Promise.all([declarations(), bundle('esm'), bundle('cjs')])
console.log('Built ESM, CommonJS and declarations.')
