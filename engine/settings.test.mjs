import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { loadSettings, saveSettings, setParam, getParam } from "./settings.mjs";

test("settings can be persisted and invalid values are rejected", async () => {
    const directory = await mkdtemp(path.join(os.tmpdir(), "ponyide-settings-"));
    const settingsPath = path.join(directory, "settings.json");

    try {
        await loadSettings(settingsPath);
        setParam("tab_size", 8);
        setParam("border_color", "cyan");
        await saveSettings(settingsPath);

        assert.deepEqual(JSON.parse(await readFile(settingsPath, "utf8")), {
            tab_size: 8,
            border_color: "cyan",
        });

        await loadSettings(settingsPath);
        assert.equal(getParam("tab_size"), 8);
        assert.equal(getParam("border_color"), "cyan");

        const invalidPath = path.join(directory, "invalid.json");
        await writeFile(invalidPath, JSON.stringify({ tab_size: 3 }), "utf8");
        await assert.rejects(loadSettings(invalidPath), RangeError);
    } finally {
        await rm(directory, { recursive: true, force: true });
    }
});
