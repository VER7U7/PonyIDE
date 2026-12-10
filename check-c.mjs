import { CompilerEngine } from './compiler/compiler_engine.mjs';

const engine = new CompilerEngine();

const result = await engine.run({
    language: 'c',
    filePath: './test.c',
    input: '42\n'
});

console.log(result);
