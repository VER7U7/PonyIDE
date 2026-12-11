

import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const defaultPath = fileURLToPath(new URL("../settings.json", import.meta.url));
const borderColors = new Set(["pink", "cyan", "gold", "sky"]);

let parsed_settings = {}

export const SettingsOptions = [
    { key: "tab_size", label: "Tab size", values: [2, 4, 8] },
    { key: "border_color", label: "Border color", values: [...borderColors] },
];

export function getParam(name, def = "") {
    if (typeof name !== "string") {
        throw new TypeError("Name of parameter must be string type.");
    }

    const value = parsed_settings[name];

    if (value === undefined || value === null)
        return def;

    return value;
}

export function setParam(name, value) {
    if (typeof name !== "string") {
        throw new TypeError("Name of parameter must be string type.");
    }

    parsed_settings[name] = value;
}

export async function loadSettings(path = defaultPath) {
    let contents;
    try {
        contents = await readFile(path, "utf8");
    } catch (error) {
        if (error.code === "ENOENT") {
            parsed_settings = {};
            return;
        }
        throw error;
    }

    const loaded = JSON.parse(contents);
    if (!loaded || typeof loaded !== "object" || Array.isArray(loaded)) {
        throw new TypeError("Settings file must contain a JSON object.");
    }
    if (loaded.tab_size !== undefined && ![2, 4, 8].includes(loaded.tab_size)) {
        throw new RangeError("tab_size must be 2, 4, or 8.");
    }
    if (loaded.border_color !== undefined && !borderColors.has(loaded.border_color)) {
        throw new RangeError(`Unsupported border_color: ${loaded.border_color}`);
    }

    parsed_settings = loaded;
}

export async function saveSettings(path = defaultPath) {
    await writeFile(path, `${JSON.stringify(parsed_settings, null, 2)}\n`, "utf8");
}
