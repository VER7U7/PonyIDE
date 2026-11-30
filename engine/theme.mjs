import * as settings from "./settings.mjs"
import { Colors } from "./frame_utils.mjs"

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

export const BaseLanguageTheme = {
    keyword: { color: Colors.green, bg: Colors.base_background },
    whitespace: { color: Colors.white, bg: Colors.base_background },
    string: { color: Colors.white, bg: Colors.base_background },
    set: { color: Colors.gray, bg: Colors.base_background },
    integer: { color: Colors.orange, bg: Colors.base_background },
    endliner: { color: Colors.red, bg: Colors.base_background },
    comment: { color: Colors.blue, bg: Colors.base_background },
    tab: { color: Colors.white, bg: Colors.base_background },
}
