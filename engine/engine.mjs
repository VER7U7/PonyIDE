import process from "process"
import event from "events"
import Drawler from "./drawler.mjs" //interface draw
import * as fb from "./frame_buffer.mjs"
import { ESC, Console, Colors, BaseStyleUI } from "./frame_utils.mjs"


export class CursorPos {
    x; y;
    /** @type {fb.FrameBuffer} */
    l_fb;

    constructor(x, y, l_fb) { this.x = x; this.y = y; this.l_fb = l_fb; }
    setX(x) {
        if (x >= 2 && x <= this.l_fb.get_console_size().rows - 1)
            this.x = x;
    }
    setY(y) {
        if (y >= 2 && y <= this.l_fb.get_console_size().columns - 1)
            this.y = y;
    }
    cursorUp() {
        this.setX(this.x-1);
    }
    cursorDown() {
        this.setX(this.x+1);
    }
    cursorLeft() {
        this.setY(this.y-1);
    }
    cursorRight() {
        this.setY(this.y+1);
    }
}


export default class EditorEngine {
    /** @type {event.EventEmitter} */
    input = new event.EventEmitter();
    /** @type { Drawler } */
    drawler;
    /** @type { fb.FrameBuffer } */
    l_fb;
    /** @type { CursorPos } */
    cursor_pos;


    constructor() {
        this.l_fb = new fb.FrameBuffer();
        this.cursor_pos = new CursorPos(2, 2, this.l_fb);
        this.drawler = new Drawler(this, this.l_fb);

        process.stdin.setRawMode(true);
        process.stdin.on("data", (data) => {
            handleKey(data, this);
            this.input.emit('press', data);
        });
    }


    render() {
        this.l_fb.flush_buffer();

        this.l_fb.call_console(Console.CLEAR_SCREEN);

        this.drawler.draw_interface(BaseStyleUI);
        this.l_fb.print_buffer()

        this.l_fb.call_console(
            Console.SET_CURSOR_POS(this.cursor_pos.x, this.cursor_pos.y)
        );
    }

}


export function handleKey(data, engine) {
    const key = data.toString();

    const update_cur_pos = () => {
        engine.l_fb.call_console(
            Console.SET_CURSOR_POS(engine.cursor_pos.x, engine.cursor_pos.y)
        );
    }

    switch (key) {
        case "\x1B[A":
            engine.cursor_pos.cursorUp();
            update_cur_pos();
            //console.log("Arrow Up");
            break;

        case "\x1B[B":
            engine.cursor_pos.cursorDown();
            update_cur_pos();
            //console.log("Arrow Down");
            break;

        case "\x1B[C":
            engine.cursor_pos.cursorRight();
            update_cur_pos();
            //console.log("Arrow Right");
            break;

        case "\x1B[D":
            engine.cursor_pos.cursorLeft();
            update_cur_pos();
            //console.log("Arrow Left");
            break;

        case "\r":
            //console.log("Enter");
            break;

        case "\x7F":
        case "\b":
            //console.log("Backspace");
            break;

        case "\x1B":
            //console.log("Escape");
            break;

        case "\t":
            //console.log("Tab");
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
