import { EditorEngine, States } from "./engine.mjs"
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

export class DrawMainMenu {

    open_path = "";
    error_message = "";
    frames = [];
    fps = 8;
    scale = 2;
    anim_pos = 0;
    #last_tick = 0;

    constructor(styleUI, path = "", error_message = "") {
        this.open_path = path;
        this.error_message = error_message;
        this.frames = styleUI.maskot_frames ?? [];
        this.fps = styleUI.maskot_fps ?? 8;
        this.scale = styleUI.maskot_scale ?? 2;
    }

    update_animation(now = Date.now()) {
        if (this.frames.length <= 1) return;
        const frame_duration = 1000 / this.fps;

        if (now - this.#last_tick >= frame_duration) {
            this.anim_pos = (this.anim_pos + 1) % this.frames.length;
            this.#last_tick = now;
        }
    }

    get current_frame() {
        return this.frames[this.anim_pos] ?? null;
    }

}

export class DrawSettingsMenu {
    selected_index = 0;
    error_message = "";
    saving = false;
}

export class DrawLowerText {

    message = ""
    show = false;

    constructor(message = "") {
        this.message = message;
    }
    enable(message) {
        this.message = message;
        this.show = true;
    }
    disable() { this.show = false; }
}

export class Drawler {
    /** @type {fb.EditorEngine} */
    #engine;
    /** @type {fb.FrameBuffer} */
    #l_fb;

    /** @type {Map} */
    #render_queue = new Map();
    #support_render_types = [DrawText, DrawEditor];
    #banned_render_types = [DrawEditor, DrawMainMenu, DrawSettingsMenu, DrawLowerText];

