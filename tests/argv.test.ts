import { test, expect } from "bun:test";
import {
	flagValue,
	readRecord,
	resultLine,
	runStart,
	runTurn,
	sandbox,
	setScenario,
	stubEnv,
	testModel,
	userMsg,
	waitForRecord,
} from "./helpers.js";

const MODEL_ID = "deepseek/deepseek-v4.1-flash";

function okScenario(sessionId: string) {
	return {
		script: [{ emit: runStart(sessionId) }, { emit: resultLine(sessionId, "ok") }],
	};
}

test("argv: -p without a prompt value, --output-format json, --skip-onboarding, --trust, --no-plugins, --no-auto-update, -m <id>, --yolo, and lean mod by default", async () => {
	const sb = sandbox();
	setScenario(sb, okScenario("S1"));
	await runTurn(testModel(MODEL_ID), "SYSTEM PROMPT TEXT", [userMsg("hello world")], {
		env: stubEnv(sb, { CMDCODE_BRIDGE_YOLO: "" }),
		sessionId: "argv-1",
	});
	const rec = await waitForRecord(sb);
	expect(rec.argv.slice(0, 2)).toEqual(["-p", "--output-format"]);
	expect(flagValue(rec.argv, "--output-format")).toBe("json");
	expect(rec.argv).toContain("--skip-onboarding");
	expect(rec.argv).toContain("--trust");
	expect(rec.argv).toContain("--no-plugins");
	expect(rec.argv).toContain("--no-auto-update");
	expect(rec.argv).toContain("--no-skills");
	expect(rec.argv).not.toContain("--config");
	expect(rec.argv).toContain("-m");
	expect(flagValue(rec.argv, "-m")).toBe(MODEL_ID);
	expect(rec.argv).toContain("--yolo");
	expect(rec.argv).not.toContain("--resume");
	expect(flagValue(rec.argv, "--mod")?.endsWith("pi-lean-mode.ts")).toBe(true);
	expect(rec.argv.join(" ")).not.toContain("hello world");
	const prompt = rec.stdin;
	expect(prompt).toContain("hello world");
	expect(prompt).not.toContain("SYSTEM PROMPT TEXT");
});

test("argv: CMDCODE_BRIDGE_CMD_LOOP=1 switches back to legacy flags and embeds system prompt", async () => {
	const sb = sandbox();
	setScenario(sb, okScenario("S1-LEGACY"));
	await runTurn(testModel(MODEL_ID), "SYSTEM PROMPT TEXT", [userMsg("hello world")], {
		env: stubEnv(sb, { CMDCODE_BRIDGE_CMD_LOOP: "1" }),
		sessionId: "argv-1-legacy",
	});
	const rec = await waitForRecord(sb);
	expect(rec.argv).toContain("--no-plugins");
	expect(rec.argv).toContain("--no-auto-update");
	expect(rec.argv).not.toContain("--config");
	expect(rec.argv.some((arg) => arg.endsWith("pi-lean-mode.ts"))).toBe(false);
	expect(flagValue(rec.argv, "--mod")?.endsWith("strip-commit-attribution.ts")).toBe(true);
	expect(rec.stdin).toContain("SYSTEM PROMPT TEXT");
	expect(rec.stdin).toContain("hello world");
});

test("argv: --yolo is on by default and only CMDCODE_BRIDGE_YOLO=0 turns it off", async () => {
	const sb = sandbox();
	setScenario(sb, okScenario("S2"));
	await runTurn(testModel(MODEL_ID), "S", [userMsg("q")], {
		env: stubEnv(sb, { CMDCODE_BRIDGE_YOLO: "1" }),
		sessionId: "argv-2",
	});
	expect(readRecord(sb)!.argv).toContain("--yolo");

	const sb2 = sandbox();
	setScenario(sb2, okScenario("S3"));
	await runTurn(testModel(MODEL_ID), "S", [userMsg("q")], {
		env: stubEnv(sb2, { CMDCODE_BRIDGE_YOLO: "0" }),
		sessionId: "argv-3",
	});
	expect(readRecord(sb2)!.argv).not.toContain("--yolo");
});

test("child env has CMD_HERDR=0 and inherits the environment (item 9)", async () => {
	const sb = sandbox();
	setScenario(sb, okScenario("S4"));
	process.env.CMDBRIDGE_TEST_INHERIT = "inherited-value";
	try {
		await runTurn(testModel(MODEL_ID), "S", [userMsg("q")], {
			env: stubEnv(sb),
			sessionId: "argv-4",
		});
	} finally {
		delete process.env.CMDBRIDGE_TEST_INHERIT;
	}
	const rec = await waitForRecord(sb);
	expect(rec.env.CMD_HERDR).toBe("0");
	expect(rec.env.CMDBRIDGE_TEST_INHERIT).toBe("inherited-value");
	expect(rec.env.MCP_TOOL_TIMEOUT).toBe("1800000");
});

test("a lower ambient MCP_TOOL_TIMEOUT is raised for long bridged calls", async () => {
	const sb = sandbox();
	setScenario(sb, okScenario("S4b"));
	await runTurn(testModel(MODEL_ID), "S", [userMsg("q")], {
		env: stubEnv(sb, { MCP_TOOL_TIMEOUT: "80000" }),
		sessionId: "argv-4b",
	});
	const rec = await waitForRecord(sb);
	expect(rec.env.MCP_TOOL_TIMEOUT).toBe("1800000");
});

test("CMDCODE_BRIDGE_MCP_TIMEOUT is the exact timeout override", async () => {
	const sb = sandbox();
	setScenario(sb, okScenario("S4c"));
	await runTurn(testModel(MODEL_ID), "S", [userMsg("q")], {
		env: stubEnv(sb, { MCP_TOOL_TIMEOUT: "80000", CMDCODE_BRIDGE_MCP_TIMEOUT: "2400000" }),
		sessionId: "argv-4c",
	});
	const rec = await waitForRecord(sb);
	expect(rec.env.MCP_TOOL_TIMEOUT).toBe("2400000");
});

test("onPayload receives the argv and prompt; a replacement payload is used", async () => {
	const sb = sandbox();
	setScenario(sb, okScenario("S5"));
	let seen: { argv: string[]; prompt: string } | undefined;
	await runTurn(testModel(MODEL_ID), "S", [userMsg("payload question")], {
		env: stubEnv(sb),
		sessionId: "argv-5",
		onPayload: (payload) => {
			seen = payload as { argv: string[]; prompt: string };
			return { argv: seen.argv, prompt: "REPLACED PROMPT" };
		},
	});
	expect(seen).toBeDefined();
	expect(seen!.prompt).toContain("payload question");
	expect(seen!.argv).toContain("-p");
	expect(seen!.argv).toContain("--trust");
	expect(seen!.argv.join(" ")).not.toContain("payload question");
	const rec = await waitForRecord(sb);
	expect(rec.stdin).toBe("REPLACED PROMPT");
});

test("a prompt larger than 2 MB reaches the stub intact through stdin (F2)", async () => {
	const sb = sandbox();
	setScenario(sb, okScenario("S6"));
	const big = `BEGIN ${"x".repeat(2 * 1024 * 1024)} END`;
	await runTurn(testModel(MODEL_ID), "SYSTEM PROMPT TEXT", [userMsg(big)], {
		env: stubEnv(sb),
		sessionId: "argv-6",
	});
	const rec = await waitForRecord(sb);
	expect(rec.stdin.length).toBeGreaterThan(2 * 1024 * 1024);
	expect(rec.stdin).toContain(big);
}, 30_000);
