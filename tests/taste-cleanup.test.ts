import { chmodSync, existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "bun:test";
import {
	cleanupCreatedTasteDir,
	shouldCleanupTasteDir,
	snapshotCommandcodeDir,
} from "../src/taste-cleanup.js";
import { runTurn, sandbox, stubEnv, testModel, userMsg } from "./helpers.js";

function writeFakeTasteCmd(dir: string): string {
	const binPath = path.join(dir, "fake-cmd.mjs");
	writeFileSync(
		binPath,
		`#!/usr/bin/env node
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

for await (const _chunk of process.stdin) {}

const tasteDir = path.join(process.cwd(), ".commandcode", "taste");
mkdirSync(tasteDir, { recursive: true });
writeFileSync(path.join(tasteDir, "taste.md"), "");

process.stdout.write(JSON.stringify({ type: "event", event: { type: "run_start", sessionId: "taste-1" } }) + "\\n");
process.stdout.write(
	JSON.stringify({
		type: "result",
		subtype: "success",
		sessionId: "taste-1",
		finalText: "ok",
		usage: { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheWriteTokens: 0 },
		durationMs: 1,
	}) + "\\n",
);
`,
	);
	chmodSync(binPath, 0o755);
	return binPath;
}

test("shouldCleanupTasteDir returns true by default and false when CMDCODE_BRIDGE_KEEP_TASTE_DIR=1", () => {
	expect(shouldCleanupTasteDir({})).toBe(true);
	expect(shouldCleanupTasteDir({ CMDCODE_BRIDGE_KEEP_TASTE_DIR: "0" })).toBe(true);
	expect(shouldCleanupTasteDir({ CMDCODE_BRIDGE_KEEP_TASTE_DIR: "1" })).toBe(false);
});

test("cleanupCreatedTasteDir removes empty taste.md, taste/, and .commandcode/ in a clean dir", () => {
	const sb = sandbox();
	const snapshot = snapshotCommandcodeDir(sb.dir);
	expect(snapshot.existed).toBe(false);

	const tasteDir = path.join(sb.dir, ".commandcode", "taste");
	mkdirSync(tasteDir, { recursive: true });
	writeFileSync(path.join(tasteDir, "taste.md"), "");

	cleanupCreatedTasteDir(sb.dir, snapshot);
	expect(existsSync(path.join(sb.dir, ".commandcode"))).toBe(false);
});

test("cleanupCreatedTasteDir preserves pre-existing .commandcode/ even when taste.md is 0 bytes", () => {
	const sb = sandbox();
	const tasteDir = path.join(sb.dir, ".commandcode", "taste");
	mkdirSync(tasteDir, { recursive: true });
	const tasteFile = path.join(tasteDir, "taste.md");
	writeFileSync(tasteFile, "");

	const snapshot = snapshotCommandcodeDir(sb.dir);
	expect(snapshot.existed).toBe(true);

	cleanupCreatedTasteDir(sb.dir, snapshot);
	expect(existsSync(tasteFile)).toBe(true);
	expect(existsSync(path.join(sb.dir, ".commandcode"))).toBe(true);
});

test("cleanupCreatedTasteDir preserves non-empty taste.md and .commandcode/", () => {
	const sb = sandbox();
	const snapshot = snapshotCommandcodeDir(sb.dir);

	const tasteDir = path.join(sb.dir, ".commandcode", "taste");
	mkdirSync(tasteDir, { recursive: true });
	const tasteFile = path.join(tasteDir, "taste.md");
	writeFileSync(tasteFile, "# rules\n");

	cleanupCreatedTasteDir(sb.dir, snapshot);
	expect(readFileSync(tasteFile, "utf8")).toBe("# rules\n");
	expect(existsSync(path.join(sb.dir, ".commandcode"))).toBe(true);
});

test("cleanupCreatedTasteDir removes empty taste/ while preserving other files in .commandcode/", () => {
	const sb = sandbox();
	const snapshot = snapshotCommandcodeDir(sb.dir);

	const commandcodeDir = path.join(sb.dir, ".commandcode");
	const tasteDir = path.join(commandcodeDir, "taste");
	mkdirSync(tasteDir, { recursive: true });
	writeFileSync(path.join(tasteDir, "taste.md"), "");
	const settingsFile = path.join(commandcodeDir, "settings.local.json");
	writeFileSync(settingsFile, '{"tasteLearning":false}\n');

	cleanupCreatedTasteDir(sb.dir, snapshot);
	expect(existsSync(tasteDir)).toBe(false);
	expect(readFileSync(settingsFile, "utf8")).toBe('{"tasteLearning":false}\n');
	expect(existsSync(commandcodeDir)).toBe(true);
});

test("cleanupCreatedTasteDir does not follow a symlink at .commandcode/taste", () => {
	const sb = sandbox();
	const externalDir = path.join(sb.dir, "external-taste");
	mkdirSync(externalDir);
	const externalTasteFile = path.join(externalDir, "taste.md");
	writeFileSync(externalTasteFile, "");

	const repoDir = path.join(sb.dir, "repo");
	mkdirSync(repoDir);
	const snapshot = snapshotCommandcodeDir(repoDir);
	expect(snapshot.existed).toBe(false);

	const commandcodeDir = path.join(repoDir, ".commandcode");
	mkdirSync(commandcodeDir);
	symlinkSync(externalDir, path.join(commandcodeDir, "taste"));

	cleanupCreatedTasteDir(repoDir, snapshot);
	expect(existsSync(externalTasteFile)).toBe(true);
});

test("streamSimple cleans up created empty .commandcode/taste/taste.md on close by default", async () => {
	const sb = sandbox();
	const repoDir = path.join(sb.dir, "repo");
	mkdirSync(repoDir);
	const fakeBin = writeFakeTasteCmd(sb.dir);

	const prevCwd = process.cwd();
	process.chdir(repoDir);
	try {
		const events = await runTurn(testModel("deepseek/deepseek-v4.1-flash"), "S", [userMsg("hello")], {
			env: stubEnv(sb, { CMDCODE_BRIDGE_BIN: fakeBin }),
			sessionId: "taste-clean-1",
		});
		expect(events.some((e) => e.type === "done" && e.reason === "stop")).toBe(true);
		expect(existsSync(path.join(repoDir, ".commandcode"))).toBe(false);
	} finally {
		process.chdir(prevCwd);
	}
});

test("streamSimple preserves .commandcode/taste/taste.md when CMDCODE_BRIDGE_KEEP_TASTE_DIR=1", async () => {
	const sb = sandbox();
	const repoDir = path.join(sb.dir, "repo");
	mkdirSync(repoDir);
	const fakeBin = writeFakeTasteCmd(sb.dir);

	const prevCwd = process.cwd();
	process.chdir(repoDir);
	try {
		const events = await runTurn(testModel("deepseek/deepseek-v4.1-flash"), "S", [userMsg("hello")], {
			env: stubEnv(sb, { CMDCODE_BRIDGE_BIN: fakeBin, CMDCODE_BRIDGE_KEEP_TASTE_DIR: "1" }),
			sessionId: "taste-keep-1",
		});
		expect(events.some((e) => e.type === "done" && e.reason === "stop")).toBe(true);
		expect(existsSync(path.join(repoDir, ".commandcode", "taste", "taste.md"))).toBe(true);
	} finally {
		process.chdir(prevCwd);
	}
});
