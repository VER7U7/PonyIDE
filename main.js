import process from "process"
import EditorEngine from "./engine/engine.mjs"
import { Colors } from "./engine/frame_utils.mjs"
import { DrawText } from "./engine/drawler.mjs";

const engine = new EditorEngine();
engine.drawler.add_to_render_queue("header", new DrawText(
    "test_file.js", 0, 4, Colors.white, Colors.base_background, false
));
engine.render();
