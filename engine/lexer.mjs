import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { languages: languageDefinitions, aliases: languageAliases } = require("../languages.json");

const identifierStart = /[\p{L}_$]/u;
const identifierPart = /[\p{L}\p{N}_$]/u;
const numberPattern = /^(?:0[xX][\da-fA-F](?:_?[\da-fA-F])*|0[bB][01](?:_?[01])*|0[oO][0-7](?:_?[0-7])*|\d(?:_?\d)*(?:\.(?:\d(?:_?\d)*)?)?(?:[eE][+-]?\d(?:_?\d)*)?)/;
const operators = [
    ">>>=", "===", "!==", "**=", "&&=", "||=", "??=", ">>>", "<<=", ">>=",
    "...", "=>", "==", "!=", "<=", ">=", "&&", "||", "++", "--", "+=", "-=",
    "*=", "/=", "%=", "**", "<<", ">>", "??", "?.", "::", "->", "&=", "|=",
    "^=", "=", "+", "-", "*", "/", "%", "<", ">", "!", "~", "&", "|",
    "^", "?",
];

function wordSet(value) {
    return new Set((value ?? "").split(/\s+/).filter(Boolean));
}

function isEscaped(source, index) {
    let slashCount = 0;
    for (let cursor = index - 1; cursor >= 0 && source[cursor] === "\\"; cursor--) {
        slashCount++;
    }
    return slashCount % 2 === 1;
}

function findStringEnd(source, start, delimiter, verbatim = false) {
    for (let cursor = start; cursor <= source.length - delimiter.length;) {
        if (source.startsWith(delimiter, cursor)) {
            if (verbatim && delimiter === '"' && source[cursor + 1] === '"') {
                cursor += 2;
                continue;
            }
            if (!verbatim && isEscaped(source, cursor)) {
                cursor += delimiter.length;
                continue;
            }
            return cursor + delimiter.length;
        }
        cursor++;
    }
    return -1;
}

function getStringStart(source, index, prefixes, quotes) {
    for (const prefix of prefixes) {
        const quoteIndex = index + prefix.length;
        if (source.startsWith(prefix, index) && ['"', "'"].includes(source[quoteIndex])) {
            return {
                quoteIndex,
                quote: source[quoteIndex],
                verbatim: prefix.includes("@"),
            };
        }
    }

    if (quotes.includes(source[index])) {
        return { quoteIndex: index, quote: source[index], verbatim: false };
    }
    return null;
}

export class Lexer {
    constructor(language = "text", theme = {}) {
        this.language = "text";
        this.definition = languageDefinitions.text;
        this.theme = {};
        this.blockCommentEnd = null;
        this.multilineString = null;
        this.load_language(language);
        this.load_theme(theme);
    }

    load_language(language) {
        if (typeof language !== "string" || language.trim() === "") {
            throw new TypeError("Language must be a non-empty string");
        }

        const name = language.trim().toLowerCase();
        const normalized = languageAliases[name] ?? name;
        const definition = languageDefinitions[normalized];
        if (!definition) {
            throw new RangeError(`Unsupported language: ${language}`);
        }

        this.language = normalized;
        this.definition = {
            keywords: wordSet(definition.keywords),
            types: wordSet(definition.types),
            constants: wordSet(definition.constants),
            builtins: wordSet(definition.builtins),
            lineComments: definition.lineComments ?? [],
            blockComments: definition.blockComments ?? [],
            stringQuotes: definition.stringQuotes ?? ['"', "'"],
            stringPrefixes: definition.stringPrefixes ?? [],
            tripleQuotedStrings: definition.tripleQuotedStrings ?? false,
            multilineStringQuotes: definition.multilineStringQuotes ?? [],
            decoratorPrefix: definition.decoratorPrefix ?? null,
            escapedIdentifierPrefix: definition.escapedIdentifierPrefix ?? null,
            supportsPreprocessor: definition.supportsPreprocessor ?? false,
        };
        this.blockCommentEnd = null;
        this.multilineString = null;
        return this;
    }

    load_theme(theme) {
        if (!theme || typeof theme !== "object" || Array.isArray(theme)) {
            throw new TypeError("Theme must be an object keyed by token type");
        }
        for (const [type, style] of Object.entries(theme)) {
            if (!style || typeof style.color !== "string" || typeof style.bg !== "string") {
                throw new TypeError(`Theme entry "${type}" must contain string color and bg values`);
            }
        }
        this.theme = { ...theme };
        return this;
    }

    tokenize(source) {
        if (typeof source !== "string") {
            throw new TypeError("Source must be a string");
        }

        const tokens = [];
        let index = 0;

        while (index < source.length) {
            const token = this.#scanContinuation(source, index)
                ?? this.#scanWhitespace(source, index)
                ?? this.#scanComment(source, index)
                ?? this.#scanString(source, index)
                ?? this.#scanDecorator(source, index)
                ?? this.#scanEscapedIdentifier(source, index)
                ?? this.#scanIdentifier(source, index)
                ?? this.#scanNumber(source, index)
                ?? this.#scanPreprocessor(source, index)
                ?? this.#scanOperatorOrPunctuation(source, index);

            this.#pushToken(tokens, token);
            index = token.end;
        }

        return tokens;
    }

