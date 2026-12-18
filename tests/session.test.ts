import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { test, expect } from "bun:test";
import { SYSTEM_PROMPT_FILE } from "../src/lean-mod.js";
import {
	assistantMsg,
	flagValue,
	resultLine,
	runStart,
	runTurn,
	sandbox,
	setScenario,
	stubEnv,
	testModel,
	toolResultMsg,
	userMsg,
	waitForRecord,
} from "./helpers.js";

const MODEL_ID = "gpt-6-luna";

test("first request in lean mode writes system prompt to system-prompt.txt and omits it from stdin", async () => {
	const sb = sandbox();
	setScenario(sb, {
		script: [{ emit_argv: true }, { emit: runStart("cmd-1") }, { emit: resultLine("cmd-1", "answer") }],
	});
	let capturedSystemPrompt: string | undefined;
	let modDir: string | undefined;
	await runTurn(
		testModel(MODEL_ID),
		"SYSTEM PROMPT TEXT",
		[userMsg("turn zero question"), assistantMsg("turn zero answer"), userMsg("latest question")],
		{
			env: stubEnv(sb),
			sessionId: "conv-a",
			onProviderStreamEvent: async (data) => {
				const event = (data as { event?: { type?: string; argv?: string[] } })?.event;
				if (event?.type === "stub_argv" && Array.isArray(event.argv)) {
					const modPath = flagValue(event.argv, "--mod");
					if (modPath) {
						modDir = path.dirname(modPath);
						capturedSystemPrompt = readFileSync(path.join(modDir, SYSTEM_PROMPT_FILE), "utf8");
					}
				}
			},
		},
	);
	const rec = await waitForRecord(sb);
	expect(rec.argv).not.toContain("--resume");
	expect(capturedSystemPrompt).toBe("SYSTEM PROMPT TEXT");
	expect(modDir).toBeDefined();
	expect(existsSync(modDir!)).toBe(false);
	const prompt = rec.stdin;
	expect(prompt).not.toContain("SYSTEM PROMPT TEXT");
	expect(prompt).toContain("turn zero question");
	expect(prompt).toContain("turn zero answer");
	expect(prompt).toContain("latest question");
});

test("first request in legacy mode (CMDCODE_BRIDGE_CMD_LOOP=1) sends the system prompt in stdin", async () => {
	const sb = sandbox();
	setScenario(sb, {
		script: [{ emit: runStart("cmd-legacy-1") }, { emit: resultLine("cmd-legacy-1", "answer") }],
	});
	await runTurn(
		testModel(MODEL_ID),
		"SYSTEM PROMPT TEXT",
		[userMsg("turn zero question"), assistantMsg("turn zero answer"), userMsg("latest question")],
		{ env: stubEnv(sb, { CMDCODE_BRIDGE_CMD_LOOP: "1" }), sessionId: "conv-a-legacy" },
	);
	const rec = await waitForRecord(sb);
	expect(rec.argv).not.toContain("--resume");
	const prompt = rec.stdin;
	expect(prompt).toContain("SYSTEM PROMPT TEXT");
	expect(prompt).toContain("turn zero question");
	expect(prompt).toContain("turn zero answer");
	expect(prompt).toContain("latest question");
});

test("second request in the same conversation passes --resume <sid> and only the new messages (item 3)", async () => {
	const sb = sandbox();
	setScenario(sb, {
		script: [{ emit: runStart("cmd-42") }, { emit: resultLine("cmd-42", "first answer") }],
	});
	await runTurn(testModel(MODEL_ID), "SYSTEM PROMPT TEXT", [userMsg("first question")], {
		env: stubEnv(sb),
		sessionId: "conv-b",
	});

	setScenario(sb, {
		script: [{ emit: runStart("cmd-42") }, { emit: resultLine("cmd-42", "second answer") }],
	});
	await runTurn(
		testModel(MODEL_ID),
		"SYSTEM PROMPT TEXT",
		[
			userMsg("first question"),
			assistantMsg("first answer"),
			toolResultMsg("read_file", "TOOL RESULT TEXT"),
			userMsg("second question"),
		],
		{ env: stubEnv(sb), sessionId: "conv-b" },
	);
	const rec = await waitForRecord(sb);
	expect(rec.argv).toContain("--resume");
	expect(flagValue(rec.argv, "--resume")).toBe("cmd-42");
	const prompt = rec.stdin;
	expect(prompt).toContain("second question");
	expect(prompt).toContain("TOOL RESULT TEXT");
	expect(prompt).not.toContain("first question");
	expect(prompt).not.toContain("first answer");
	expect(prompt).not.toContain("SYSTEM PROMPT TEXT");
});
