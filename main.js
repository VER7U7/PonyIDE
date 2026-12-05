import process from "node:process";
import { EditorEngine } from "./engine/engine.mjs"


async function main() {
    const filePath = process.argv[2];

    const engine = new EditorEngine(filePath);
}

await main();
