import { CompilerEngine } from './compiler/compiler_engine.mjs';

const engine = new CompilerEngine();

const result = await engine.run({
    language: 'java',
    filePath: './test.java'
});

console.log(result);
