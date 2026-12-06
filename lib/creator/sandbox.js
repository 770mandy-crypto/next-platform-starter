// Sandbox: runs the in-memory checks of generated code in a child process.
//
// The child starts with an empty environment (no tokens, no database URL) and
// Node's permission model on: it cannot read or write files, start processes,
// or load modules from outside the creator folder. It is killed after a timeout
// and its output is capped. Node 22 does not restrict network access under the
// permission model, so network isolation needs the OS (see NETWORK_ISOLATED).
//
// The database checks are not sandboxed: they need a live connection, and they
// run only on code that has already passed here.

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The runner is a separate file that Node runs directly. Bundlers move this
// module, so the folder is looked up next to it first, then in the project
// (CREATOR_RUNNER_DIR overrides both).
function runnerDir() {
    if (process.env.CREATOR_RUNNER_DIR) return path.resolve(process.env.CREATOR_RUNNER_DIR);
    const here = path.dirname(fileURLToPath(import.meta.url));
    if (existsSync(path.join(here, 'sandbox-runner.mjs'))) return here;
    return path.join(process.cwd(), 'lib', 'creator');
}
const DIR = runnerDir();
const RUNNER = path.join(DIR, 'sandbox-runner.mjs');

export const SANDBOX_TIMEOUT_MS = 20_000;
const MAX_OUTPUT_CHARS = 2_000_000;

const failed = (id, message) => ({ passed: false, failures: [{ id, message }], checked: [] });

// Whether the OS offers `unshare` (Linux). Network isolation uses an empty
// network namespace, so the checks cannot reach anything, not even loopback.
// CREATOR_SANDBOX_NETNS=off turns it off.
function unshareAvailable() {
    if (process.env.CREATOR_SANDBOX_NETNS === 'off') return false;
    return (process.env.PATH || '').split(path.delimiter).some((dir) => dir && existsSync(path.join(dir, 'unshare')));
}

function command(useNetns) {
    const node = [process.execPath, '--permission', `--allow-fs-read=${DIR}/*`, RUNNER];
    return useNetns ? { file: 'unshare', args: ['-rn', ...node] } : { file: node[0], args: node.slice(1) };
}

// Runs the checks; returns the usual { passed, failures, checked } plus
// `sandbox.network`: 'isolated' or 'shared', so the log says what ran.
export async function runSandboxedChecks(spec, files, { timeoutMs = SANDBOX_TIMEOUT_MS } = {}) {
    const netns = unshareAvailable();
    const first = await runOnce(spec, files, { timeoutMs, useNetns: netns });
    if (netns && first.failures?.[0]?.id === 'sandbox:crashed' && /unshare/.test(first.failures[0].message)) {
        // The namespace could not be created here: run without it and say so.
        return { ...(await runOnce(spec, files, { timeoutMs, useNetns: false })), sandbox: { network: 'shared' } };
    }
    return { ...first, sandbox: { network: netns ? 'isolated' : 'shared' } };
}

function runOnce(spec, files, { timeoutMs, useNetns }) {
    return new Promise((resolve) => {
        let stdout = '';
        let stderr = '';
        let settled = false;
        const finish = (result) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolve(result);
        };
        const { file, args } = command(useNetns);
        const child = spawn(file, args, { env: {}, cwd: DIR, stdio: ['pipe', 'pipe', 'pipe'] });
        const timer = setTimeout(() => {
            child.kill('SIGKILL');
            finish(failed('sandbox:timeout', `the checks ran longer than ${Math.round(timeoutMs / 1000)}s and were stopped`));
        }, timeoutMs);

        child.stdout.on('data', (chunk) => {
            stdout += chunk;
            if (stdout.length > MAX_OUTPUT_CHARS) {
                child.kill('SIGKILL');
                finish(failed('sandbox:output', 'the checks produced too much output'));
            }
        });
        child.stderr.on('data', (chunk) => {
            stderr = (stderr + chunk).slice(-2000);
        });
        child.on('error', (error) => finish(failed('sandbox:error', `could not start the checks: ${error.message}`)));
        child.on('close', () => {
            try {
                finish(JSON.parse(stdout));
            } catch {
                const lines = stderr.split('\n').map((line) => line.trim()).filter(Boolean);
                const reason = lines.find((line) => /unshare/.test(line))
                    || lines.find((line) => /Error|Cannot|denied|restricted/.test(line))
                    || lines[0]
                    || 'no output';
                finish(failed('sandbox:crashed', `the checks crashed: ${reason}`));
            }
        });
        child.stdin.on('error', () => {});
        child.stdin.end(JSON.stringify({ spec, files }));
    });
}
