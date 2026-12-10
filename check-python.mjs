import { CompilerEngine } from './compiler/compiler_engine.mjs';

const engine = new CompilerEngine();

const result = await engine.run({
    language: 'python',
    filePath: './test.py'
});

console.log(result);
