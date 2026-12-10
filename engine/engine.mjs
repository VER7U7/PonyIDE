import process from "process"
import event from "events"
import { Drawler, DrawMainMenu } from "./drawler.mjs" //interface draw
import * as fb from "./frame_buffer.mjs"
import { ESC, Console, Colors } from "./frame_utils.mjs"
import { DrawText, DrawEditor, DrawLowerText } from "./drawler.mjs"
import * as theme from "./theme.mjs"
import { Lexer } from "./lexer.mjs";
import path from "node:path";
import { FileManager } from "./file_manager.mjs";
import { Input, Buttons } from "./input.mjs";
import { TextBuffer } from "./text_buffer.mjs";
import { delay } from "./utils.mjs";
import { CompilerEngine } from "../compiler/compiler_engine.mjs";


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
    min_x = 4;
    /** @type {fb.FrameBuffer} */
    l_fb;

    constructor(x, y, l_fb) { this.x = x; this.y = y; this.l_fb = l_fb; }
    setMinimumX(min_x) {
        this.min_x = min_x;
    }
    setX(x) {
        const max_x = this.l_fb.get_console_size().columns - 1;

        if (x < this.min_x) {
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
    output: 'OUTPUT',
};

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
    outputInput = new Input();
    outputRenderKeys = [];
    isRunning = false;
    file_manager = null;
    state = States.editor;

    ac = new AbortController();

    text_buffer = null;
    lexer = null;

    constructor(file_path = undefined) {
        this.l_fb = new fb.FrameBuffer();
        this.cursor_pos = new CursorPos(5, 2, this.l_fb);
        this.window_pos = new WindowPos(0, 0, this.l_fb);
        this.drawler = new Drawler(this, this.l_fb);
        this.compiler = new CompilerEngine();
        this.input.on('press', (data) => {
            if (this.state === States.output) {
                this.outputInput.handle(data);
            }
        });

            this.outputInput.sub_to_escape(() => {
                if (this.state !== States.output) return;

                for (const key of this.outputRenderKeys) {
                    this.drawler.remove_from_render_queue(key);
                }

                this.outputRenderKeys = [];

                this.state = States.editor;
                this.render();
                this.l_fb.call_console(Console.SHOW_CURSOR);
            });
        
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
        this.file_manager = new FileManager();
        await this.file_manager.open(file_path);

        const { type } = this.file_manager.get_ext();
        const supportedLanguages = ["python", "javascript", "c", "cpp", "java", "csharp"];
        this.lexer = new Lexer(supportedLanguages.includes(type) ? type : "text", theme.BaseLanguageTheme);

        this.drawler.get_render_instance('header').text = path.basename(file_path);

        this.text_buffer = new TextBuffer(file_path, this.file_manager.parse());

        /** @type {DrawEditor} */
        const editor = this.drawler.get_render_instance("editor");
        editor.set_tokens_rows(this.file_manager.parse().map((line) => this.lexer.tokenize(line)));
        editor.set_color_theme(this.lexer.theme);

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

        {
            const total_rows = this.text_buffer.buffer.length;
            const gutter_digits = String(total_rows).length;
            const gutter_width = gutter_digits + 3;
            this.cursor_pos.setMinimumX(gutter_width);
            this.cursor_pos.setX(gutter_width);
        }

        const update_cur_pos = () => {
            this.l_fb.call_console(
                Console.SET_CURSOR_POS(this.cursor_pos.x, this.cursor_pos.y)
            );
        }

        const check = (condition, action) => {
            if (condition()) {
                action();
                this.render();
            }
            update_cur_pos();
        }

        this.editorInput.sub_to_arrowUp(() => {
            check(() => this.cursor_pos.cursorUp(),
                  () => this.window_pos.windowUp());
        });
        this.editorInput.sub_to_arrowDown(() => {
            check(() => this.cursor_pos.cursorDown(),
                  () => this.window_pos.windowDown());
        });
        this.editorInput.sub_to_arrowRight(() => {
            check(() => this.cursor_pos.cursorRight(),
                  () => this.window_pos.windowRight());
        });
        this.editorInput.sub_to_arrowLeft(() => {
            check(() => this.cursor_pos.cursorLeft(),
                  () => this.window_pos.windowLeft());
        });

        this.editorInput.sub_to_enter(() => {
            const row = this.cursor_pos.y + this.window_pos.y - 2;
            const column = this.cursor_pos.x + this.window_pos.x - 5;

            this.text_buffer.enter(row, column);

            this.cursor_pos.y++;
            this.cursor_pos.x = 5;

            const editor = this.drawler.get_render_instance("editor");
            editor.tokens_rows.splice(row, 1,
                this.lexer.tokenize(this.text_buffer.buffer[row]),
                this.lexer.tokenize(this.text_buffer.buffer[row + 1])
            );

            this.render();
        });

        this.editorInput.sub_to_delete(() => {
            const row = this.cursor_pos.y + this.window_pos.y - 2;
            const column = this.cursor_pos.x + this.window_pos.x - 5;

            const result = this.text_buffer.backspace(row, column);

            if (result) {
                const rowChanged = result.row !== row;

                if (rowChanged) {
                    this.cursor_pos.y--;
                }

                this.cursor_pos.x = result.column - this.window_pos.x + 5;

                const editor = this.drawler.get_render_instance("editor");
                editor.tokens_rows.splice(row - (rowChanged ? 1 : 0),
                    rowChanged ? 2 : 1,
                    this.lexer.tokenize(this.text_buffer.buffer[result.row])
                );

                this.render();
            }
        });

        this.editorInput.sub_to_char((data) => {
            this.text_buffer.put_char(
                data.toString(),
                this.cursor_pos.y + this.window_pos.y - 2,
                this.cursor_pos.x + this.window_pos.x - 5,
                (new_pos) => {
                    const width = this.l_fb.get_console_size().columns;
                    const screen_pos = new_pos - this.window_pos.x + 5;

                    if (screen_pos >= width) {
                        const shift = screen_pos - width + 1;

                        this.window_pos.x += shift;
                        this.cursor_pos.x = width - 1;
                    } else {
                        this.cursor_pos.x = Math.max(5, screen_pos);
                    }
                }
            );

            const editor = this.drawler.get_render_instance("editor");

            const rowIndex = this.cursor_pos.y + this.window_pos.y - 2;

            while (editor.tokens_rows.length <= rowIndex) {
                editor.tokens_rows.push([]);
            }

            editor.tokens_rows[rowIndex] = this.lexer.tokenize(
                this.text_buffer.buffer[rowIndex] ?? ""
            );

            this.render();
        });

        let messageTimeout = null;

        this.editorInput.sub_to_control(async (data) => {

            /**@type {DrawLowerText}*/
            const lower_message = this.drawler.get_render_instance('lower_message');

            if (messageTimeout)
                clearTimeout(messageTimeout);

            lower_message.enable("File has been saved.");
            this.render();

            messageTimeout = setTimeout(() => {
                lower_message.disable("File has been saved.");
                this.render();
                messageTimeout = null;
            }, 2000);

        }, Buttons.CtrlS);
        
        this.editorInput.sub_to_f5(async () => {
                await this.#run_current_file();
            });
            this.state = States.editor;
            this.render();
            this.l_fb.call_console(Console.SHOW_CURSOR);
        }
        async #run_current_file() {
        if (this.isRunning) return;

        if (!this.text_buffer?.opened_path) {
            return;
        }

        const filePath = this.text_buffer.opened_path;
        const extension = path.extname(filePath).toLowerCase();

        const languageMap = {
            '.js': 'javascript',
            '.mjs': 'javascript',
            '.cjs': 'javascript',
            '.py': 'python',
            '.c': 'c',
            '.cpp': 'cpp',
            '.cc': 'cpp',
            '.cxx': 'cpp',
            '.java': 'java',
            '.cs': 'csharp',
        };

        const language = languageMap[extension];

        if (!language) {
            this.show_output([
                'Unsupported file extension.',
                `Extension: ${extension || '(none)'}`,
                '',
                'Press Esc to return.'
            ], true);
            return;
        }

        this.isRunning = true;

        this.show_output([
            `Running: ${path.basename(filePath)}`,
            `Language: ${language}`,
            '',
            'Please wait...'
        ]);

        try {
            const result = await this.compiler.run({
                language,
                filePath,
                cwd: path.dirname(filePath),
            });

            const lines = [];

            if (result.stdout) {
                lines.push('--- STDOUT ---');
                lines.push(...result.stdout.replace(/\r/g, '').split('\n'));
            }

            if (result.stderr) {
                lines.push('--- STDERR ---');
                lines.push(...result.stderr.replace(/\r/g, '').split('\n'));
            }

            if (result.error) {
                lines.push('--- ERROR ---');
                lines.push(result.error);
            }

            if (result.compilationWarnings) {
                lines.push('--- COMPILATION WARNINGS ---');
                lines.push(result.compilationWarnings);
            }

            if (result.missingRuntimes?.length) {
                lines.push('');
                lines.push(`Missing runtimes: ${result.missingRuntimes.join(', ')}`);
            }

            lines.push('');
            lines.push(
                result.success
                    ? 'Program finished successfully.'
                    : `Program failed. Phase: ${result.phase ?? 'unknown'}`
            );

            if (result.timedOut) {
                lines.push('Execution timed out.');
            }

            if (result.outputLimitExceeded) {
                lines.push('Output limit exceeded.');
            }

            if (result.exitCode !== undefined && result.exitCode !== null) {
                lines.push(`Exit code: ${result.exitCode}`);
            }

            lines.push('');
            lines.push('Press Esc to return to editor.');

            this.show_output(lines, !result.success);

        } catch (error) {
            this.show_output([
                'Execution error:',
             error.message,
             '',
                'Press Esc to return.'
         ], true);
        } finally {
         this.isRunning = false;
        }
    }

    show_output(lines, isError = false) {
        for (const key of this.outputRenderKeys) {
            this.drawler.remove_from_render_queue(key);
        }

        this.outputRenderKeys = [];

        const sizes = this.l_fb.get_console_size();
        const maxRows = sizes.rows - 3;
        const maxColumns = sizes.columns - 4;

        const header = new DrawText(
            'PROGRAM OUTPUT',
            2,
            2,
            Colors.gold
        );

        this.drawler.add_to_render_queue('output_header', header);
        this.outputRenderKeys.push('output_header');

        lines.slice(0, maxRows - 2).forEach((line, index) => {
            const key = `output_${index}`;

            const text = new DrawText(
                String(line).slice(0, maxColumns),
                index + 3,
                2,
                isError ? Colors.red : Colors.white
            );

            this.drawler.add_to_render_queue(key, text);
            this.outputRenderKeys.push(key);
        });
        let messageTimeout = null;

        this.editorInput.sub_to_control(async (data) => {
            const lower_message = this.drawler.get_render_instance('lower_message');

            if (messageTimeout) {
                clearTimeout(messageTimeout);
            }

            this.file_manager.save(
                this.text_buffer.buffer,
                this.text_buffer.opened_path
            );

            lower_message.enable("File has been saved.");
            this.render();

            messageTimeout = setTimeout(() => {
                lower_message.disable("File has been saved.");
                this.render();
                messageTimeout = null;
            }, 2000);

        }, Buttons.CtrlS);

        this.state = States.output;
        this.render();
        this.l_fb.call_console(Console.HIDE_CURSOR);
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

    switch (key) {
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
