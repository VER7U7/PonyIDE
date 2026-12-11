
import path from 'node:path';
import { copyFile, writeFile } from 'node:fs/promises';

export async function runCSharp({
  runtimes,
  filePath,
  input,
  temporaryDirectory,
  runProcess,
  compileTimeoutMs
}) {
  const projectPath = path.join(temporaryDirectory, 'PonyIDE.csproj');
  const sourcePath = path.join(temporaryDirectory, 'Program.cs');

  const projectFile = `
<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <OutputType>Exe</OutputType>
    <TargetFramework>net10.0</TargetFramework>
    <ImplicitUsings>enable</ImplicitUsings>
    <Nullable>enable</Nullable>
  </PropertyGroup>
</Project>`;

  await writeFile(projectPath, projectFile.trim(), 'utf8');
  await copyFile(filePath, sourcePath);

  return {
    phase: 'execution',
    ...await runProcess(
      runtimes.dotnet.executable,
      [
        'run',
        '--project',
        projectPath,
        '--no-launch-profile',
        '--verbosity',
        'quiet'
      ],
      {
        cwd: temporaryDirectory,
        input,
        timeoutMs: compileTimeoutMs
      }
    )
  };
}
