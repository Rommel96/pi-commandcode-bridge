import { test, expect } from "bun:test";
import {
	mcpServerName,
	registerMcpServer,
	unregisterMcpServer,
	removeStaleBridgeServers,
	MCP_NAME_PREFIX,
} from "../src/mcp/register.js";
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { sandbox, setScenario, stubEnv, STUB_BIN, waitForRecord, waitFor, readRecord } from "./helpers.js";

test("mcpServerName generates deterministic prefix-bound names", () => {
	const name1 = mcpServerName("session-123");
	const name2 = mcpServerName("session-123");
	const name3 = mcpServerName("session-456");

	expect(name1.startsWith(MCP_NAME_PREFIX)).toBe(true);
	expect(name1).toBe(name2);
	expect(name1).not.toBe(name3);
	expect(name1.startsWith(`${MCP_NAME_PREFIX}${process.pid}-`)).toBe(true);
});

test("mcpServerName incorporates nonce into hash while preserving pid prefix", () => {
	const a = mcpServerName("session-123", "nonce-a");
	const b = mcpServerName("session-123", "nonce-b");
	const plain = mcpServerName("session-123");

	expect(a).not.toBe(b);
	expect(a).not.toBe(plain);
	expect(a.startsWith(`${MCP_NAME_PREFIX}${process.pid}-`)).toBe(true);
	expect(b.startsWith(`${MCP_NAME_PREFIX}${process.pid}-`)).toBe(true);
	expect(a).toMatch(new RegExp(`^${MCP_NAME_PREFIX}${process.pid}-[0-9a-f]{8}$`));
});

test("removeStaleBridgeServers keeps servers owned by live processes", async () => {
	const sb = sandbox();
	const cfg = { transport: "stdio" as const, command: "node", args: [] };
	const deadPid = spawnSync(process.execPath, ["-e", ""]).pid;
	const live = mcpServerName("other-live-session");
	const dead = `${MCP_NAME_PREFIX}${deadPid}-deadbeef`;
	const legacy = `${MCP_NAME_PREFIX}cafebabe`;
	for (const name of [live, dead, legacy, "user-custom-server"]) {
		await registerMcpServer(STUB_BIN, stubEnv(sb), name, cfg, sb.dir);
	}

	await removeStaleBridgeServers(STUB_BIN, stubEnv(sb), sb.dir);

	const left = readdirSync(join(sb.dir, "mcp-servers")).map((f) => f.replace(/\.json$/, "")).sort();
	expect(left).toEqual([live, "user-custom-server"].sort());
});

test("registerMcpServer invokes cmd mcp add-json with local scope", async () => {
	const sb = sandbox();
	setScenario(sb, { exitCode: 0 });

	const name = mcpServerName("test-session");
	const res = await registerMcpServer(
		STUB_BIN,
		stubEnv(sb),
		name,
		{ transport: "stdio", command: "node", args: ["shim.js"] },
		sb.dir,
	);

	expect(res.ok).toBe(true);
	const record = await waitForRecord(sb);
	expect(record.argv).toEqual([
		"mcp",
		"add-json",
		name,
		JSON.stringify({ transport: "stdio", command: "node", args: ["shim.js"] }),
		"-s",
		"local",
	]);
});

test("registerMcpServer reports failure when cmd exits non-zero", async () => {
	const sb = sandbox();
	setScenario(sb, { exitCode: 1, stderr: "invalid json format" });

	const name = mcpServerName("test-fail");
	const res = await registerMcpServer(
		STUB_BIN,
		stubEnv(sb),
		name,
		{ transport: "stdio", command: "node", args: [] },
		sb.dir,
	);

	expect(res.ok).toBe(false);
	expect(res.error).toContain("invalid json format");
});

test("unregisterMcpServer invokes cmd mcp remove with local scope", async () => {
	const sb = sandbox();
	setScenario(sb, { exitCode: 0 });

	const name = mcpServerName("test-rm");
	await unregisterMcpServer(STUB_BIN, stubEnv(sb), name, sb.dir);

	const record = await waitForRecord(sb);
	expect(record.argv).toEqual(["mcp", "remove", name, "-s", "local"]);
});

test("removeStaleBridgeServers cleans up leftover bridge servers", async () => {
	const sb = sandbox();
	// Register a stale bridge server and a user server
	await registerMcpServer(STUB_BIN, stubEnv(sb), "pi-cmd-bridge-stale1", { transport: "stdio", command: "node", args: [] }, sb.dir);
	await registerMcpServer(STUB_BIN, stubEnv(sb), "user-custom-server", { transport: "stdio", command: "node", args: [] }, sb.dir);

	// Run removeStaleBridgeServers
	await removeStaleBridgeServers(STUB_BIN, stubEnv(sb), sb.dir);

	// Check that pi-cmd-bridge-stale1 is removed
	const record = await waitFor(() => {
		const r = readRecord(sb);
		return r?.argv?.[1] === "remove" ? r : null;
	});
	expect(record!.argv).toEqual(["mcp", "remove", "pi-cmd-bridge-stale1", "-s", "local"]);
});

test("registerMcpServer passes PICC_SHIM_TOKEN_FILE and strips raw PICC_SHIM_TOKEN", async () => {
	const sb = sandbox();
	setScenario(sb, { exitCode: 0 });

	const name = mcpServerName("test-token-file", "n1");
	const res = await registerMcpServer(
		STUB_BIN,
		stubEnv(sb),
		name,
		{
			transport: "stdio",
			command: "node",
			args: ["shim.js"],
			env: { PICC_SHIM_SOCKET: "/tmp/sock", PICC_SHIM_TOKEN: "should-not-leak" },
			tokenFile: "/tmp/private/token",
		},
		sb.dir,
	);

	expect(res.ok).toBe(true);
	const record = await waitForRecord(sb);
	const serialized = record.argv[3]!;
	expect(serialized).not.toContain("should-not-leak");
	expect(serialized).not.toContain("PICC_SHIM_TOKEN\"");
	expect(JSON.parse(serialized).env).toEqual({
		PICC_SHIM_SOCKET: "/tmp/sock",
		PICC_SHIM_TOKEN_FILE: "/tmp/private/token",
	});
});

