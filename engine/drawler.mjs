import EditorEngine from "./engine.mjs"
import * as fb from "./frame_buffer.mjs"
import { ESC, Console, Colors, BaseStyleUI } from "./frame_utils.mjs"


export class DrawText {
    text = "";
    row = 1;
    column = 1;
    color = Colors.white;
    bg_color = Colors.base_background;
    bold = false;

    constructor(text, row, column, color = Colors.white, bg_color = Colors.base_background, bold = false) {
        this.text = text;
        this.row = row;
        this.column = column;
        this.color = color;
        this.bg_color = bg_color;
        this.bold = bold;
    }
}


export default class Drawler {
    /** @type {fb.EditorEngine} */
    #engine;
    /** @type {fb.FrameBuffer} */
    #l_fb;

    /** @type {Map} */
    #render_queue = new Map();
    #support_render_types = [ DrawText ]

    constructor(engine, framebuffer) {
        this.#engine = engine;
        this.#l_fb = framebuffer;

        this.#l_fb.event.on('redraw', (d) => {
            this.draw_interface(BaseStyleUI);
        })
    }

    draw_interface(
        /**@type {BaseStyleUI}*/ styleUI
    ) {
        this.#l_fb.flush_buffer();
        let sizes = this.#l_fb.get_console_size();

        this.#l_fb.set_char_buffer_array(0, 0, 0, sizes.rows - 1,                                 styleUI.vertical, BaseStyleUI.base_borders_color, Colors.base_background);
        this.#l_fb.set_char_buffer_array(sizes.columns - 1, 0, sizes.columns - 1, sizes.rows - 1, styleUI.vertical, BaseStyleUI.base_borders_color, Colors.base_background);

        this.#l_fb.set_char_buffer_array(0, 0, sizes.columns - 1, 0,                              styleUI.horizontal, BaseStyleUI.base_borders_color, Colors.base_background);
        this.#l_fb.set_char_buffer_array(0, sizes.rows - 1, sizes.columns - 1, sizes.rows - 1,    styleUI.horizontal, BaseStyleUI.base_borders_color, Colors.base_background);

        //SETUP CORNERS
        this.#l_fb.set_char_buffer(0, 0,                                 styleUI.up_left_corner,      BaseStyleUI.base_borders_color, Colors.base_background);
        this.#l_fb.set_char_buffer(sizes.columns - 1, 0,                 styleUI.up_right_corner,     BaseStyleUI.base_borders_color, Colors.base_background);
        this.#l_fb.set_char_buffer(0, sizes.rows - 1,                    styleUI.bottom_left_corner,  BaseStyleUI.base_borders_color, Colors.base_background);
        this.#l_fb.set_char_buffer(sizes.columns - 1, sizes.rows - 1,    styleUI.bottom_right_corner, BaseStyleUI.base_borders_color, Colors.base_background);

        this.#draw_render_queue();
    }

    #draw_render_queue() {
        for (const task of this.#render_queue.values()) {
            switch (task?.constructor) {
                case DrawText:
                    this.#draw_text(task);
                break;
            }
        }
    }

    #draw_text(/**@type {DrawText}*/ text) {
        let sh = 0;
        for (const char of text.text) {
            this.#l_fb.set_char_buffer(text.column + sh, text.row, char, text.color, text.bg_color, text.bold);
            sh++;
        }
    }

    add_to_render_queue(name, task) {
        if (typeof name !== "string")
            throw new TypeError(`Argument name does not match expected type String`);

        if (task === undefined || task === null || !this.#validate_render_type(task)) {
            throw new TypeError(`Argument ${task.constructor} does not match expected types ${this.#support_render_types}.`);
        }

        this.#render_queue.set(name, task);
    }

    remove_from_render_queue(name) {
        if (typeof name !== "string")
            throw new TypeError(`Argument name does not match expected type String`);

        this.#render_queue.delete(name);
    }

    #validate_render_type(arg) {
        for (const type of this.#support_render_types) {
            if (arg.constructor === type)
                return true;
        }
        return false;
    }

}
