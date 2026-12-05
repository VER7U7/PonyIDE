import event from "events";

export const Buttons = {
    ArrowUp: "\x1B[A",
    ArrowDown: "\x1B[B",
    ArrowLeft: "\x1B[D",
    ArrowRight: "\x1B[C",
    Enter: "\r",
    Delete: "\x7F",
    Backspace: "\b",
    Escape: "\x1B",
    Tab: "\t",
    CtrlDog: "\x00",
    //ctrls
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
    CtrlX: "\x18",
    CtrlZ: "\x1A",
};

export class Input {

    input = new event.EventEmitter();

    handle(data) {
        const key = data.toString();

        switch (key) {
            case "\x1B[A":
                this.input.emit('arrow_up', data);
                //console.log("Arrow Up");
                break;

            case "\x1B[B":
                this.input.emit('arrow_down', data);
                //console.log("Arrow Down");
                break;

            case "\x1B[C":
                this.input.emit('arrow_right', data);
                //console.log("Arrow Right");
                break;

            case "\x1B[D":
                this.input.emit('arrow_left', data);
                //console.log("Arrow Left");
                break;

            case "\r":
                this.input.emit('enter', data);
                //console.log("Enter");
                break;

            case "\x7F":
                this.input.emit('delete', data);
                //console.log("Delete");
                break;
            case "\b":
                this.input.emit('backspace', data);
                //console.log("Backspace");
                break;

            case "\x1B":
                this.input.emit('escape', data);
                //console.log("Escape");
                break;

            case "\t":
                this.input.emit('tab', data);
                //console.log("Tab");
                break;

            case Buttons.CtrlC:
            case Buttons.CtrlD:
            case Buttons.CtrlG:
            case Buttons.CtrlH:
            case Buttons.CtrlI:
            case Buttons.CtrlJ:
            case Buttons.CtrlK:
            case Buttons.CtrlL:
            case Buttons.CtrlM:
            case Buttons.CtrlQ:
            case Buttons.CtrlS:
            case Buttons.CtrlX:
            case Buttons.CtrlZ:
                this.input.emit(key, data);
                break;

            default:
                if (key.length === 1) {
                    this.input.emit('char', data);
                } else {
                    this.input.emit('unknown', data);
                    //console.log("Unknown key:", JSON.stringify(key));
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

}
