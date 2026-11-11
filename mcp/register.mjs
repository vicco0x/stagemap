import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';

const root=fileURLToPath(new URL('../',import.meta.url));
const bundled='/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex';
const command=process.env.CODEX_BIN||(existsSync(bundled)?bundled:'codex');
execFileSync(command,['mcp','add','stagemap','--',process.execPath,resolve(root,'node_modules/tsx/dist/cli.mjs'),resolve(root,'mcp/server.ts')],{stdio:'inherit'});
console.log('StageMap MCP registrato. Se non compare fra gli strumenti, riavvia Codex.');
