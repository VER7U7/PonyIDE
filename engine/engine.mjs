import process from "process"
import event from "events"
import { Drawler, DrawMainMenu } from "./drawler.mjs" //interface draw
import * as fb from "./frame_buffer.mjs"
import { ESC, Console, Colors } from "./frame_utils.mjs"
import { DrawText, DrawEditor } from "./drawler.mjs"
import * as theme from "./theme.mjs"
import { Lexer } from "./lexer.mjs";
import path from "node:path";
import { FileManager } from "./file_manager.mjs";
import { Input, Buttons } from "./input.mjs";


export class WindowPos {
    x; y;
    /** @type {fb.FrameBuffer} */
    l_fb;

    constructor(x, y, l_fb) { this.x = x; this.y = y; this.l_fb = l_fb; }
    setX(x) {
        if (x >= 0)
            this.x = x;
    }
    setY(y) {
        if (y >= 0)
            this.y = y;
    }
    windowUp() {
        return this.setY(this.y-1);
    }
    windowDown() {
        return this.setY(this.y+1);
    }
    windowLeft() {
        return this.setX(this.x-1);
    }
    windowRight() {
        return this.setX(this.x+1);
    }
}

export class CursorPos {
    x; y;
    /** @type {fb.FrameBuffer} */
    l_fb;

    constructor(x, y, l_fb) { this.x = x; this.y = y; this.l_fb = l_fb; }
    setX(x) {
        const max_x = this.l_fb.get_console_size().columns - 1;

        if (x < 2) {
            return true;
        }
        if (x > max_x) {
            return true;
        }

        this.x = x;
        return false;
    }

    setY(y) {
        const max_y = this.l_fb.get_console_size().rows - 1;

        if (y < 2) {
            return true;
        }
        if (y > max_y) {
            return true;
        }

        this.y = y;
        return false;
    }
    cursorUp() {
        return this.setY(this.y-1);
    }
    cursorDown() {
        return this.setY(this.y+1);
    }
    cursorLeft() {
        return this.setX(this.x-1);
    }
    cursorRight() {
        return this.setX(this.x+1);
    }
}

export const States = {
    editor: 'EDITOR',
    main: 'MAIN',
}

export class EditorEngine {
    /** @type {event.EventEmitter} */
    input = new event.EventEmitter();
    /** @type { Drawler } */
    drawler;
    /** @type { fb.FrameBuffer } */
    l_fb;//local_framebuffer
    /** @type { CursorPos } */
    cursor_pos;
    /** @type { WindowPos } */
    window_pos;

    /** @type { Input } */
    editorInput = new Input();
    /** @type { Input } */
    mainInput = new Input();

    state = States.editor;

    ac = new AbortController();

    constructor(file_path = undefined) {
        this.l_fb = new fb.FrameBuffer();
        this.cursor_pos = new CursorPos(2, 2, this.l_fb);
        this.window_pos = new WindowPos(0, 0, this.l_fb);
        this.drawler = new Drawler(this, this.l_fb);

        process.stdin.setRawMode(true);
        process.stdin.on("data", (data) => {
            handleKey(data, this);
            this.input.emit('press', data);
        });

        let resize_timer = null;
        process.stdout.on("resize", () => {
            clearTimeout(resize_timer);
            resize_timer = setTimeout(() => {
                this.l_fb.call_console(Console.CLEAR_SCREEN);
                const sizes = this.l_fb.get_console_size();
                this.cursor_pos.x = Math.min(this.cursor_pos.x, sizes.columns - 1);
                this.cursor_pos.y = Math.min(this.cursor_pos.y, sizes.rows - 1);
                this.render();
            }, 40);
        });

        this.l_fb.call_console(Console.RESET_SCREEN);

        if (file_path !== undefined) {
            this.load_file(file_path);
        } else {
            this.#init_menu();
        }
    }