    #pushToken(tokens, token) {
        const previous = tokens[tokens.length - 1];
        if (previous?.type === token.type) {
            previous.value += token.value;
            return;
        }
        tokens.push({ type: token.type, value: token.value });
    }

    #scanContinuation(source, index) {
        if (this.blockCommentEnd) {
            const end = source.indexOf(this.blockCommentEnd, index);
            if (end === -1) {
                return { type: "comment", value: source.slice(index), end: source.length };
            }
            const afterEnd = end + this.blockCommentEnd.length;
            const token = { type: "comment", value: source.slice(index, afterEnd), end: afterEnd };
            this.blockCommentEnd = null;
            return token;
        }

        if (this.multilineString) {
            const { delimiter, verbatim } = this.multilineString;
            const end = findStringEnd(source, index, delimiter, verbatim);
            if (end === -1) {
                return { type: "string", value: source.slice(index), end: source.length };
            }
            const token = { type: "string", value: source.slice(index, end), end };
            this.multilineString = null;
            return token;
        }
        return null;
    }

    #scanWhitespace(source, index) {
        const character = source[index];
        if (character === "\t") {
            return { type: "tab", value: character, end: index + 1 };
        }
        if (!/\s/u.test(character)) return null;

        let end = index + 1;
        while (end < source.length && source[end] !== "\t" && /\s/u.test(source[end])) end++;
        return { type: "whitespace", value: source.slice(index, end), end };
    }

    #scanComment(source, index) {
        const lineComment = this.definition.lineComments.find((marker) => source.startsWith(marker, index));
        if (lineComment) {
            return { type: "comment", value: source.slice(index), end: source.length };
        }

        const blockComment = this.definition.blockComments.find(([start]) => source.startsWith(start, index));
        if (!blockComment) return null;

        const [startMarker, endMarker] = blockComment;
        const end = source.indexOf(endMarker, index + startMarker.length);
        if (end === -1) {
            this.blockCommentEnd = endMarker;
            return { type: "comment", value: source.slice(index), end: source.length };
        }
        const afterEnd = end + endMarker.length;
        return { type: "comment", value: source.slice(index, afterEnd), end: afterEnd };
    }

    #scanString(source, index) {
        const start = getStringStart(
            source,
            index,
            this.definition.stringPrefixes,
            this.definition.stringQuotes
        );
        if (!start) return null;

        const { quoteIndex, quote, verbatim } = start;
        const triple = this.definition.tripleQuotedStrings
            && source.startsWith(quote.repeat(3), quoteIndex);
        const delimiter = triple ? quote.repeat(3) : quote;
        const contentStart = quoteIndex + delimiter.length;
        const end = findStringEnd(source, contentStart, delimiter, verbatim);
        if (end === -1) {
            if (triple || this.definition.multilineStringQuotes.includes(quote) || verbatim) {
                this.multilineString = { delimiter, verbatim };
            }
            return { type: "string", value: source.slice(index), end: source.length };
        }
        return { type: "string", value: source.slice(index, end), end };
    }

    #scanDecorator(source, index) {
        const prefix = this.definition.decoratorPrefix;
        if (!prefix || source[index] !== prefix || source.slice(0, index).trim() !== "") {
            return null;
        }

        let end = index + prefix.length;
        if (identifierStart.test(source[end] ?? "")) {
            end++;
            while (end < source.length && identifierPart.test(source[end])) end++;
            while (
                source[end] === "."
                && identifierStart.test(source[end + 1] ?? "")
            ) {
                end += 2;
                while (end < source.length && identifierPart.test(source[end])) end++;
            }
        }
        return { type: "decorator", value: source.slice(index, end), end };
    }

    #scanEscapedIdentifier(source, index) {
        const prefix = this.definition.escapedIdentifierPrefix;
        if (
            !prefix
            || source[index] !== prefix
            || !identifierStart.test(source[index + prefix.length] ?? "")
        ) {
            return null;
        }

        let end = index + prefix.length + 1;
        while (end < source.length && identifierPart.test(source[end])) end++;
        return { type: "identifier", value: source.slice(index, end), end };
    }

    #scanIdentifier(source, index) {
        if (!identifierStart.test(source[index])) return null;

        let end = index + 1;
        while (end < source.length && identifierPart.test(source[end])) end++;
        const value = source.slice(index, end);
        const type = this.definition.keywords.has(value)
            ? "keyword"
            : this.definition.types.has(value)
                ? "type"
                : this.definition.constants.has(value)
                    ? "constant"
                    : this.definition.builtins.has(value)
                        ? "builtin"
                        : "identifier";
        return { type, value, end };
    }

    #scanNumber(source, index) {
        if (!/\d/u.test(source[index])) return null;

        const match = source.slice(index).match(numberPattern);
        if (!match) return null;
        const value = match[0];
        return {
            type: /[.eE]/.test(value) ? "float" : "integer",
            value,
            end: index + value.length,
        };
    }

    #scanPreprocessor(source, index) {
        if (
            !this.definition.supportsPreprocessor
            || source[index] !== "#"
            || source.slice(0, index).trim() !== ""
        ) {
            return null;
        }

        const match = source.slice(index).match(/^#[\p{L}_][\p{L}\p{N}_]*/u);
        if (!match) return null;
        return { type: "preprocessor", value: match[0], end: index + match[0].length };
    }

    #scanOperatorOrPunctuation(source, index) {
        const operator = operators.find((candidate) => source.startsWith(candidate, index));
        if (operator) {
            return { type: "set", value: operator, end: index + operator.length };
        }

        const character = source[index];
        return {
            type: character === ";" ? "endliner" : "punctuation",
            value: character,
            end: index + 1,
        };
    }
}
