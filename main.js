import process from "node:process";
import EditorEngine from "./engine/engine.mjs"


async function main() {
    const filePath = process.argv[2];
    if (!filePath) {
        console.error("Choose file for open by: node main.js <path> / npm start -- <path>");
        process.exitCode = 1;
        return;
    }

    const engine = new EditorEngine(filePath);
}

await main();
