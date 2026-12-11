
import path from 'node:path';

export async function runCpp({
  runtimes,
  filePath,
  input,
  temporaryDirectory,
  runProcess,
  compileTimeoutMs
}) {
  const outputPath = path.join(
    temporaryDirectory,
    process.platform === 'win32' ? 'program.exe' : 'program'
  );

  const compilation = await runProcess(
    runtimes.gpp.executable,
    ['-std=c++20', '-Wall', '-Wextra', filePath, '-o', outputPath],
    { timeoutMs: compileTimeoutMs }
  );

  if (
    compilation.exitCode !== 0 ||
    compilation.timedOut ||
    compilation.outputLimitExceeded
  ) {
    return {
      phase: 'compilation',
      ...compilation
    };
  }

  const execution = await runProcess(outputPath, [], {
    input,
    keepStdinOpen: true
  });

  return {
    phase: 'execution',
    ...execution,
    compilationWarnings: compilation.stderr
  };
}
