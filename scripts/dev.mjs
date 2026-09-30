#!/usr/bin/env node
/**
 * Starts every app's dev server behind one command and one stream of output.
 *
 * `npm run dev --workspaces` cannot do this: it runs workspace scripts in sequence, and the
 * first dev server never returns, so the second would never start. This is deliberately not
 * `concurrently` — see the change's design D9 for why a dependency was refused here.
 */
import { spawn } from 'node:child_process';
import process from 'node:process';

const APPS = [
  { name: 'api', workspace: 'apps/api' },
  { name: 'web', workspace: 'apps/web' },
];

const SHUTDOWN_SIGNAL = 'SIGTERM';
const INTERRUPT_EXIT_CODE = 130;
const FAILURE_EXIT_CODE = 1;
const FORCE_EXIT_MS = 5000;

const NAME_WIDTH = Math.max(...APPS.map((app) => app.name.length));
const children = new Set();
let shuttingDown = false;

/** Tags every line of a child's output, so two interleaved streams stay readable. */
function forward(app, stream, target) {
  let carry = '';
  stream.on('data', (chunk) => {
    const lines = (carry + chunk.toString()).split('\n');
    carry = lines.pop() ?? '';
    for (const line of lines) {
      target.write(`[${app.name.padEnd(NAME_WIDTH)}] ${line}\n`);
    }
  });
}

/**
 * `detached` makes the child a process-group leader so the whole npm -> node tree can be
 * signalled at once. Killing npm alone leaves the server it spawned holding the port.
 */
function killTree(child) {
  try {
    process.kill(-child.pid, SHUTDOWN_SIGNAL);
  } catch {
    child.kill(SHUTDOWN_SIGNAL);
  }
}

function shutdown(exitCode) {
  if (shuttingDown) return;
  shuttingDown = true;

  const pending = [...children];
  if (pending.length === 0) {
    process.exit(exitCode);
    return;
  }

  let outstanding = pending.length;
  for (const child of pending) {
    child.once('exit', () => {
      outstanding -= 1;
      if (outstanding === 0) process.exit(exitCode);
    });
    killTree(child);
  }

  // A child that ignores SIGTERM must not strand the terminal.
  setTimeout(() => process.exit(exitCode), FORCE_EXIT_MS).unref();
}

function start(app) {
  const child = spawn('npm', ['run', 'dev', '-w', app.workspace], {
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true,
  });

  children.add(child);
  forward(app, child.stdout, process.stdout);
  forward(app, child.stderr, process.stderr);

  child.on('exit', (code, signal) => {
    children.delete(child);
    if (shuttingDown) return;

    const reason = signal === null ? `code ${code}` : `signal ${signal}`;
    process.stderr.write(`[${app.name}] exited (${reason}); stopping the rest\n`);
    shutdown(code ?? FAILURE_EXIT_CODE);
  });
}

process.on('SIGINT', () => shutdown(INTERRUPT_EXIT_CODE));
process.on('SIGTERM', () => shutdown(INTERRUPT_EXIT_CODE));

for (const app of APPS) start(app);
