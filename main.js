import process from "process"
import EditorEngine from "./engine/engine.mjs"
import { Colors } from "./engine/frame_utils.mjs"
import { DrawText, DrawEditor } from "./engine/drawler.mjs"
import * as theme from "./engine/theme.mjs"
import * as lexer from "./engine/lexer.mjs"

const engine = new EditorEngine();
engine.drawler.add_to_render_queue("header", new DrawText(
    "test_file.js", 0, 4, Colors.white, Colors.base_background, false
));
/**@type {DrawEditor}*/ let editor = engine.drawler.get_render_instance("editor");
console.log(editor.constructor);
editor.set_tokens_rows([lexer.getParsedText()]);
editor.set_color_theme(theme.BaseLanguageTheme);
engine.render();