    async load_file(file_path) {
        const fileManager = new FileManager();
        await fileManager.open(file_path);

        const { type } = fileManager.get_ext();
        const supportedLanguages = ["python", "javascript", "c", "cpp", "java", "csharp"];
        const lexer = new Lexer(supportedLanguages.includes(type) ? type : "text", theme.BaseLanguageTheme);

        this.drawler.get_render_instance('header').text = path.basename(file_path);

        /** @type {DrawEditor} */
        const editor = this.drawler.get_render_instance("editor");
        editor.set_tokens_rows(fileManager.parse().map((line) => lexer.tokenize(line)));
        editor.set_color_theme(lexer.theme);

        this.#init_editor();
    }

    render() {
        this.l_fb.re_draw();

        this.l_fb.call_console(
            Console.SHOW_CURSOR,
            Console.SET_CURSOR_POS(this.cursor_pos.x, this.cursor_pos.y)
        );
    }

    #init_editor() {
        this.ac.abort();
        this.ac = new AbortController();

        this.input.on('press', (data) => {
            if (this.state === States.editor)
                this.editorInput.handle(data);
        });

        this.state = States.editor;
        this.render();
        this.l_fb.call_console(Console.SHOW_CURSOR);
    }

    #init_menu() {
        this.ac.abort();
        this.ac = new AbortController();

        this.input.on('press', (data) => {
            if (this.state === States.main)
                this.mainInput.handle(data);
        });

        const l_render = () => {
            this.render();
            this.l_fb.call_console(Console.HIDE_CURSOR);
        }

        this.mainInput.sub_to_char((char) => {
            /** @type { DrawMainMenu } */
            const menu = this.drawler.get_render_instance("main_menu");
            menu.open_path += char.toString();
            l_render();
        });

        this.mainInput.sub_to_delete((d) => {
            /** @type { DrawMainMenu } */
            const menu = this.drawler.get_render_instance("main_menu");
            menu.open_path = menu.open_path.slice(0, -1);
            l_render();
        });

        this.mainInput.sub_to_enter((d) => {
            const fm = new FileManager();
            /** @type { DrawMainMenu } */
            const menu = this.drawler.get_render_instance("main_menu");

            if (!fm.exists(menu.open_path)) {
                menu.error_message = "File not exists.";
                l_render();
            } else {
                this.load_file(menu.open_path);
            }
        });

        const timerId = setInterval(() => {
            /** @type { DrawMainMenu } */
            const menu = this.drawler.get_render_instance("main_menu");
            menu.update_animation();
            l_render();
        }, 200);

        this.ac.signal.addEventListener('abort', () => clearInterval(timerId), { once: true });

        this.state = States.main;
        l_render();
    }
}


export function handleKey(data, engine) {
    const key = data.toString();

    const update_cur_pos = () => {
        engine.l_fb.call_console(
            Console.SET_CURSOR_POS(engine.cursor_pos.x, engine.cursor_pos.y)
        );
    }

    const update_window_pos = () => {
        engine.render();
    }

    switch (key) {
        case "\x1B[A":
            if (engine.cursor_pos.cursorUp()) {
                engine.window_pos.windowUp();
                update_window_pos();
            }
            update_cur_pos();
            //console.log("Arrow Up");
            break;

        case "\x1B[B":
            if (engine.cursor_pos.cursorDown()) {
                engine.window_pos.windowDown();
                update_window_pos();
            }
            update_cur_pos();
            //console.log("Arrow Down");
            break;

        case "\x1B[C":
            if (engine.cursor_pos.cursorRight()) {
                engine.window_pos.windowRight();
                update_window_pos();
            }
            update_cur_pos();
            //console.log("Arrow Right");
            break;

        case "\x1B[D":
            if (engine.cursor_pos.cursorLeft()) {
                engine.window_pos.windowLeft();
                update_window_pos();
            }
            update_cur_pos();
            //console.log("Arrow Left");
            break;

        case "\x03":
            engine.l_fb.call_console(Console.CLEAR_SCREEN);
            console.log("\n");
            process.stdin.setRawMode(false);
            process.exit(0);
            break;

        default:
            if (key.length === 1) {
                //console.log("Character:", key);
            } else {
                //console.log("Unknown key:", JSON.stringify(key));
            }
    }
}
