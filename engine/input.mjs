import event from "events";

export const Buttons = {
    ArrowUp: "\x1B[A",
    ArrowDown: "\x1B[B",
    ArrowLeft: "\x1B[D",
    ArrowRight: "\x1B[C",
    ShiftArrowUp: "\x1B[1;2A",
    ShiftArrowDown: "\x1B[1;2B",
    ShiftArrowRight: "\x1B[1;2C",
    ShiftArrowLeft: "\x1B[1;2D",
    Enter: "\r",
    Delete: "\x7F",
    Backspace: "\b",
    Escape: "\x1B",
    Tab: "\t",
    F2: "\x1B[12~",
    F2Alternate: "\x1BOQ",
    F5: "\x1B[15~",
    F6: "\x1B[17~",
    F7: "\x1B[18~",
    CtrlDog: "\x00",
    // ctrls
    CtrlA: "\x01",
    CtrlC: "\x03",
    CtrlD: "\x04",
    CtrlG: "\x07",
    CtrlH: "\x08",
    CtrlI: "\x09",
    CtrlJ: "\x0A",
    CtrlK: "\x0B",
    CtrlL: "\x0C",
    CtrlM: "\x0D",
    CtrlQ: "\x11",
    CtrlS: "\x13",
    CtrlV: "\x16",
    CtrlX: "\x18",
    CtrlZ: "\x1A",
};

const CONTROL_VALUES = new Set(Object.values(Buttons));

export class Input {

    input = new event.EventEmitter();
    #pendingMouseReport = "";

    handle(data) {
        const input = data.toString();
        let key = this.#pendingMouseReport + input;
        this.#pendingMouseReport = "";

        while (key.startsWith("\x1B[<")) {
            const report = /^\x1B\[<(\d+);(\d+);(\d+)([Mm])/.exec(key);
            if (!report) {
                if (/^\x1B\[<[\d;]{0,32}$/.test(key)) this.#pendingMouseReport = key;
                return;
            }

            const [, button, x, y, action] = report;
            this.input.emit("mouse", Number(button), Number(x), Number(y), action === "m");
            key = key.slice(report[0].length);
        }
        if (!key) return;
        if (key !== input) data = Buffer.from(key);

        switch (key) {
            case Buttons.ArrowUp:
                this.input.emit('arrow_up', data);
                break;
            case Buttons.ArrowDown:
                this.input.emit('arrow_down', data);
                break;
            case Buttons.ArrowRight:
                this.input.emit('arrow_right', data);
                break;
            case Buttons.ArrowLeft:
                this.input.emit('arrow_left', data);
                break;
            case Buttons.ShiftArrowUp:
            case "\x1B[a":
                this.input.emit('shift_arrow_up', data);
                break;
            case Buttons.ShiftArrowDown:
            case "\x1B[b":
                this.input.emit('shift_arrow_down', data);
                break;
            case Buttons.ShiftArrowRight:
            case "\x1B[c":
                this.input.emit('shift_arrow_right', data);
                break;
            case Buttons.ShiftArrowLeft:
            case "\x1B[d":
                this.input.emit('shift_arrow_left', data);
                break;
            case Buttons.Enter:
                this.input.emit('enter', data);
                break;
            case Buttons.Delete:
                this.input.emit('delete', data);
                break;
            case Buttons.Backspace:
                this.input.emit('backspace', data);
                break;
            case Buttons.Escape:
                this.input.emit('escape', data);
                break;
            case Buttons.Tab:
                this.input.emit('tab', data);
                break;
            case Buttons.F5:
                this.input.emit('f5', data);
                break;
            case Buttons.F2:
            case Buttons.F2Alternate:
                this.input.emit('f2', data);
                break;

            default:
                if (CONTROL_VALUES.has(key)) {
                    this.input.emit(key, data);
                    return;
                }

                if (key.length === 1) {
                    this.input.emit('char', data);
                } else {
                    this.input.emit('unknown', data);
                }
        }
    }

    sub_to_char(arg) {
        this.input.on('char', (d) => {
            arg(d);
        });
    }

    sub_to_arrowUp(arg) {
        this.input.on('arrow_up', () => { arg(Buttons.ArrowUp); });
    }

    sub_to_arrowDown(arg) {
        this.input.on('arrow_down', () => { arg(Buttons.ArrowDown); });
    }

    sub_to_arrowRight(arg) {
        this.input.on('arrow_right', () => { arg(Buttons.ArrowRight); });
    }

    sub_to_arrowLeft(arg) {
        this.input.on('arrow_left', () => { arg(Buttons.ArrowLeft); });
    }

    sub_to_shiftArrowUp(arg) {
        this.input.on('shift_arrow_up', () => { arg(Buttons.ShiftArrowUp); });
    }

    sub_to_shiftArrowDown(arg) {
        this.input.on('shift_arrow_down', () => { arg(Buttons.ShiftArrowDown); });
    }

    sub_to_shiftArrowRight(arg) {
        this.input.on('shift_arrow_right', () => { arg(Buttons.ShiftArrowRight); });
    }

    sub_to_shiftArrowLeft(arg) {
        this.input.on('shift_arrow_left', () => { arg(Buttons.ShiftArrowLeft); });
    }

    sub_to_enter(arg) {
        this.input.on('enter', () => { arg(Buttons.Enter); });
    }

    sub_to_backspace(arg) {
        this.input.on('backspace', () => { arg(Buttons.Backspace); });
    }

    sub_to_delete(arg) {
        this.input.on('delete', () => { arg(Buttons.Delete); });
    }

    sub_to_escape(arg) {
        this.input.on('escape', () => { arg(Buttons.Escape); });
    }

    sub_to_tab(arg) {
        this.input.on('tab', () => { arg(Buttons.Tab); });
    }

    sub_to_control(arg, button_id) {
        this.input.on(button_id, (data) => { arg(data); });
    }

    sub_to_f5(arg) {
        this.input.on('f5', () => { arg(Buttons.F5); });
    }

    sub_to_mouse(arg) {
        this.input.on("mouse", arg);
    }

    sub_to_f2(arg) {
        this.input.on('f2', () => { arg(Buttons.F2); });
    }

}
