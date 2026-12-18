import { existsSync, readFileSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test } from "bun:test";
import {
	LEAN_MOD_FILE,
	SYSTEM_PROMPT_FILE,
	createLeanTempDir,
	isLeanMode,
	removeLeanTempDir,
	writeLeanMod,
} from "../src/lean-mod.js";

function createFakeCmd(allTools: string[]) {
	let registeredHooks: { transformSystemPrompt?: () => string } | undefined;
	let activeTools: string[] | undefined;

	return {
		cmd: {
			hooks(hooks: { transformSystemPrompt?: () => string }) {
				registeredHooks = hooks;
			},
			getAllTools() {
				return allTools;
			},
			setActiveTools(tools: string[]) {
				activeTools = tools;
			},
		},
		runTransform(): { prompt: string; activeTools: string[] | undefined } {
			if (!registeredHooks?.transformSystemPrompt) {
				throw new Error("transformSystemPrompt hook was not registered");
			}
			const prompt = registeredHooks.transformSystemPrompt();
			return { prompt, activeTools };
		},
	};
}

test("isLeanMode defaults to true and returns false only when CMDCODE_BRIDGE_CMD_LOOP=1", () => {
	expect(isLeanMode({})).toBe(true);
	expect(isLeanMode({ CMDCODE_BRIDGE_CMD_LOOP: undefined })).toBe(true);
	expect(isLeanMode({ CMDCODE_BRIDGE_CMD_LOOP: "" })).toBe(true);
	expect(isLeanMode({ CMDCODE_BRIDGE_CMD_LOOP: "0" })).toBe(true);
	expect(isLeanMode({ CMDCODE_BRIDGE_CMD_LOOP: "true" })).toBe(true);
	expect(isLeanMode({ CMDCODE_BRIDGE_CMD_LOOP: "1" })).toBe(false);
});

test("writeLeanMod writes both files with mode 0o600 and filters tools to mcp__<serverName>__*", async () => {
	const dir = createLeanTempDir();
	try {
		const systemPrompt = "Line 1\nLine 2 with `backticks`, ${vars}, \"quotes\", and 'apostrophes'\n\\n\t";
		const modPath = writeLeanMod(dir, { systemPrompt, serverName: "pi_tools" });

		expect(path.isAbsolute(modPath)).toBe(true);
		expect(modPath).toBe(path.join(dir, LEAN_MOD_FILE));

		const promptPath = path.join(dir, SYSTEM_PROMPT_FILE);
		expect(existsSync(promptPath)).toBe(true);
		expect(existsSync(modPath)).toBe(true);
		expect(readFileSync(promptPath, "utf8")).toBe(systemPrompt);

		if (process.platform !== "win32") {
			expect(statSync(promptPath).mode & 0o777).toBe(0o600);
			expect(statSync(modPath).mode & 0o777).toBe(0o600);
		}

		const mod = (await import(pathToFileURL(modPath).href)) as {
			default: (cmd: unknown) => void;
		};
		const fake = createFakeCmd([
			"read",
			"bash",
			"mcp__other__tool",
			"mcp__pi_tools__read",
			"mcp__pi_tools__bash",
			"mcp__pi_tools_extra__nope",
		]);

		mod.default(fake.cmd);
		const result = fake.runTransform();

		expect(result.activeTools).toEqual(["mcp__pi_tools__read", "mcp__pi_tools__bash"]);
		expect(result.prompt).toBe(systemPrompt);
	} finally {
		removeLeanTempDir(dir);
	}
});

test("writeLeanMod passes [] to setActiveTools when serverName is omitted and handles empty prompt", async () => {
	const dir = createLeanTempDir();
	try {
		const modPath = writeLeanMod(dir, {});
		expect(readFileSync(path.join(dir, SYSTEM_PROMPT_FILE), "utf8")).toBe("");

		const mod = (await import(pathToFileURL(modPath).href)) as {
			default: (cmd: unknown) => void;
		};
		const fake = createFakeCmd(["read", "bash", "mcp__pi__read"]);

		mod.default(fake.cmd);
		const result = fake.runTransform();

		expect(result.activeTools).toEqual([]);
		expect(result.prompt).toBe(" ");
	} finally {
		removeLeanTempDir(dir);
	}
});

test("writeLeanMod generated mod falls back to single space if system-prompt.txt is missing", async () => {
	const dir = createLeanTempDir();
	try {
		const modPath = writeLeanMod(dir, { systemPrompt: "initial" });
		rmSync(path.join(dir, SYSTEM_PROMPT_FILE), { force: true });

		const mod = (await import(pathToFileURL(modPath).href)) as {
			default: (cmd: unknown) => void;
		};
		const fake = createFakeCmd(["read"]);

		mod.default(fake.cmd);
		const result = fake.runTransform();

		expect(result.activeTools).toEqual([]);
		expect(result.prompt).toBe(" ");
	} finally {
		removeLeanTempDir(dir);
	}
});

test("createLeanTempDir creates a 0o700 dir and removeLeanTempDir removes it cleanly", () => {
	const dir = createLeanTempDir();
	expect(existsSync(dir)).toBe(true);
	expect(path.basename(dir).startsWith("pi-cmd-lean-")).toBe(true);

	if (process.platform !== "win32") {
		expect(statSync(dir).mode & 0o777).toBe(0o700);
	}

	removeLeanTempDir(dir);
	expect(existsSync(dir)).toBe(false);

	// Idempotent / safe on already-removed directory.
	expect(() => removeLeanTempDir(dir)).not.toThrow();
});
