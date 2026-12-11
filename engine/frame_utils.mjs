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
    ENABLE_MOUSE: `${ESC}[?1002h${ESC}[?1006h`,
    DISABLE_MOUSE: `${ESC}[?1002l${ESC}[?1006l`,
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

    blush: `${ESC}[38;2;255;228;242m`,
    candy: `${ESC}[38;2;255;175;215m`,
    rose: `${ESC}[38;2;214;90;160m`,
    hotpink: `${ESC}[38;2;160;50;120m`,
    sky: `${ESC}[38;2;143;208;255m`,
    violet: `${ESC}[38;2;176;124;255m`,
    gold: `${ESC}[38;2;255;226;122m`,
    silver: `${ESC}[38;2;127;184;255m`,

    bg_black: `${ESC}[48;2;10;16;32m`,
    bg_snow: `${ESC}[48;2;230;244;255m`,
    bg_candy: `${ESC}[48;2;255;150;200m`,
    bg_rose: `${ESC}[48;2;214;90;160m`,
    bg_magenta: `${ESC}[48;2;160;50;120m`,
    bg_wine: `${ESC}[48;2;110;30;85m`,
    bg_azure: `${ESC}[48;2;61;143;224m`,
    bg_plum: `${ESC}[48;2;110;60;180m`,
    bg_amber: `${ESC}[48;2;180;130;20m`,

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
