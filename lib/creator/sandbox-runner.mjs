// Runs inside the sandbox child process (see sandbox.js). Reads { spec, files }
// as JSON from stdin, runs the in-memory checks, and writes the result to stdout.
import { runChecks } from './checks.js';

let input = '';
process.stdin.setEncoding('utf8');
for await (const chunk of process.stdin) input += chunk;

const { spec, files } = JSON.parse(input);
const result = await runChecks(spec, files);
process.stdout.write(JSON.stringify(result));
