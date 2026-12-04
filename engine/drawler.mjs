import EditorEngine from "./engine.mjs"
import * as fb from "./frame_buffer.mjs"
import { ESC, Console, Colors, MinimumSizes } from "./frame_utils.mjs"
import * as settings from "./settings.mjs"
import { BaseLanguageTheme, BaseStyleUI } from "./theme.mjs"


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

export class DrawEditor {

    tokens_rows = []
    color_theme = {};

    constructor(tokens_rows, color_theme) {
        this.tokens_rows = tokens_rows;
        this.color_theme = color_theme;
    }

    set_tokens_rows(tokens_rows) {
        this.tokens_rows = tokens_rows;
    }

    set_color_theme(color_theme) {
        this.color_theme = color_theme;
    }

    get_color_theme(name) {
        if (typeof name !== "string")
            throw new TypeError(`Argument name does not match expected type String`);

        const value = this.color_theme[name];

        if (value === undefined || value === null)
            return BaseLanguageTheme.string;

        return value;
    }
}

export default class Drawler {
    /** @type {fb.EditorEngine} */
    #engine;
    /** @type {fb.FrameBuffer} */
    #l_fb;

    /** @type {Map} */
    #render_queue = new Map();
    #support_render_types = [DrawText, DrawEditor];
    #banned_render_types = [DrawEditor];

