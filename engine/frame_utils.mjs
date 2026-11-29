export const ESC = '\x1B';

export const Console = {
    ESC,
    CLEAR_SCREEN: `${ESC}c`,
    MOVE_CURSOR_LEFT_UP: `${ESC}[0;0H`,
    SHOW_CURSOR: `${ESC}[?25l`,
    HIDE_CURSOR: `${ESC}[?25h`,
    SET_CURSOR_POS: (x, y) => `${ESC}[${x};${y}H`,
}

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



export const BaseStyleUI = {

    base_borders_color: Colors.pink,

    //UI
    vertical: "│",
    horizontal: "─",
    up_left_corner: "╭",
    up_right_corner: "╮",
    bottom_left_corner: "╰",
    bottom_right_corner: "╯",
    vertical_and_right: "├",
    vertical_and_left: "┤",
    horizontal_and_down: "┬",
    horizontal_and_up: "┴",
    horizontal_and_vertical: "┼",


    //LOADING
    loading_frame_1: "/",
    loading_frame_2: "-",
    loading_frame_3: "\\",
    loading_frame_3: "|",
}
