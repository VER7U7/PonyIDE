import EditorEngine from "./engine.mjs"
import * as fb from "./frame_buffer.mjs"
import { ESC, Console, Colors, BaseStyleUI } from "./frame_utils.mjs"


export default class Drawler {
    /** @type {fb.EditorEngine} */
    #engine;
    /** @type {fb.FrameBuffer} */
    #l_fb;

    constructor(engine, framebuffer) {
        this.#engine = engine;
        this.#l_fb = framebuffer;
    }

    draw_interface(
        /**@type {BaseStyleUI}*/ styleUI
    ) {
        this.#l_fb.flush_buffer();
        let sizes = this.#l_fb.get_console_size();

        this.#l_fb.set_char_buffer_array(0, 0, 0, sizes.rows - 1,                                 styleUI.vertical, Colors.white, Colors.base_background);
        this.#l_fb.set_char_buffer_array(sizes.columns - 1, 0, sizes.columns - 1, sizes.rows - 1, styleUI.vertical, Colors.white, Colors.base_background);

        this.#l_fb.set_char_buffer_array(0, 0, sizes.columns - 1, 0,                              styleUI.horizontal, Colors.white, Colors.base_background);
        this.#l_fb.set_char_buffer_array(0, sizes.rows - 1, sizes.columns - 1, sizes.rows - 1,    styleUI.horizontal, Colors.white, Colors.base_background);

        //SETUP CORNERS
        this.#l_fb.set_char_buffer(0, 0,                                 styleUI.up_left_corner, Colors.white, Colors.base_background);
        this.#l_fb.set_char_buffer(sizes.columns - 1, 0,                 styleUI.up_right_corner, Colors.white, Colors.base_background);
        this.#l_fb.set_char_buffer(0, sizes.rows - 1,                    styleUI.bottom_left_corner, Colors.white, Colors.base_background);
        this.#l_fb.set_char_buffer(sizes.columns - 1, sizes.rows - 1,    styleUI.bottom_right_corner, Colors.white, Colors.base_background);
    }


}