    #views = {
        'EDITOR': () => this.#draw_editor(this.#render_queue.get("editor")),
    };

    constructor(engine, framebuffer) {
        this.#engine = engine;
        this.#l_fb = framebuffer;


        this.#render_queue.set("editor", new DrawEditor([], {}));


        this.#l_fb.event.on('redraw', (d) => {
            this.draw_interface(BaseStyleUI);
        })

        this.#init();
    }

    draw_interface(
        /**@type {BaseStyleUI}*/ styleUI
    ) {
        this.#l_fb.flush_buffer();
        let sizes = this.#l_fb.get_console_size();

        if (sizes.rows < MinimumSizes.y || sizes.columns < MinimumSizes.x) {
            this.#draw_size_error();
            this.#draw_border(styleUI);
            return;
        }

        //DRAW EDITOR
        const render_view = this.#views[this.#engine.state];
        if (render_view)
            render_view();

        this.#draw_border(styleUI);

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

    #draw_editor(/**@type {DrawEditor}*/ editor) {
        const tab_size = settings.getParam("tab_size", 4);

        const rows_count = editor.tokens_rows.length;
        const gutter_digits = String(rows_count).length;
        const gutter_width = gutter_digits + 1;
        const code_start_x = 1 + gutter_width;

        const sizes = this.#l_fb.get_console_size();
        const max_x = sizes.columns - 2;
        const max_y = sizes.rows - 2;

        const scroll_x = this.#engine.window_pos.x;
        let row_index = 1;

        for (let i = 0; i < sizes.rows; i++) {
            this.#l_fb.set_char_buffer(1, i, '~', BaseLanguageTheme.comment.color, BaseLanguageTheme.comment.bg)
        }

        for (let i = this.#engine.window_pos.y; i < editor.tokens_rows.length; i++) {
            if (row_index > max_y) break;

            const line_num_str = String(i+1).padStart(gutter_digits, ' ') + ' ';
            for (let g = 0; g < line_num_str.length; g++) {
                const screen_x = 1 + g;
                if (screen_x > max_x) break;

                this.#l_fb.set_char_buffer(screen_x, row_index, line_num_str[g], BaseLanguageTheme.comment.color, BaseLanguageTheme.comment.bg)
            }

            const row = editor.tokens_rows[i];
            let virtual_x = 0;

            for (const token of row) {
                const screen_x = code_start_x + (virtual_x - scroll_x);
                if (screen_x > max_x) break;

                const theme = editor.get_color_theme(token.type);

                for (const char of token.value) {
                    const current_screen_x = code_start_x + (virtual_x - scroll_x);
                    if (current_screen_x > max_x) break;

                    if (token.type === 'tab') {
                        const tab_end_screen_x = Math.min(current_screen_x + tab_size - 1, max_x);

                        if (tab_end_screen_x >= code_start_x) {
                            const tab_start_screen_x = Math.max(code_start_x, current_screen_x);
                            this.#l_fb.set_char_buffer_array(
                                tab_start_screen_x, row_index,
                                tab_end_screen_x, row_index,
                                ' ', theme.color, theme.bg
                            );
                        }
                        virtual_x += tab_size;
                    } else {
                        if (current_screen_x >= code_start_x) {
                            this.#l_fb.set_char_buffer(
                                current_screen_x, row_index,
                                char, theme.color, theme.bg
                            );
                        }
                        virtual_x++;
                    }
                }
            }
            row_index++;
        }
    }

    #draw_size_error() {
        const sizes = this.#l_fb.get_console_size();
        if (sizes.rows <= 0 || sizes.columns <= 0) return;

        const message = `Size too small, cur: ${sizes.rows}x${sizes.columns} < ${MinimumSizes.y}x${MinimumSizes.x}`;

        const min_x = 1;
        const max_x = sizes.columns - 2;
        const max_y = sizes.rows - 2;

        const center_y = Math.floor(sizes.rows / 2);
        if (center_y < 1 || center_y > max_y) return;

        const start_x = Math.max(min_x, Math.floor((sizes.columns - message.length) / 2));

        for (let i = 0; i < message.length; i++) {
            const screen_x = start_x + i;
            if (screen_x > max_x) break;

            this.#l_fb.set_char_buffer(
                screen_x,
                center_y,
                message[i],
                Colors.red,
                Colors.base_background
            );
        }
    }

    #draw_border(styleUI) {
        const sizes = this.#l_fb.get_console_size();

        this.#l_fb.set_char_buffer_array(0, 0, 0, sizes.rows - 1,                                 styleUI.vertical, BaseStyleUI.base_borders_color, Colors.base_background);
        this.#l_fb.set_char_buffer_array(sizes.columns - 1, 0, sizes.columns - 1, sizes.rows - 1, styleUI.vertical, BaseStyleUI.base_borders_color, Colors.base_background);

        this.#l_fb.set_char_buffer_array(0, 0, sizes.columns - 1, 0,                              styleUI.horizontal, BaseStyleUI.base_borders_color, Colors.base_background);
        this.#l_fb.set_char_buffer_array(0, sizes.rows - 1, sizes.columns - 1, sizes.rows - 1,    styleUI.horizontal, BaseStyleUI.base_borders_color, Colors.base_background);

        //SETUP CORNERS
        this.#l_fb.set_char_buffer(0, 0,                                 styleUI.up_left_corner,      BaseStyleUI.base_borders_color, Colors.base_background);
        this.#l_fb.set_char_buffer(sizes.columns - 1, 0,                 styleUI.up_right_corner,     BaseStyleUI.base_borders_color, Colors.base_background);
        this.#l_fb.set_char_buffer(0, sizes.rows - 1,                    styleUI.bottom_left_corner,  BaseStyleUI.base_borders_color, Colors.base_background);
        this.#l_fb.set_char_buffer(sizes.columns - 1, sizes.rows - 1,    styleUI.bottom_right_corner, BaseStyleUI.base_borders_color, Colors.base_background);
    }

    #init() {
        this.add_to_render_queue(
            "header",
            new DrawText(
                '',
                0,
                4,
                Colors.white,
                Colors.base_background,
                false
            )
        );
    }

    add_to_render_queue(name, task) {
        if (typeof name !== "string")
            throw new TypeError(`Argument name does not match expected type String`);

        if (task === undefined || task === null || !this.#validate_render_type(task)) {
            throw new TypeError(`Argument ${task.constructor} does not match expected types ${this.#support_render_types}.`);
        }

        if (this.#validate_banned_render_type(task)) {
            throw new TypeError(`Argument ${task.constructor} type cannot be used. ${this.#banned_render_types}.`);
        }

        this.#render_queue.set(name, task);
    }

    get_render_instance(name) {
        if (typeof name !== "string")
            throw new TypeError(`Argument name does not match expected type String`);
        return this.#render_queue.get(name);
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
    #validate_banned_render_type(arg) {
        for (const type of this.#banned_render_types) {
            if (arg.constructor === type)
                return true;
        }
        return false;
    }

}
