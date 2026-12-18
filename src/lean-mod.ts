import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

export const LEAN_MOD_FILE = "pi-lean-mode.ts";
export const SYSTEM_PROMPT_FILE = "system-prompt.txt";

const activeTempDirs = new Set<string>();
let exitHookRegistered = false;

function registerExitCleanup(): void {
	if (exitHookRegistered) return;
	exitHookRegistered = true;
	process.once("exit", () => {
		for (const dir of activeTempDirs) {
			try {
				rmSync(dir, { recursive: true, force: true });
			} catch {
				// Best-effort cleanup on process exit.
			}
		}
		activeTempDirs.clear();
	});
}

/** Whether lean mode is active; `CMDCODE_BRIDGE_CMD_LOOP=1` opts out to the legacy `cmd` native loop. */
export function isLeanMode(env: Record<string, string | undefined>): boolean {
	return env.CMDCODE_BRIDGE_CMD_LOOP !== "1";
}

/**
 * Write `system-prompt.txt` and `pi-lean-mode.ts` into `dir` with mode `0o600`.
 * Returns the absolute path to `pi-lean-mode.ts`.
 */
export function writeLeanMod(
	dir: string,
	options: { systemPrompt?: string; serverName?: string },
): string {
	const resolvedDir = path.resolve(dir);
	const promptPath = path.join(resolvedDir, SYSTEM_PROMPT_FILE);
	const modPath = path.join(resolvedDir, LEAN_MOD_FILE);

	writeFileSync(promptPath, options.systemPrompt ?? "", { encoding: "utf8", mode: 0o600 });

	const toolFilterBlock = options.serverName
		? [
				`\t\t\tconst PREFIX = ${JSON.stringify(`mcp__${options.serverName}__`)};`,
				`\t\t\tconst keep = cmd.getAllTools().filter((t: string) => t.startsWith(PREFIX));`,
				`\t\t\tcmd.setActiveTools(keep);`,
			].join("\n")
		: `\t\t\tcmd.setActiveTools([]);`;

	const modSource = [
		`import fs from "node:fs";`,
		``,
		`let systemPrompt = "";`,
		`try {`,
		`\tsystemPrompt = fs.readFileSync(${JSON.stringify(promptPath)}, "utf8");`,
		`} catch {`,
		`\tsystemPrompt = "";`,
		`}`,
		``,
		`export default function (cmd: any): void {`,
		`\tcmd.hooks({`,
		`\t\ttransformSystemPrompt() {`,
		toolFilterBlock,
		`\t\t\treturn systemPrompt || " ";`,
		`\t\t},`,
		`\t});`,
		`}`,
		``,
	].join("\n");

	writeFileSync(modPath, modSource, { encoding: "utf8", mode: 0o600 });
	return modPath;
}

/** Create a private `0o700` temporary directory and track it for cleanup on process exit. */
export function createLeanTempDir(): string {
	const dir = mkdtempSync(path.join(os.tmpdir(), "pi-cmd-lean-"));
	chmodSync(dir, 0o700);
	activeTempDirs.add(dir);
	registerExitCleanup();
	return dir;
}

/** Remove a tracked temporary directory, swallowing any filesystem errors. */
export function removeLeanTempDir(dir: string): void {
	activeTempDirs.delete(dir);
	try {
		rmSync(dir, { recursive: true, force: true });
	} catch {
		// Best-effort cleanup.
	}
}
