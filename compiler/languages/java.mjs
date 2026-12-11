
import path from 'node:path';

export async function runJava({
  runtimes,
  filePath,
  input,
  temporaryDirectory,
  runProcess,
  compileTimeoutMs
}) {
  const className = path.basename(filePath, '.java');

  const compilation = await runProcess(
    runtimes.javac.executable,
    ['-encoding', 'UTF-8', '-d', temporaryDirectory, filePath],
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

  const execution = await runProcess(
    runtimes.java.executable,
    ['-cp', temporaryDirectory, className],
    { input }
  );

  return {
    phase: 'execution',
    ...execution,
    compilationWarnings: compilation.stderr
  };
}
