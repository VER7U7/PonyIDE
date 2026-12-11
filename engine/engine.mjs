
import process from "node:process";
import event from "node:events";
import * as fb from "./frame_buffer.mjs";
import { DrawMainMenu, Drawler, DrawText, DrawEditor } from "./drawler.mjs";
import { Console, Colors, MinimumSizes } from "./frame_utils.mjs";
import { Lexer } from "./lexer.mjs";
import path from "node:path";
import { FileManager } from "./file_manager.mjs";
import { Input, Buttons } from "./input.mjs";
import { TextBuffer } from "./text_buffer.mjs";
import * as theme from "./theme.mjs";
import { CompilerEngine } from "../compiler/compiler_engine.mjs";
import * as settings from "./settings.mjs";

export class WindowPos {
    x;
    y;
    l_fb;

    constructor(x, y, l_fb) {
        this.x = x;
        this.y = y;
        this.l_fb = l_fb;
    }

    setX(x) {
        if (x >= 0) this.x = x;
    }

    setY(y) {
        if (y >= 0) this.y = y;
    }

    windowUp() { this.setY(this.y - 1); }
    windowDown() { this.setY(this.y + 1); }
    windowLeft() { this.setX(this.x - 1); }
    windowRight() { this.setX(this.x + 1); }
}

export class CursorPos {
    x;
    y;
    min_x = 4;
    /** @type {fb.FrameBuffer} */
    l_fb;

    constructor(x, y, l_fb) {
        this.x = x;
        this.y = y;
        this.l_fb = l_fb;
    }

    setMinimumX(min_x) {
        this.min_x = min_x;
    }

    setX(x) {
        const max_x = this.l_fb.get_console_size().columns - 1;

        if (x < this.min_x || x > max_x) return true;

        this.x = x;
        return false;
    }

    setY(y) {
        const max_y = this.l_fb.get_console_size().rows - 1;

        if (y < 2 || y > max_y) return true;

        this.y = y;
        return false;
    }

    cursorUp() { return this.setY(this.y - 1); }
    cursorDown() { return this.setY(this.y + 1); }
    cursorLeft() { return this.setX(this.x - 1); }
    cursorRight() { return this.setX(this.x + 1); }
}

