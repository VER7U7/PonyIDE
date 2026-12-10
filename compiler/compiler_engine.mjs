
import { mkdtemp, rm, access } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';

import { RuntimeManager } from './runtime_manager.mjs';
import { ProcessRunner } from './process_runner.mjs';

import { runJavaScript } from './languages/javascript.mjs';
import { runPython } from './languages/python.mjs';
import { runC } from './languages/c.mjs';
import { runCpp } from './languages/cpp.mjs';
import { runJava } from './languages/java.mjs';
import { runCSharp } from './languages/csharp.mjs';

const LANGUAGE_EXTENSIONS = {
  javascript: ['.js', '.mjs', '.cjs'],
  python: ['.py'],
  c: ['.c'],
  cpp: ['.cpp', '.cc', '.cxx'],
  java: ['.java'],
  csharp: ['.cs']
};

export class CompilerEngine {
  constructor(options = {}) {
    this.runtimeManager =
      options.runtimeManager ?? new RuntimeManager();

    this.processRunner =
      options.processRunner ?? new ProcessRunner();

    this.compileTimeoutMs = options.compileTimeoutMs ?? 120000;
  }

  async run({
    language,
    filePath,
    input = '',
    cwd,
    timeoutMs = 10000
  } = {}) {
    if (!filePath) {
      throw new Error('File path is required.');
    }

    const absolutePath = path.resolve(filePath);
    await this.validateFile(language, absolutePath);
    const workingDirectory = cwd
      ? path.resolve(cwd)
      : path.dirname(absolutePath);

    const runtime = await this.runtimeManager.getLanguageRuntime(language);

    if (!runtime.ready) {
      return {
        success: false,
        phase: 'runtime',
        language,
        error: this.getMissingRuntimeMessage(runtime),
        missingRuntimes: runtime.runtimes
          .filter(item => !item.available)
          .map(item => item.name)
      };
    }

    const temporaryDirectory = await mkdtemp(
      path.join(os.tmpdir(), 'ponyide-')
    );

    
try {
  const result = await this.execute({
    language,
    filePath: absolutePath,
    workingDirectory,
    temporaryDirectory,
    runtime,
    input,
    timeoutMs
  });

  return {
    success: result.exitCode === 0 &&
      !result.timedOut &&
      !result.outputLimitExceeded,
    phase: result.phase,
    ...result
  };
} catch (error) {
  return {
    success: false,
    phase: 'process',
    language,
    error: error.message,
    errorCode: error.code ?? null,
    exitCode: null,
    signal: null,
    stdout: '',
    stderr: '',
    timedOut: false,
    outputLimitExceeded: false
  };
} finally {
  await rm(temporaryDirectory, {
    recursive: true,
    force: true
  });
}

  }
  async validateFile(language, filePath) {
  const extensions = LANGUAGE_EXTENSIONS[language];

  if (!extensions) {
    throw new Error(`Unsupported language: ${language}`);
  }

  try {
    await access(filePath);
  } catch {
    throw new Error(`File does not exist: ${filePath}`);
  }

  const extension = path.extname(filePath).toLowerCase();

  if (!extensions.includes(extension)) {
    throw new Error(
      `Invalid file extension "${extension}" for language "${language}".`
    );
  }
}
  getMissingRuntimeMessage(runtime) {
    const names = runtime.runtimes
      .filter(item => !item.available)
      .map(item => item.name);
    return `Необхідно встановити: ${names.join(', ')}.`;
  }

  async execute(options) {
    const {
      language,
      filePath,
      workingDirectory,
      temporaryDirectory,
      runtime,
      input,
      timeoutMs
    } = options;

    const runtimes = Object.fromEntries(
      runtime.runtimes.map(item => [item.id, item])
    );

    const runProcess = (executable, args, options = {}) =>
      this.processRunner.run({
        executable,
        args,
        cwd: options.cwd ?? workingDirectory,
        input: options.input ?? '',
        timeoutMs: options.timeoutMs ?? timeoutMs
      });

    // Python
    if (language === 'python') {
      return runPython({
        runtimes,
        filePath,
        input,
        runProcess
      });
    }

    // JavaScript
    if (language === 'javascript') {
      return runJavaScript({
        runtimes,
        filePath,
        input,
        runProcess
      });
    }

    // C
    if (language === 'c') {
      return runC({
        runtimes,
        filePath,
        input,
        temporaryDirectory,
        runProcess,
        compileTimeoutMs: this.compileTimeoutMs
      });
    }

    // C++
    if (language === 'cpp') {
      return runCpp({
        runtimes,
        filePath,
        input,
        temporaryDirectory,
        runProcess,
        compileTimeoutMs: this.compileTimeoutMs
      });
    }

    // Java
    if (language === 'java') {
      return runJava({
        runtimes,
        filePath,
        input,
        temporaryDirectory,
        runProcess,
        compileTimeoutMs: this.compileTimeoutMs
      });
    }

    // C#
    if (language === 'csharp') {
      return runCSharp({
        runtimes,
        filePath,
        input,
        temporaryDirectory,
        runProcess,
        compileTimeoutMs: this.compileTimeoutMs
      });
    }

    throw new Error(`Unsupported language: ${language}`);
  }
}
