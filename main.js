import process from "node:process";
import { EditorEngine } from "./engine/engine.mjs"
import * as settings from "./engine/settings.mjs";


async function main() {
    const filePath = process.argv[2];

    await settings.loadSettings();
    const engine = new EditorEngine(filePath);
}

await main();
