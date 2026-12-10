import { CompilerEngine } from './compiler/compiler_engine.mjs';

const fakeRuntimeManager = {
  async getLanguageRuntime() {
    return {
      ready: true,
      runtimes: [
        {
          id: 'node',
          name: 'Node.js',
          available: true,
          executable: 'nonexistent-ponyide-runtime.exe'
        }
      ]
    };
  }
};

const engine = new CompilerEngine({
  runtimeManager: fakeRuntimeManager
});

const result = await engine.run({
  language: 'javascript',
  filePath: './test.js'
});

console.log(result);
