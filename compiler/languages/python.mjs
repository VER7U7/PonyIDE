import path from 'node:path';

export async function runPython({
  runtimes,
  filePath,
  input,
  runProcess
}) {
  const python = runtimes.python;
  const args = [];

  if (path.basename(python.executable).toLowerCase() === 'py.exe') {
    args.push('-3');
  }

  args.push('-u', filePath);

  return {
    phase: 'execution',
    ...await runProcess(python.executable, args, {
      input,
      keepStdinOpen: true
    })
  };
}