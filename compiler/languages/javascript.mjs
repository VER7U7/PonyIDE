export async function runJavaScript({
  runtimes,
  filePath,
  input,
  runProcess
}) {
  return {
    phase: 'execution',
    ...await runProcess(
      runtimes.node.executable,
      [filePath],
      {
        input,
        keepStdinOpen: true
      }
    )
  };
}