import * as settings from "./settings.mjs"
import { Colors } from "./frame_utils.mjs"
import { frames as ponyFrames } from "./tools/unicorn_pixel.mjs";

export const BaseStyleUI = {

    get base_borders_color() {
        const color = Colors[settings.getParam("border_color", "pink")];
        return color ?? Colors.pink;
    },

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

    maskot_frames: ponyFrames,
    maskot_fps: 8,
    maskot_scale: 2,
}

export const BaseLanguageTheme = {
    keyword: { color: Colors.rgb(198, 120, 221), bg: Colors.base_background },
    type: { color: Colors.rgb(86, 182, 194), bg: Colors.base_background },
    identifier: { color: Colors.rgb(220, 223, 228), bg: Colors.base_background },
    constant: { color: Colors.rgb(229, 192, 123), bg: Colors.base_background },
    builtin: { color: Colors.rgb(86, 182, 194), bg: Colors.base_background },
    decorator: { color: Colors.rgb(209, 154, 102), bg: Colors.base_background },
    whitespace: { color: Colors.rgb(220, 223, 228), bg: Colors.base_background },
    string: { color: Colors.rgb(152, 195, 121), bg: Colors.base_background },
    set: { color: Colors.rgb(224, 108, 117), bg: Colors.base_background },
    integer: { color: Colors.rgb(209, 154, 102), bg: Colors.base_background },
    float: { color: Colors.rgb(86, 156, 214), bg: Colors.base_background },
    endliner: { color: Colors.rgb(171, 178, 191), bg: Colors.base_background },
    punctuation: { color: Colors.rgb(171, 178, 191), bg: Colors.base_background },
    preprocessor: { color: Colors.rgb(198, 120, 221), bg: Colors.base_background },
    comment: { color: Colors.rgb(145, 153, 168), bg: Colors.base_background },
    tab: { color: Colors.rgb(220, 223, 228), bg: Colors.base_background },
}
