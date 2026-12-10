import { CompilerEngine } from './compiler/compiler_engine.mjs';

const engine = new CompilerEngine();

const result = await engine.run({
    language: 'csharp',
    filePath: './test.cs'
});

console.log(result);