    #views = {
        'EDITOR': () => this.#draw_editor(this.#render_queue.get("editor")),
        'MAIN': () => this.#draw_main_menu(this.#render_queue.get("main_menu")),
        'SETTINGS': () => this.#draw_settings_menu(this.#render_queue.get("settings_menu")),
        'OUTPUT': () => {},
    };

    constructor(engine, framebuffer) {
        this.#engine = engine;
        this.#l_fb = framebuffer;


        this.#render_queue.set("editor", new DrawEditor([], {}));
        this.#render_queue.set("main_menu", new DrawMainMenu(BaseStyleUI));
        this.#render_queue.set("settings_menu", new DrawSettingsMenu());
        this.#render_queue.set("lower_message", new DrawLowerText());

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

        this.#draw_render_queue(styleUI, this.#engine.state);
    }

    #draw_render_queue(styleUI, state) {
        for (const task of this.#render_queue.values()) {
            switch (task?.constructor) {
                case DrawText:
                    if (state === 'OUTPUT' || task === this.#render_queue.get('header')) {
                        this.#draw_text(task);
                    }
                    break;
                case DrawLowerText:
                    if (state === 'EDITOR')
                        this.#draw_lower_text(task, styleUI)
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

    #draw_lower_text(/**@type {DrawLowerText}*/ text, /**@type {BaseStyleUI}*/styleUI) {
        if (!text.show)
            return;

        const sizes = this.#l_fb.get_console_size();

        const screen_y = sizes.rows - 2;
        const screen_x = 2;

        for (let k = 0; k < 3; k++) {
            for (let i = 0; i < sizes.columns-3; i++) {
                this.#l_fb.set_char_buffer(1+i, screen_y - k, ' ', Colors.white, Colors.base_background);
            }
        }

        for (let i = 0; i < text.message.length; i++) {
            this.#l_fb.set_char_buffer(screen_x + i,   screen_y - 1, text.message[i], Colors.gold, Colors.base_background);
        }

        this.#l_fb.set_char_buffer(0,                  screen_y - 3, styleUI.vertical_and_right, styleUI.base_borders_color, Colors.base_background);
        this.#l_fb.set_char_buffer(sizes.columns - 1,  screen_y - 3, styleUI.vertical_and_left, styleUI.base_borders_color, Colors.base_background);

        for (let i = 0; i < sizes.columns-2; i++) {
            this.#l_fb.set_char_buffer(screen_x-1 + i, screen_y - 3, styleUI.horizontal, styleUI.base_borders_color, Colors.base_background);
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

            const selection = this.#engine.selectedLines;
            const selected = selection && i >= selection.firstRow && i <= selection.lastRow;
            const selectionBg = Colors.bg_wine;
            if (selected) {
                this.#l_fb.set_char_buffer_array(
                    1, row_index, max_x, row_index, ' ', Colors.white, selectionBg
                );
            }

            const line_num_str = String(i+1).padStart(gutter_digits, ' ') + ' ';
            for (let g = 0; g < line_num_str.length; g++) {
                const screen_x = 1 + g;
                if (screen_x > max_x) break;

                this.#l_fb.set_char_buffer(screen_x, row_index, line_num_str[g],
                    selected ? Colors.white : BaseLanguageTheme.comment.color,
                    selected ? selectionBg : BaseLanguageTheme.comment.bg);
            }

            const row = editor.tokens_rows[i];
            let virtual_x = 0;

            for (const token of row) {
                const screen_x = code_start_x + (virtual_x - scroll_x);
                if (screen_x > max_x) break;

                const theme = editor.get_color_theme(token.type);
                const foreground = selected ? Colors.white : theme.color;
                const background = selected ? selectionBg : theme.bg;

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
                                ' ', foreground, background
                            );
                        }
                        virtual_x += tab_size;
                    } else {
                        if (current_screen_x >= code_start_x) {
                            this.#l_fb.set_char_buffer(
                                current_screen_x, row_index,
                                char, foreground, background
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

    #draw_centered_text(y, text, fg, bg, min_x, max_x) {
        if (y < 1 || y > max_x_y_check) return;
        const start_x = Math.max(min_x, Math.floor((max_x - min_x + 1 - text.length) / 2) + min_x);

        for (let i = 0; i < text.length; i++) {
            const screen_x = start_x + i;
            if (screen_x > max_x) break;
            this.#l_fb.set_char_buffer(screen_x, y, text[i], fg, bg);
        }
    }

    #draw_main_menu(/** @type { DrawMainMenu } */ menu) {
        const sizes = this.#l_fb.get_console_size();

        const min_x = 1;
        const max_x = sizes.columns - 2;
        const min_y = 1;
        const max_y = sizes.rows - 2;
        const inner_width = max_x - min_x + 1;

        if (inner_width <= 0 || max_y < min_y) return;

        const title = "Write path to file:";
        const title_y = Math.max(min_y, Math.floor(max_y / 4));

        if (title_y <= max_y) {
            const title_x = Math.max(min_x, Math.floor((sizes.columns - title.length) / 2));
            for (let i = 0; i < title.length; i++) {
                if (title_x + i > max_x) break;
                this.#l_fb.set_char_buffer(
                    title_x + i, title_y,
                    title[i], Colors.white, Colors.base_background
                );
            }
        }

        const input_y = title_y + 2;
        if (input_y <= max_y) {
            const box_width = Math.min(50, Math.max(10, inner_width - 4));
            const box_start_x = Math.max(min_x, Math.floor((sizes.columns - box_width) / 2));
            const input_bg = Colors.bgRgb(25, 25, 25);

            this.#l_fb.set_char_buffer_array(
                box_start_x, input_y,
                box_start_x + box_width - 1, input_y,
                ' ', Colors.white, input_bg
            );

            const text_area_width = box_width - 2;
            const text_start_x = box_start_x + 1;
            const max_visible_chars = Math.max(1, text_area_width - 1);

            const visible_text = menu.open_path.length > max_visible_chars
                ? menu.open_path.slice(-max_visible_chars)
                : menu.open_path;

            for (let i = 0; i < visible_text.length; i++) {
                this.#l_fb.set_char_buffer(
                    text_start_x + i, input_y,
                    visible_text[i], Colors.white, input_bg
                );
            }

            const cursor_x = text_start_x + visible_text.length;
            if (cursor_x < box_start_x + box_width - 1) {
                this.#l_fb.set_char_buffer(
                    cursor_x, input_y,
                    ' ', Colors.black, Colors.white
                );
            }
        }

        const hint = "[ F2: Settings ] | Enter: Open";
        const hint_y = input_y + 2;
        const hint_x = Math.max(min_x, Math.floor((sizes.columns - hint.length) / 2));
        if (hint_y <= max_y) {
            for (let i = 0; i < hint.length && hint_x + i <= max_x; i++) {
                this.#l_fb.set_char_buffer(hint_x + i, hint_y, hint[i], Colors.gold, Colors.base_background);
            }
        }

        const has_error = Boolean(menu.error_message && menu.error_message.length > 0);
        const error_y = input_y + 1;

        if (has_error && error_y <= max_y) {
            const error_x = Math.max(min_x, Math.floor((sizes.columns - menu.error_message.length) / 2));
            for (let i = 0; i < menu.error_message.length; i++) {
                const screen_x = error_x + i;
                if (screen_x > max_x) break;

                this.#l_fb.set_char_buffer(
                    screen_x, error_y,
                    menu.error_message[i], Colors.red, Colors.base_background
                );
            }
        }

        menu.update_animation();
        const frame = menu.current_frame;

        if (frame && frame.length > 0) {
            const scale = menu.scale;
            const sprite_height = frame.length;
            const sprite_width = frame[0].length * scale;

            const min_anim_y = has_error ? error_y + 2 : input_y + 4;
            const anim_start_y = Math.max(min_anim_y, max_y - sprite_height - 1);
            const anim_start_x = Math.max(min_x, Math.floor((sizes.columns - sprite_width) / 2));

            for (let row = 0; row < sprite_height; row++) {
                const screen_y = anim_start_y + row;
                if (screen_y > max_y) break;

                const pixel_row = frame[row];
                for (let col = 0; col < pixel_row.length; col++) {
                    const pixel = pixel_row[col];

                    for (let s = 0; s < scale; s++) {
                        const screen_x = anim_start_x + col * scale + s;
                        if (screen_x > max_x) break;

                        this.#l_fb.set_char_buffer(
                            screen_x,
                            screen_y,
                            pixel.char,
                            pixel.color,
                            pixel.bg
                        );
                    }
                }
            }
        }
    }

    #draw_settings_menu(menu) {
        const sizes = this.#l_fb.get_console_size();
        const min_x = 1;
        const max_x = sizes.columns - 2;
        const min_y = 1;
        const max_y = sizes.rows - 2;
        const title = "Settings";
        const title_y = Math.max(min_y, Math.floor(sizes.rows / 3));
        const title_x = Math.max(min_x, Math.floor((sizes.columns - title.length) / 2));

        for (let i = 0; i < title.length && title_x + i <= max_x; i++) {
            this.#l_fb.set_char_buffer(title_x + i, title_y, title[i], Colors.white, Colors.base_background, true);
        }

        const options_y = title_y + 3;
        for (let index = 0; index < settings.SettingsOptions.length; index++) {
            const option = settings.SettingsOptions[index];
            const value = settings.getParam(option.key, option.key === "tab_size" ? 4 : "pink");
            const label = `${index === menu.selected_index ? "> " : "  "}${option.label}: ${value}${option.key === "tab_size" ? " spaces" : ""}`;
            const x = Math.max(min_x, Math.floor((sizes.columns - label.length) / 2));
            const color = index === menu.selected_index ? Colors.gold : Colors.white;

            if (options_y + index <= max_y) {
                for (let i = 0; i < label.length && x + i <= max_x; i++) {
                    this.#l_fb.set_char_buffer(x + i, options_y + index, label[i], color, Colors.base_background);
                }
            }
        }

        const hint = "Up/Down: select | Left/Right/Enter: change | Esc: back";
        const hint_x = Math.max(min_x, Math.floor((sizes.columns - hint.length) / 2));
        const hint_y = max_y - 2;
        if (hint_y >= min_y) {
            for (let i = 0; i < hint.length && hint_x + i <= max_x; i++) {
                this.#l_fb.set_char_buffer(hint_x + i, hint_y, hint[i], Colors.white, Colors.base_background);
            }
        }

        if (menu.error_message) {
            const error_x = Math.max(min_x, Math.floor((sizes.columns - menu.error_message.length) / 2));
            for (let i = 0; i < menu.error_message.length && error_x + i <= max_x; i++) {
                this.#l_fb.set_char_buffer(error_x + i, max_y - 1, menu.error_message[i], Colors.red, Colors.base_background);
            }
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
