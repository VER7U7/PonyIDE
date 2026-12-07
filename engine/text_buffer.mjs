import * as settings from "./settings.mjs";
import { Lexer } from "./lexer.mjs";

export class TextBuffer {

    opened_path = "";
    buffer = [];
    constructor(opened_path, lines) {
        this.opened_path = opened_path;
        this.buffer = lines;
    }


    put_char(text, row, column, pivot_shift) {
        const tab_size = settings.getParam("tab_size", 4);

        while (this.buffer.length <= row) {
            this.buffer.push("");
        }

        const line = this.buffer[row];
        const realPosition = visualToStringIndex(line, column, tab_size);

        const newLine = insertAt(line, realPosition, text);
        this.buffer[row] = newLine;

        const newStringPosition = realPosition + text.length;
        const newColumn = stringToVisualIndex(newLine, newStringPosition, tab_size);

        pivot_shift(newColumn);
    }

    enter(row, column) {
        const tab_size = settings.getParam("tab_size", 4);

        while (this.buffer.length <= row) {
            this.buffer.push("");
        }

        const line = this.buffer[row];

        const pos = visualToStringIndex(line, column, tab_size);

        const left = line.slice(0, pos);
        const right = line.slice(pos);

        this.buffer[row] = left;
        this.buffer.splice(row + 1, 0, right);

        return {
            row: row + 1,
            column: 0
        };
    }

    backspace(row, column) {
        const tab_size = settings.getParam("tab_size", 4);

        if (row < 0 || row >= this.buffer.length) {
            return null;
        }

        const line = this.buffer[row];

        const pos = visualToStringIndex(line, column, tab_size);

        if (pos > 0) {
            const newLine =
                line.slice(0, pos - 1) +
                line.slice(pos);

            this.buffer[row] = newLine;

            return {
                row,
                column: stringToVisualIndex(
                    newLine,
                    pos - 1,
                    tab_size
                )
            };
        }

        if (row === 0) {
            return {
                row: 0,
                column: 0
            };
        }

        const previousLine = this.buffer[row - 1];

        const newColumn = stringToVisualIndex(
            previousLine,
            previousLine.length,
            tab_size
        );

        this.buffer[row - 1] = previousLine + line;
        this.buffer.splice(row, 1);

        return {
            row: row - 1,
            column: newColumn
        };
    }

    update_tokens(editor, lexer, ...rows) {
        for (const row of new Set(rows)) {
            if (row >= 0 && row < this.buffer.length) {
                editor.tokens_rows[row] = lexer.tokenize(
                    this.buffer[row]
                );
            }
        }

        editor.tokens_rows.length = this.buffer.length;
    }
}

function insertAt(str, index, value) {
    return str.slice(0, index) + value + str.slice(index);
}

function visualToStringIndex(str, cursorPos, tabSize = 4) {
    let visualPos = 0;

    for (let i = 0; i < str.length; i++) {
        const charWidth = str[i] === '\t'
            ? tabSize - (visualPos % tabSize)
            : 1;

        if (visualPos + charWidth > cursorPos) {
            return i;
        }

        visualPos += charWidth;

        if (visualPos === cursorPos) {
            return i + 1;
        }
    }

    return str.length;
}

function stringToVisualIndex(str, stringIndex, tabSize = 4) {
    let visualPos = 0;

    for (let i = 0; i < Math.min(stringIndex, str.length); i++) {
        visualPos += str[i] === '\t'
            ? tabSize - (visualPos % tabSize)
            : 1;
    }

    return visualPos;
}
