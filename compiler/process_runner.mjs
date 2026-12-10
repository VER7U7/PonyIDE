
import { spawn } from 'node:child_process';

export class ProcessRunner {
  constructor({
    defaultTimeoutMs = 10000,
    maxOutputBytes = 1024 * 1024
  } = {}) {
    this.defaultTimeoutMs = defaultTimeoutMs;
    this.maxOutputBytes = maxOutputBytes;
  }

  run({
    executable,
    args = [],
    cwd,
    input = '',
    timeoutMs = this.defaultTimeoutMs,
    maxOutputBytes = this.maxOutputBytes,
    env,
    keepStdinOpen = false,
    onStdout,
    onStderr,
    onProcess
  } = {}) {
    if (typeof executable !== 'string' || !executable.trim()) {
      throw new TypeError('Executable must be a non-empty string.');
    }

    if (!Array.isArray(args) || !args.every(arg => typeof arg === 'string')) {
      throw new TypeError('Arguments must be an array of strings.');
    }

    if (typeof input !== 'string' && !Buffer.isBuffer(input)) {
      throw new TypeError('Input must be a string or Buffer.');
    }

    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
      throw new RangeError('Timeout must be a positive number.');
    }

    if (!Number.isInteger(maxOutputBytes) || maxOutputBytes <= 0) {
      throw new RangeError('Maximum output size must be a positive integer.');
    }

    return new Promise((resolve, reject) => {
      let child;
      let timer;
      let settled = false;
      let timedOut = false;
      let outputLimitExceeded = false;
      let totalOutputBytes = 0;

      const stdoutChunks = [];
      const stderrChunks = [];

      const finish = (error, result) => {
        if (settled) return;

        settled = true;
        clearTimeout(timer);

        if (error) {
          reject(error);
        } else {
          resolve(result);
        }
      };

      const collectOutput = (chunks, data, callback) => {
        if (outputLimitExceeded) return;

        const remaining = maxOutputBytes - totalOutputBytes;
        const accepted = data.subarray(0, Math.max(0, remaining));

        if (accepted.length > 0) {
          chunks.push(accepted);
          totalOutputBytes += accepted.length;

          if (typeof callback === 'function') {
            callback(accepted.toString('utf8'));
          }
        }

        if (data.length > remaining) {
          outputLimitExceeded = true;
          child.kill('SIGKILL');
        }
      };

      try {
        child = spawn(executable, args, {
          cwd,
          env: env ? { ...process.env, ...env } : process.env,
          shell: false,
          windowsHide: true,
          stdio: ['pipe', 'pipe', 'pipe']
        });
      } catch (error) {
        finish(error);
        return;
      }

      child.stdout.on('data', data => {
        collectOutput(stdoutChunks, data, onStdout);
      });

      child.stderr.on('data', data => {
        collectOutput(stderrChunks, data, onStderr);
      });

      child.stdin.on('error', () => {
        // The process may close stdin before receiving all input.
      });

      child.on('error', error => {
        finish(error);
      });

      timer = setTimeout(() => {
        timedOut = true;
        child.kill('SIGKILL');
      }, timeoutMs);

      child.on('close', (exitCode, signal) => {
        finish(null, {
          exitCode,
          signal,
          stdout: Buffer.concat(stdoutChunks).toString('utf8'),
          stderr: Buffer.concat(stderrChunks).toString('utf8'),
          timedOut,
          outputLimitExceeded
        });
      });

      // API керування запущеним процесом.
      if (typeof onProcess === 'function') {
        onProcess({
          pid: child.pid,

          write: data => {
            if (!child.stdin.destroyed && child.stdin.writable) {
              child.stdin.write(data);
            }
          },

          end: data => {
            if (!child.stdin.destroyed && child.stdin.writable) {
              child.stdin.end(data);
            }
          },

          kill: () => {
            child.kill();
          }
        });
      }

      if (keepStdinOpen) {
        if (input.length > 0) {
          child.stdin.write(input);
        }
      } else {
        child.stdin.end(input);
      }
    });
  }
}
