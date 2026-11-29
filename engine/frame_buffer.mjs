import { ESC, Console, Colors } from "./frame_utils.mjs"
import { contract } from "./utils.mjs"
import * as matrix from "./matrix.mjs"
import event from "events"


export const VALID_COMMANDS = new Set(
  Object.values(Console).filter((val) => typeof val === 'string')
);

export class CharData {
    char = " ";
    color = Colors.white;
    background = Colors.base_background;
    bold = false;

    constructor() { }

    setup(char, color, background, bold) {
        this.char = char;
        this.color = color;
        this.background = background;
        this.bold = bold;
    }

    serialize() {
        return `${(this.bold ? Colors.bold : "")}${this.color}${this.background}${this.char}${Colors.reset}`
    }
}

export class FrameBuffer {

    #frame_buffer = [];
    /**@type {event.EventEmitter}*/
    event = new event.EventEmitter();

    constructor() {}

    get_console_size() {
        return {
            rows: process.stdout.rows-1,
            columns: process.stdout.columns
        }
    }

    flush_buffer() {
        let sizes = this.get_console_size();

        this.#frame_buffer = Array.from(
            { length: sizes.rows },
            () => Array.from({ length: sizes.columns }, () => new CharData())
        );
    }

    set_char_buffer(position_x, position_y, char, color, bg_color, bold = false) {
        this.#validate_position(position_x, position_y);

        const setup_cell = (posX, posY, ch, cl, bg_cl, bl) => {
            this.#frame_buffer[posY][posX].setup(ch, cl, bg_cl, bl);
        };

        const valid = contract(setup_cell, Number, Number, String, String, String, Boolean)(
            position_x, position_y,
            char, color, bg_color, bold
        );
    }

    set_char_buffer_array(
        position_x_start, position_y_start,
        position_x_end, position_y_end,
        char, color, bg_color, bold = false) {

        const setup_array = (x1, y1, x2, y2, ch, cl, bg_cl, bl) => {
            matrix.fillGridCallback(this.#frame_buffer, x1, y1, x2, y2, (data) => {
                data.setup(ch, cl, bg_cl, bl);
            });
        }

        const valid = contract(setup_array, Number, Number, Number, Number, String, String, String, Boolean)(
            position_x_start, position_y_start, position_x_end, position_y_end,
            char, color, bg_color, bold
        );
    }

    call_console(...commands) {
        for (const command of commands) {
            const isCursorMove = /^\x1B\[\d+;\d+H$/.test(command);

            if (!VALID_COMMANDS.has(command) && !isCursorMove) {
                throw new Error('Invalid console command');
            }

            process.stdout.write(command);
        }
    }

    print_buffer() {
        for (const row of this.get_frame_buffer()) {
            let line = row.reduce((accumulator, /**@type {CharData}*/current) => {
                accumulator.push(current.serialize());
                return accumulator;
            }, []);
            process.stdout.write(line.join('') + '\n');
        }
    }

    get_frame_buffer() {
        return this.#frame_buffer;
    }

    #validate_position(x, y) {
        let sizes = this.get_console_size();
        if ( x < 0 || y < 0 || x >= sizes.columns || y >= sizes.rows) {
            throw new Error(`Invalid position: x(${x}) or y(${y}) less then zero or greater then size of window (${sizes.columns};${sizes.rows}).`);
        }
        return true;
    }

    re_draw() {
        this.flush_buffer();

        this.call_console(Console.CLEAR_SCREEN);

        this.event.emit("redraw", this);

        this.print_buffer()
    }

}