export const States = {
    editor: "EDITOR",
    main: "MAIN",
    output: "OUTPUT",
    settings: "SETTINGS"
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
    /** @type { Input } */
    settingsInput = new Input();
    /** @type { Input } */
    outputInput = new Input();

    outputRenderKeys = [];
    outputLines = [];
    outputInputBuffer = "";

    isRunning = false;
    state = States.editor;
    selectedLines = null;
    #copiedLines = [];

    ac = new AbortController();

    /** @type { FileManager } */
    file_manager = null;
    /** @type { TextBuffer } */
    text_buffer = null;
    /** @type { Lexer } */
    lexer = null;
    /** @type { CompilerEngine } */
    compiler = null;

    constructor(file_path = undefined) {
        this.l_fb = new fb.FrameBuffer();

        this.cursor_pos = new CursorPos(5, 2, this.l_fb);
        this.window_pos = new WindowPos(0, 0, this.l_fb);

        this.drawler = new Drawler(this, this.l_fb);
        this.compiler = new CompilerEngine();

        process.stdin.setRawMode(true);
        process.stdin.on("data", data => {
            handleKey(data, this);
            this.input.emit("press", data);
        });

        this.#init_events();
        this.#init_buttons();

        let resize_timer = null;
        process.stdout.on("resize", () => {
            clearTimeout(resize_timer);

            resize_timer = setTimeout(() => {
                this.l_fb.call_console(Console.CLEAR_SCREEN);

                const sizes = this.l_fb.get_console_size();

                this.cursor_pos.x = Math.min(
                    this.cursor_pos.x,
                    sizes.columns - 1
                );

                this.cursor_pos.y = Math.min(
                    this.cursor_pos.y,
                    sizes.rows - 1
                );

                if (this.state === States.output) {
                    this.#render_output();
                } else {
                    this.render();
                }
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
        const supportedLanguages = [ "python", "javascript", "c", "cpp", "java", "csharp" ];
        this.lexer = new Lexer(supportedLanguages.includes(type) ? type : "text", theme.BaseLanguageTheme);

        this.drawler.get_render_instance("header").text = path.basename(file_path);
        this.text_buffer = new TextBuffer(file_path, this.file_manager.parse());

        /** @type {DrawEditor} */
        const editor = this.drawler.get_render_instance("editor");
        editor.set_tokens_rows(this.file_manager.parse().map(line => this.lexer.tokenize(line)));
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

    #init_events() {
        this.input.on("press", data => {
            if (this.state === States.editor) {
                this.editorInput.handle(data);
            }
            if (this.state === States.output) {
                this.outputInput.handle(data);
            }
            if (this.state === States.main) {
                this.mainInput.handle(data);
            }
            if (this.state === States.settings) {
                this.settingsInput.handle(data);
            }
        });
    }

    #init_buttons() {
        //output
        this.outputInput.sub_to_char(char => {
            if (!this.isRunning) return;
            this.outputInputBuffer += char.toString();
            this.#render_output();
        });
        this.outputInput.sub_to_delete(() => {
            if (!this.isRunning) return;
            this.outputInputBuffer =
                this.outputInputBuffer.slice(0, -1);
            this.#render_output();
        });
        this.outputInput.sub_to_enter(() => {
            if (!this.isRunning) return;
            const input = this.outputInputBuffer;
            this.outputInputBuffer = "";
            this.compiler.writeToStdin(input + "\n");
            this.#render_output();
        });
        this.outputInput.sub_to_escape(() => {
            if (this.state !== States.output || this.isRunning) return;
            this.#clear_output();
            this.state = States.editor;
            this.l_fb.call_console(Console.ENABLE_MOUSE);
            this.render();
            this.l_fb.call_console(Console.SHOW_CURSOR);
        });


    }

    #init_editor() {
        this.ac.abort();
        this.ac = new AbortController();
        this.selectedLines = null;
        let mouseAnchor = null;
        let shiftAnchor = null;

        const clearSelection = () => {
            const hadSelection = this.selectedLines !== null;
            this.selectedLines = null;
            mouseAnchor = null;
            shiftAnchor = null;
            return hadSelection;
        };

        const update_minimum = () => {
            const total_rows = this.text_buffer.buffer.length;
            const gutter_digits = String(total_rows).length;
            const gutter_width = gutter_digits + 4;

            this.cursor_pos.setMinimumX(gutter_width);
        }
        this.cursor_pos.setX(this.cursor_pos.min_x);
        update_minimum();

        const update_cur_pos = () => {
            this.l_fb.call_console(Console.SET_CURSOR_POS(this.cursor_pos.x, this.cursor_pos.y));
        };

        const check = (condition, action) => {
            const hadSelection = clearSelection();
            const scroll = condition();
            if (scroll) action();
            if (scroll || hadSelection) this.render();
            update_cur_pos();
        };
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

        const getCurrentRow = () => {
            const maxRow = Math.max(0, this.text_buffer.buffer.length - 1);
            const rawRow = this.cursor_pos.y + this.window_pos.y - 2;
            return Math.max(0, Math.min(maxRow, rawRow));
        };

        const moveWithShift = (condition, action) => {
            const startRow = getCurrentRow();
            if (shiftAnchor === null) {
                shiftAnchor = this.selectedLines
                    ? (startRow <= this.selectedLines.firstRow
                        ? this.selectedLines.lastRow
                        : this.selectedLines.firstRow)
                    : startRow;
            }

            const scroll = condition();
            if (scroll) action();

            const endRow = getCurrentRow();
            this.selectedLines = {
                firstRow: Math.min(shiftAnchor, endRow),
                lastRow: Math.max(shiftAnchor, endRow)
            };

            this.render();
            update_cur_pos();
        };

        this.editorInput.sub_to_shiftArrowUp(() => {
            moveWithShift(() => this.cursor_pos.cursorUp(),
                          () => this.window_pos.windowUp());
        });
        this.editorInput.sub_to_shiftArrowDown(() => {
            moveWithShift(() => this.cursor_pos.cursorDown(),
                          () => this.window_pos.windowDown());
        });
        this.editorInput.sub_to_shiftArrowRight(() => {
            moveWithShift(() => this.cursor_pos.cursorRight(),
                          () => this.window_pos.windowRight());
        });
        this.editorInput.sub_to_shiftArrowLeft(() => {
            moveWithShift(() => this.cursor_pos.cursorLeft(),
                          () => this.window_pos.windowLeft());
        });

        const undoHistory = [];
        const rememberEdit = (lines = this.text_buffer.buffer.slice()) => {
            if (undoHistory.length === 100) undoHistory.shift();
            undoHistory.push({
                lines,
                cursorX: this.cursor_pos.x,
                cursorY: this.cursor_pos.y,
                windowX: this.window_pos.x,
                windowY: this.window_pos.y
            });
        };

        const refreshText = () => {
            this.lexer.load_language(this.lexer.language);
            const editor = this.drawler.get_render_instance("editor");
            editor.set_tokens_rows(this.text_buffer.buffer.map(line => this.lexer.tokenize(line)));
            this.render();
        };

        const moveToLineStart = (row) => {
            const visibleRows = Math.max(1, this.l_fb.get_console_size().rows - 2);
            this.window_pos.y = Math.max(row - visibleRows + 1, Math.min(this.window_pos.y, row));
            this.window_pos.x = 0;
            this.cursor_pos.y = row - this.window_pos.y + 2;
            update_minimum();
            this.cursor_pos.x = this.cursor_pos.min_x;
        };

        this.editorInput.sub_to_control(() => {
            mouseAnchor = null;
            this.selectedLines = { firstRow: 0, lastRow: this.text_buffer.buffer.length - 1 };
            this.render();
        }, Buttons.CtrlA);

        const copySelection = () => {
            if (!this.selectedLines) return;
            const { firstRow, lastRow } = this.selectedLines;
            this.#copiedLines = this.text_buffer.buffer.slice(firstRow, lastRow + 1);
        };
        this.editorInput.sub_to_control(copySelection, Buttons.CtrlC);
        this.editorInput.sub_to_control(copySelection, Buttons.F6);

        const pasteLines = () => {
            if (!this.#copiedLines.length) return;

            const lines = this.text_buffer.buffer;
            const selection = this.selectedLines;
            const cursorRow = this.cursor_pos.y + this.window_pos.y - 2;
            const isEmpty = lines.length === 1 && lines[0] === "";
            const firstRow = selection?.firstRow ?? (isEmpty ? 0 : Math.min(cursorRow, lines.length));
            const removedRows = selection ? selection.lastRow - firstRow + 1 : Number(isEmpty);

            rememberEdit();
            clearSelection();
            this.text_buffer.buffer = [
                ...lines.slice(0, firstRow),
                ...this.#copiedLines,
                ...lines.slice(firstRow + removedRows)
            ];
            moveToLineStart(firstRow);
            refreshText();
        };
        this.editorInput.sub_to_control(pasteLines, Buttons.CtrlV);
        this.editorInput.sub_to_control(pasteLines, Buttons.F7);

        this.editorInput.sub_to_escape(() => {
            if (clearSelection()) this.render();
        });

        this.editorInput.sub_to_mouse((button, x, y, released) => {
            if (released) {
                if ((button & 3) === 0) mouseAnchor = null;
                return;
            }
            const { columns, rows } = this.l_fb.get_console_size();
            if (columns < MinimumSizes.x || rows < MinimumSizes.y ||
                x < 2 || x >= columns || y < 2 || y >= rows) return;

            const row = this.window_pos.y + y - 2;
            if (row >= this.text_buffer.buffer.length) return;

            const unmodifiedButton = button & ~28;
            if (unmodifiedButton === 0) mouseAnchor = row;
            else if (unmodifiedButton !== 32 || mouseAnchor === null) return;

            this.selectedLines = {
                firstRow: Math.min(mouseAnchor, row),
                lastRow: Math.max(mouseAnchor, row)
            };
            this.render();
        });

        this.editorInput.sub_to_control(() => {
            const hadSelection = clearSelection();
            const edit = undoHistory.pop();
            if (!edit) {
                if (hadSelection) this.render();
                return;
            }

            this.text_buffer.buffer = edit.lines;
            update_minimum();
            this.cursor_pos.x = edit.cursorX;
            this.cursor_pos.y = edit.cursorY;
            this.window_pos.x = edit.windowX;
            this.window_pos.y = edit.windowY;
            refreshText();
        }, Buttons.CtrlZ);

        this.editorInput.sub_to_enter(() => {
            clearSelection();
            const row = this.cursor_pos.y + this.window_pos.y - 2;
            const column = this.cursor_pos.x + this.window_pos.x - + this.cursor_pos.min_x;

            rememberEdit();
            this.text_buffer.enter(row, column);

            this.cursor_pos.y++;
            this.cursor_pos.x = + this.cursor_pos.min_x;

            const editor = this.drawler.get_render_instance("editor");
            editor.tokens_rows.splice(row, 1,
                this.lexer.tokenize(this.text_buffer.buffer[row]),
                this.lexer.tokenize(this.text_buffer.buffer[row + 1])
            );
            update_minimum();
            this.render();
        });

        const deleteBackward = () => {
            if (this.selectedLines) {
                const { firstRow, lastRow } = this.selectedLines;
                const lines = this.text_buffer.buffer;
                clearSelection();
                if (lines.length === 1 && lines[0] === "") {
                    this.render();
                    return;
                }

                rememberEdit();
                lines.splice(firstRow, lastRow - firstRow + 1);
                if (!lines.length) lines.push("");

                const row = Math.min(firstRow, lines.length - 1);
                moveToLineStart(row);
                refreshText();
                return;
            }

            const row = this.cursor_pos.y + this.window_pos.y - 2;
            const column = this.cursor_pos.x + this.window_pos.x - + this.cursor_pos.min_x;

            const previousLines = this.text_buffer.buffer.slice();
            const result = this.text_buffer.backspace(row, column);

            if (result) {
                const rowChanged = result.row !== row;
                if (rowChanged || previousLines[row] !== this.text_buffer.buffer[row]) {
                    rememberEdit(previousLines);
                }

                if (rowChanged) {
                    this.cursor_pos.y--;
                }

                this.cursor_pos.x = result.column - this.window_pos.x + + this.cursor_pos.min_x;

                const editor = this.drawler.get_render_instance("editor");
                editor.tokens_rows.splice(row - (rowChanged ? 1 : 0),
                    rowChanged ? 2 : 1,
                    this.lexer.tokenize(this.text_buffer.buffer[result.row])
                );
                update_minimum();
                this.render();
            }
        };
        this.editorInput.sub_to_backspace(deleteBackward);
        this.editorInput.sub_to_delete(deleteBackward);

        this.editorInput.sub_to_char((data) => {
            clearSelection();
            rememberEdit();
            this.text_buffer.put_char(
                data.toString(),
                this.cursor_pos.y + this.window_pos.y - 2,
                this.cursor_pos.x + this.window_pos.x - this.cursor_pos.min_x,
                (new_pos) => {
                    update_minimum();
                    const width = this.l_fb.get_console_size().columns;
                    const screen_pos = new_pos - this.window_pos.x + this.cursor_pos.min_x;

                    if (screen_pos >= width) {
                        const shift = screen_pos - width + 1;

                        this.window_pos.x += shift;
                        this.cursor_pos.x = width - 1;
                    } else {
                        this.cursor_pos.x = Math.max(this.cursor_pos.min_x, screen_pos);
                    }
                }
            );

            /** @type { DrawEditor }*/
            const editor = this.drawler.get_render_instance("editor");
            const rowIndex = this.cursor_pos.y + this.window_pos.y - 2;

            while (editor.tokens_rows.length <= rowIndex) {
                editor.tokens_rows.push([]);
            }

            editor.tokens_rows[rowIndex] = this.lexer.tokenize(this.text_buffer.buffer[rowIndex] ?? "");

            this.render();
        });
        this.editorInput.sub_to_tab(() => {
            clearSelection();
            this.text_buffer.put_char(
                '\t',
                this.cursor_pos.y + this.window_pos.y - 2,
                this.cursor_pos.x + this.window_pos.x - this.cursor_pos.min_x,
                (new_pos) => {
                    update_minimum();
                    const width = this.l_fb.get_console_size().columns;
                    const screen_pos = new_pos - this.window_pos.x + this.cursor_pos.min_x;

                    if (screen_pos >= width) {
                        const shift = screen_pos - width + 1;

                        this.window_pos.x += shift;
                        this.cursor_pos.x = width - 1;
                    } else {
                        this.cursor_pos.x = Math.max(this.cursor_pos.min_x, screen_pos);
                    }
                });

            /** @type { DrawEditor }*/
            const editor = this.drawler.get_render_instance("editor");
            const rowIndex = this.cursor_pos.y + this.window_pos.y - 2;

            while (editor.tokens_rows.length <= rowIndex) {
                editor.tokens_rows.push([]);
            }

            editor.tokens_rows[rowIndex] = this.lexer.tokenize(this.text_buffer.buffer[rowIndex] ?? "");

            update_minimum();
            this.render();
        });

        let messageTimeout = null;
        this.editorInput.sub_to_control(async () => {
            const lower_message =
                this.drawler.get_render_instance("lower_message");

            if (messageTimeout) {
                clearTimeout(messageTimeout);
            }

            try {
                await this.file_manager.save(
                    this.text_buffer.buffer,
                    this.text_buffer.opened_path
                );

                lower_message.enable("File has been saved.");
            } catch (error) {
                lower_message.enable(
                    `Save error: ${error.message}`
                );
            }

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

        this.l_fb.call_console(Console.ENABLE_MOUSE);
        this.render();
        this.l_fb.call_console(Console.SHOW_CURSOR);
    }

    async #run_current_file() {
        if (this.isRunning) return;

        if (!this.text_buffer?.opened_path) return;

        try {
            await this.file_manager.save(
                this.text_buffer.buffer,
                this.text_buffer.opened_path
            );
        } catch (error) {
            this.show_output([`Save error: ${error.message}`], true);
            return;
        }

        const language = this.file_manager.get_ext().type;
        if (!language) {
            this.show_output(["Unsupported file extension."], true);
            return;
        }

        this.isRunning = true;
        this.outputLines = [`Running: ${path.basename(this.file_manager.currentPath)}`,""];
        this.outputInputBuffer = "";
        this.state = States.output;
        this.l_fb.call_console(Console.DISABLE_MOUSE);

        this.#render_output();

        try {
            const result = await this.compiler.run({
                language,
                filePath: this.file_manager.currentPath,
                cwd: path.dirname(this.file_manager.currentPath),

                timeoutMs: 300000,

                onStdout: data => {
                    this.#append_output(data);
                },

                onStderr: data => {
                    this.#append_output(data, Colors.red);
                }
            });

            if (result.error) {
                this.#append_output(`\nERROR: ${result.error}\n`, Colors.red);
            }

            if (result.compilationWarnings) {
                this.#append_output(`\nCompilation warnings:\n${result.compilationWarnings}`, Colors.gold);
            }

            if (result.missingRuntimes?.length) {
                this.#append_output(`Missing runtimes: ${result.missingRuntimes.join(", ")}\n`, Colors.red);
            }

            if (result.timedOut) {
                this.#append_output("\nExecution timed out.\n", Colors.red);
            }

            if (result.outputLimitExceeded) {
                this.#append_output("Output limit exceeded.\n", Colors.red);
            }

            this.#append_output(
                `\n${result.success
                    ? "Program finished successfully."
                    : "Program failed."
                }\n`
            );

            if (result.exitCode !== undefined && result.exitCode !== null) {
                this.#append_output(`Exit code: ${result.exitCode}\n`);
            }

        } catch (error) {
            this.#append_output(`\nExecution error: ${error.message}\n`, Colors.red);
        } finally {
            this.isRunning = false;
            this.outputInputBuffer = "";
            this.#append_output("\nPress Esc to return to editor.\n");
        }
    }

    show_output(lines, isError = false) {
        this.#clear_output();

        this.outputLines = lines.map(line => String(line));
        this.state = States.output;
        this.l_fb.call_console(Console.DISABLE_MOUSE);

        this.#render_output();

        this.l_fb.call_console(Console.HIDE_CURSOR);
    }

    #init_menu() {
        this.ac.abort();
        this.ac = new AbortController();

        const l_render = () => {
            this.render();
            this.l_fb.call_console(Console.HIDE_CURSOR);
        };

        this.mainInput.sub_to_char(char => {
            const menu = this.drawler.get_render_instance("main_menu");
            menu.open_path += char.toString();
            l_render();
        });

        this.mainInput.sub_to_delete(() => {
            const menu = this.drawler.get_render_instance("main_menu");
            menu.open_path = menu.open_path.slice(0, -1);
            l_render();
        });

        this.mainInput.sub_to_enter(() => {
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

        this.mainInput.sub_to_f2(() => {
            this.state = States.settings;
            const settingsMenu = this.drawler.get_render_instance("settings_menu");
            settingsMenu.error_message = "";
            l_render();
        });

        this.settingsInput.sub_to_arrowUp(() => {
            const menu = this.drawler.get_render_instance("settings_menu");
            menu.selected_index = (menu.selected_index + settings.SettingsOptions.length - 1) % settings.SettingsOptions.length;
            l_render();
        });

        this.settingsInput.sub_to_arrowDown(() => {
            const menu = this.drawler.get_render_instance("settings_menu");
            menu.selected_index = (menu.selected_index + 1) % settings.SettingsOptions.length;
            l_render();
        });

        const changeSelectedSetting = async (direction) => {
            const menu = this.drawler.get_render_instance("settings_menu");
            if (menu.saving) return;

            const option = settings.SettingsOptions[menu.selected_index];
            const currentValue = settings.getParam(option.key, option.key === "tab_size" ? 4 : option.values[0]);
            const currentIndex = option.values.indexOf(currentValue);
            const nextIndex = (currentIndex + direction + option.values.length) % option.values.length;

            settings.setParam(option.key, option.values[nextIndex]);
            menu.error_message = "";
            menu.saving = true;
            try {
                await settings.saveSettings();
            } catch (error) {
                settings.setParam(option.key, currentValue);
                menu.error_message = `Could not save settings: ${error.message}`;
            } finally {
                menu.saving = false;
                l_render();
            }
        };

        this.settingsInput.sub_to_arrowLeft(() => changeSelectedSetting(-1));
        this.settingsInput.sub_to_arrowRight(() => changeSelectedSetting(1));
        this.settingsInput.sub_to_enter(() => changeSelectedSetting(1));
        this.settingsInput.sub_to_escape(() => {
            this.state = States.main;
            l_render();
        });

        const timerId = setInterval(() => {
            /** @type { DrawMainMenu } */
            const menu = this.drawler.get_render_instance("main_menu");
            menu.update_animation();
            l_render();
        }, 200);

        this.ac.signal.addEventListener("abort", () => clearInterval(timerId), { once: true } );

        this.state = States.main;
        l_render();
    }

    #clear_output() {
        for (const key of this.outputRenderKeys) {
            this.drawler.remove_from_render_queue(key);
        }

        this.outputRenderKeys = [];
        this.outputLines = [];
        this.outputInputBuffer = "";
    }

    #append_output(data, color = Colors.white) {
        const normalized = String(data).replace(/\r/g, "");
        const parts = normalized.split("\n");

        if (this.outputLines.length === 0) {
            this.outputLines.push("");
        }

        this.outputLines[this.outputLines.length - 1] += parts[0];

        for (let i = 1; i < parts.length; i++) {
            this.outputLines.push(parts[i]);
        }

        this.#render_output();
    }

    #render_output() {
        const sizes = this.l_fb.get_console_size();

        const maxRows = Math.max(1, sizes.rows - 5);
        const maxColumns = Math.max(1, sizes.columns - 4);

        for (const key of this.outputRenderKeys) {
            this.drawler.remove_from_render_queue(key);
        }

        this.outputRenderKeys = [];

        const visibleLines = this.outputLines.slice(-maxRows);

        visibleLines.forEach((line, index) => {
            const key = `output_${index}`;

            this.drawler.add_to_render_queue(
                key,
                new DrawText(
                    String(line).slice(0, maxColumns),
                    index + 2,
                    2,
                    Colors.white
                )
            );

            this.outputRenderKeys.push(key);
        });

        if (this.isRunning) {
            this.#render_output_input();
        } else {
            this.render();
            this.l_fb.call_console(Console.HIDE_CURSOR);
        }
    }

    #render_output_input() {
        const sizes = this.l_fb.get_console_size();
        const row = sizes.rows - 2;

        this.drawler.add_to_render_queue(
            "output_input",
            new DrawText(
                `> ${this.outputInputBuffer}`.slice(
                    0,
                    sizes.columns - 4
                ),
                row,
                2,
                Colors.gold
            )
        );

        this.outputRenderKeys.push("output_input");

        this.render();

        this.l_fb.call_console(
            Console.SET_CURSOR_POS(
                Math.min(
                    4 + this.outputInputBuffer.length,
                    sizes.columns - 1
                ),
                row
            )
        );
    }
}

export function handleKey(data, engine) {
    const key = data.toString();

    if (engine.state === States.output && key === Buttons.CtrlC && engine.isRunning) {
        engine.compiler.stop();
    }

    if (key === Buttons.CtrlQ) {
        if (engine.isRunning) engine.compiler.stop();
        engine.l_fb.call_console(Console.DISABLE_MOUSE, Console.CLEAR_SCREEN);
        process.stdin.setRawMode(false);
        process.exit(0);
    }
}
