import process from "node:process";
import path from "node:path";
import { FileManager } from "./engine/file_manager.mjs";
import EditorEngine from "./engine/engine.mjs"
import { Colors } from "./engine/frame_utils.mjs"
import { DrawText, DrawEditor } from "./engine/drawler.mjs"
import * as theme from "./engine/theme.mjs"
import { Lexer } from "./engine/lexer.mjs";

async function main() {
    const filePath = process.argv[2];
    if (!filePath) {
        console.error("Choose file for open by: node main.js <path> / npm start -- <path>");
        process.exitCode = 1;
        return;
    }

    const fileManager = new FileManager();
    await fileManager.open(filePath);

    const { type } = fileManager.get_ext();
    const supportedLanguages = ["python", "javascript", "c", "cpp", "java", "csharp"];
    const lexer = new Lexer(supportedLanguages.includes(type) ? type : "text", theme.BaseLanguageTheme);

    const engine = new EditorEngine();
    engine.drawler.add_to_render_queue(
        "header",
        new DrawText(
            path.basename(filePath),
            0,
            4,
            Colors.white,
            Colors.base_background,
            false
        )
    );

    /** @type {DrawEditor} */
    const editor = engine.drawler.get_render_instance("editor");
    editor.set_tokens_rows(fileManager.parse().map((line) => lexer.tokenize(line)));
    editor.set_color_theme(lexer.theme);
    engine.render();
}

await main();
