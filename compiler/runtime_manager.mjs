
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { access } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { RuntimeInstaller } from './runtime_installer.mjs';

const execFileAsync = promisify(execFile);

const RUNTIME_DEFINITIONS = {
  python: {
    label: 'Python',
    candidates: ['python.exe', 'py.exe'],
    localPaths: [
      'python/python.exe',
      'python/py.exe'
    ],
    versionArgs: ['--version']
  },

  node: {
    label: 'Node.js',
    candidates: ['node.exe'],
    localPaths: ['node/node.exe'],
    versionArgs: ['--version']
  },

  gcc: {
    label: 'GCC (C)',
    candidates: ['gcc.exe'],
    localPaths: ['gcc/bin/gcc.exe'],
    versionArgs: ['--version']
  },

  gpp: {
    label: 'G++ (C++)',
    candidates: ['g++.exe'],
    localPaths: ['gcc/bin/g++.exe'],
    versionArgs: ['--version']
  },

  java: {
    label: 'Java',
    candidates: ['java.exe'],
    localPaths: ['java/bin/java.exe'],
    versionArgs: ['-version']
  },

  javac: {
    label: 'Java Compiler',
    candidates: ['javac.exe'],
    localPaths: ['java/bin/javac.exe'],
    versionArgs: ['-version']
  },

  dotnet: {
    label: '.NET SDK',
    candidates: ['dotnet.exe'],
    localPaths: ['dotnet/dotnet.exe'],
    versionArgs: ['--version']
  }
};

export class RuntimeManager {
  constructor(options = {}) {
    this.platform = options.platform ?? process.platform;

    this.appDataPath =
      options.appDataPath ??
      process.env.LOCALAPPDATA ??
      path.join(os.homedir(), 'AppData', 'Local');

    this.runtimeDirectory =
      options.runtimeDirectory ??
      path.join(this.appDataPath, 'PonyIDE', 'runtimes');
        this.installer =
      options.installer ??
      new RuntimeInstaller({
        platform: this.platform,
        appDataPath: this.appDataPath,
        runtimeDirectory: this.runtimeDirectory
      });
  }
  

  async fileExists(filePath) {
    try {
      await access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  async findInPath(executable) {
    const command = this.platform === 'win32'
      ? 'where.exe'
      : 'which';

    try {
      const { stdout } = await execFileAsync(
        command,
        [executable],
        { timeout: 5000, windowsHide: true }
      );

      return stdout
        .split(/\r?\n/)
        .map(line => line.trim())
        .find(Boolean) ?? null;
    } catch {
      return null;
    }
  }

  async getVersion(executable, args) {
    try {
      const { stdout, stderr } = await execFileAsync(
        executable,
        args,
        {
          timeout: 10000,
          windowsHide: true
        }
      );

      return `${stdout}\n${stderr}`.trim();
    } catch {
      return null;
    }
  }

  async detectRuntime(runtimeId) {
    const definition = RUNTIME_DEFINITIONS[runtimeId];

    if (!definition) {
      throw new Error(`Unknown runtime: ${runtimeId}`);
    }

    const localCandidates = definition.localPaths.map(
      relativePath => path.join(this.runtimeDirectory, relativePath)
    );

    const candidates = [
      ...localCandidates,
      ...definition.candidates
    ];

    for (const candidate of candidates) {
      const isAbsolute = path.isAbsolute(candidate);

      const executable = isAbsolute
        ? (await this.fileExists(candidate) ? candidate : null)
        : await this.findInPath(candidate);

      if (!executable) {
        continue;
      }

      let versionArgs = definition.versionArgs;

      // Windows Python Launcher requires the -3 argument.
      if (runtimeId === 'python' && path.basename(executable).toLowerCase() === 'py.exe') {
        versionArgs = ['-3', '--version'];
      }

      const version = await this.getVersion(
        executable,
        versionArgs
      );

      if (version) {
        return {
          id: runtimeId,
          name: definition.label,
          available: true,
          executable,
          version,
          source: isAbsolute ? 'managed' : 'system'
        };
      }
    }

    return {
      id: runtimeId,
      name: definition.label,
      available: false,
      executable: null,
      version: null,
      source: null
    };
  }
  async installRuntime(runtimeId, options = {}) {
    if (runtimeId !== 'python') {
      throw new Error(
        `Installation is not supported yet: ${runtimeId}`
      );
    }

    // Спочатку перевіряємо, чи середовище вже доступне.
    const existing = await this.detectRuntime(runtimeId);

    if (existing.available) {
      return existing;
    }

    // Запускаємо встановлення тільки після дозволу користувача.
    const installation = await this.installer.installPython({
      onProgress: options.onProgress
    });

    // Повторно перевіряємо встановлене середовище.
    const detected = await this.detectRuntime(runtimeId);

    if (!detected.available) {
      throw new Error(
        'Python installation completed, but runtime was not detected.'
      );
    }

    return {
      ...detected,
      installation
    };
  }
  async checkAll() {
    const results = await Promise.all(
      Object.keys(RUNTIME_DEFINITIONS).map(
        runtimeId => this.detectRuntime(runtimeId)
      )
    );

    return Object.fromEntries(
      results.map(result => [result.id, result])
    );
  }

  async getLanguageRuntime(language) {
    const mapping = {
      python: ['python'],
      javascript: ['node'],
      c: ['gcc'],
      cpp: ['gpp'],
      java: ['java', 'javac'],
      csharp: ['dotnet']
    };

    const runtimeIds = mapping[language];

    if (!runtimeIds) {
      throw new Error(`Unsupported language: ${language}`);
    }

    const results = await Promise.all(
      runtimeIds.map(id => this.detectRuntime(id))
    );

    return {
      language,
      ready: results.every(runtime => runtime.available),
      runtimes: results
    };
  }
}
