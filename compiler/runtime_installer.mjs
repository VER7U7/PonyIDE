import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import {
  mkdir,
  rm,
  stat
} from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import path from 'node:path';
import os from 'node:os';

const execFileAsync = promisify(execFile);

const PYTHON_RELEASE = {
  version: '3.14.11',
  url: 'https://www.python.org/ftp/python/3.14.11/python-3.14.11-amd64.exe',
  fileName: 'python-3.14.11-amd64.exe',
  maxDownloadSize: 100 * 1024 * 1024
};

export class RuntimeInstaller {
  constructor(options = {}) {
    this.platform = options.platform ?? process.platform;

    this.appDataPath =
      options.appDataPath ??
      process.env.LOCALAPPDATA ??
      path.join(os.homedir(), 'AppData', 'Local');

    this.runtimeDirectory =
      options.runtimeDirectory ??
      path.join(this.appDataPath, 'PonyIDE', 'runtimes');

    this.downloadDirectory = path.join(
      this.runtimeDirectory,
      '.downloads'
    );
  }

    async downloadFile(url, destination, onProgress) {
    const parsedUrl = new URL(url);

    if (
      parsedUrl.protocol !== 'https:' ||
      parsedUrl.hostname !== 'www.python.org'
    ) {
      throw new Error('Untrusted download URL.');
    }

    const response = await fetch(url, {
      signal: AbortSignal.timeout(10 * 60 * 1000),
      redirect: 'follow'
    });

    if (!response.ok || !response.body) {
      throw new Error(
        `Download failed: HTTP ${response.status}`
      );
    }

    const finalUrl = new URL(response.url);

    if (
      finalUrl.protocol !== 'https:' ||
      finalUrl.hostname !== 'www.python.org'
    ) {
      throw new Error('Unexpected download destination.');
    }

    const contentLength = Number(
      response.headers.get('content-length') ?? 0
    );

    if (contentLength > PYTHON_RELEASE.maxDownloadSize) {
      throw new Error('Installer file is too large.');
    }

    let downloaded = 0;
    const reader = response.body.getReader();

    const source = Readable.from((async function* () {
      try {
        while (true) {
          const { done, value } = await reader.read();

          if (done) break;

          downloaded += value.length;

          if (downloaded > PYTHON_RELEASE.maxDownloadSize) {
            throw new Error('Download size limit exceeded.');
          }

          onProgress?.({
            stage: 'downloading',
            downloaded,
            total: contentLength || null
          });

          yield Buffer.from(value);
        }
      } finally {
        reader.releaseLock();
      }
    })());

    try {
      await pipeline(
        source,
        createWriteStream(destination)
      );
    } catch (error) {
      await rm(destination, { force: true });
      throw error;
    }

    const fileInfo = await stat(destination);

    if (fileInfo.size === 0) {
      throw new Error('Downloaded installer is empty.');
    }

    return destination;
  }

  async verifyWindowsSignature(filePath) {
    if (this.platform !== 'win32') {
      throw new Error(
        'Authenticode verification is only supported on Windows.'
      );
    }

    const escapedPath = filePath.replace(/'/g, "''");

    const script = [
      `$signature = Get-AuthenticodeSignature -LiteralPath '${escapedPath}'`,
      "$valid = $signature.Status -eq 'Valid'",
      "$publisher = $signature.SignerCertificate.Subject",
      "$trusted = $publisher -match 'Python Software Foundation'",
      "if ($valid -and $trusted) { exit 0 }",
      "Write-Error 'Invalid installer signature or publisher.'",
      'exit 1'
    ].join('; ');

    try {
      await execFileAsync(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          script
        ],
        {
          timeout: 30000,
          windowsHide: true
        }
      );
    } catch {
      throw new Error(
        'Python installer signature verification failed.'
      );
    }

    return true;
  }

  async installPython(options = {}) {
    if (this.platform !== 'win32') {
      throw new Error(
        'Python installation currently supports Windows only.'
      );
    }

    if (process.arch !== 'x64') {
      throw new Error(
        'This Python installer currently supports x64 Windows only.'
      );
    }

    // Викликати цей метод лише після підтвердження користувача.
    const onProgress = options.onProgress;

    const installDirectory = path.join(
      this.runtimeDirectory,
      'python'
    );

    const installerPath = path.join(
      this.downloadDirectory,
      PYTHON_RELEASE.fileName
    );

    const logPath = path.join(
      this.downloadDirectory,
      'python-install.log'
    );

    await mkdir(this.downloadDirectory, {
      recursive: true
    });

    await mkdir(this.runtimeDirectory, {
      recursive: true
    });

    try {
      onProgress?.({
        stage: 'preparing',
        message: 'Preparing Python installation.'
      });

      await this.downloadFile(
        PYTHON_RELEASE.url,
        installerPath,
        onProgress
      );

      onProgress?.({
        stage: 'verifying',
        message: 'Verifying digital signature.'
      });

      await this.verifyWindowsSignature(installerPath);

      onProgress?.({
        stage: 'installing',
        message: 'Installing Python.'
      });

      await execFileAsync(
        installerPath,
        [
          '/quiet',
          'InstallAllUsers=0',
          `TargetDir=${installDirectory}`,
          'Include_pip=1',
          'Include_launcher=0',
          'Include_test=0',
          'PrependPath=0',
          'Shortcuts=0',
          `/log`,
          logPath
        ],
        {
          timeout: 10 * 60 * 1000,
          windowsHide: true,
          maxBuffer: 10 * 1024 * 1024
        }
      );

      const pythonExecutable = path.join(
        installDirectory,
        'python.exe'
      );

      const { stdout, stderr } = await execFileAsync(
        pythonExecutable,
        ['--version'],
        {
          timeout: 10000,
          windowsHide: true
        }
      );

      const version = `${stdout}\n${stderr}`.trim();

      onProgress?.({
        stage: 'completed',
        message: 'Python installed successfully.'
      });

      return {
        id: 'python',
        name: 'Python',
        version,
        executable: pythonExecutable,
        directory: installDirectory,
        source: 'managed',
        available: true
      };
    } catch (error) {
      throw new Error(
        `Python installation failed: ${error.message}`,
        { cause: error }
      );
    } finally {
      await rm(installerPath, { force: true }).catch(() => {});
    }
  }
}