export const ESC = '\x1B';


export const MinimumSizes = {
    x: 50, y: 20
}

export const Console = {
    ESC,
    RESET_SCREEN: `${ESC}c`,
    CLEAR_SCREEN: `${ESC}[2J${ESC}[3J`,
    MOVE_CURSOR_LEFT_UP: `${ESC}[1;1H`,
    SHOW_CURSOR: `${ESC}[?25h`,
    HIDE_CURSOR: `${ESC}[?25l`,
    SET_CURSOR_POS: (x, y) => `${ESC}[${y};${x}H`,
};

export const Colors = {
    reset: `${ESC}[0m`,

    black: `${ESC}[30m`,
    red: `${ESC}[31m`,
    green: `${ESC}[32m`,
    yellow: `${ESC}[33m`,
    blue: `${ESC}[34m`,
    magenta: `${ESC}[35m`,
    cyan: `${ESC}[36m`,
    white: `${ESC}[37m`,
    gray: `${ESC}[38;5;240m`,
    orange: `${ESC}[38;5;214m`,

    pink: `${ESC}[38;5;128m`,

    //modifiers
    bold: `${ESC}[1m`,
    italic: `${ESC}[3m`,
    underline: `${ESC}[4m`,
    inverse: `${ESC}[7m`,

    base_background: `${ESC}[48;2;30;30;30m`,

    rgb(r, g, b) {
        return `${ESC}[38;2;${r};${g};${b}m`;
    },

    bgRgb(r, g, b) {
        return `${ESC}[48;2;${r};${g};${b}m`;
    }
}
