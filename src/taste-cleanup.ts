import { lstatSync, rmdirSync, unlinkSync } from "node:fs";
import path from "node:path";

/** Pre-run snapshot of `<cwd>/.commandcode` used to guard post-run taste cleanup. */
export interface CommandcodeDirSnapshot {
	existed: boolean;
}

/** Whether post-run taste-dir cleanup is active; `CMDCODE_BRIDGE_KEEP_TASTE_DIR=1` opts out. */
export function shouldCleanupTasteDir(env: Record<string, string | undefined>): boolean {
	return env.CMDCODE_BRIDGE_KEEP_TASTE_DIR !== "1";
}

/** Record whether `<cwd>/.commandcode` already exists before spawning `cmd`. */
export function snapshotCommandcodeDir(cwd: string): CommandcodeDirSnapshot {
	try {
		lstatSync(path.join(cwd, ".commandcode"));
		return { existed: true };
	} catch (error) {
		// Only ENOENT means absent; treat other errors as existed so cleanup never touches unknown state.
		return { existed: (error as NodeJS.ErrnoException).code !== "ENOENT" };
	}
}

/**
 * Remove an empty `.commandcode/taste/taste.md` (and empty parent dirs) created
 * by `cmd` during a run when `.commandcode/` did not exist beforehand. Best-effort:
 * filesystem errors are swallowed and non-empty files or extra files are preserved.
 */
export function cleanupCreatedTasteDir(cwd: string, snapshot: CommandcodeDirSnapshot): void {
	if (snapshot.existed) return;

	const commandcodeDir = path.join(cwd, ".commandcode");
	const tasteDir = path.join(commandcodeDir, "taste");
	const tasteFile = path.join(tasteDir, "taste.md");

	try {
		if (!lstatSync(commandcodeDir).isDirectory() || !lstatSync(tasteDir).isDirectory()) {
			return;
		}
	} catch {
		return;
	}

	try {
		const stat = lstatSync(tasteFile);
		if (stat.isFile() && stat.size === 0) {
			unlinkSync(tasteFile);
		}
	} catch {
		/* missing or inaccessible; leave untouched */
	}

	try {
		rmdirSync(tasteDir);
	} catch {
		/* non-empty or already absent; preserve */
	}

	try {
		rmdirSync(commandcodeDir);
	} catch {
		/* non-empty or already absent; preserve */
	}
}
