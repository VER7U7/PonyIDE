import test from "node:test";
import assert from "node:assert/strict";
import { Lexer } from "./lexer.mjs";
import { FileManager } from "./file_manager.mjs";
import { BaseLanguageTheme } from "./theme.mjs";

function colorRgb(sequence) {
    const match = sequence.match(/\x1b\[(?:38|48);2;(\d+);(\d+);(\d+)m/);
    assert.ok(match, `Expected an RGB ANSI color sequence, got ${sequence}`);
    return match.slice(1).map(Number);
}

function luminance([red, green, blue]) {
    const linearize = (value) => {
        const channel = value / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * linearize(red) + 0.7152 * linearize(green) + 0.0722 * linearize(blue);
}

test("tokenize recognizes keywords in every supported language", () => {
    const examples = [
        ["python", "def add(value: int):", "def", "keyword"],
        ["javascript", "const answer = 42;", "const", "keyword"],
        ["c", "int main(void) { return 0; }", "return", "keyword"],
        ["cpp", "class Widget {};", "class", "keyword"],
        ["java", "public class App {}", "public", "keyword"],
        ["csharp", "public class App {}", "public", "keyword"],
    ];

    for (const [language, source, value, type] of examples) {
        const lexer = new Lexer(language, BaseLanguageTheme);
        const tokens = lexer.tokenize(source);
        assert.ok(tokens.some((token) => token.value === value && token.type === type), language);
        assert.equal(tokens.map((token) => token.value).join(""), source, language);
    }
});

test("tokenize distinguishes decorators, keywords, and built-ins", () => {
    const pythonLexer = new Lexer("python", BaseLanguageTheme);
    const pythonTokens = [
        ...pythonLexer.tokenize("@dataclass"),
        ...pythonLexer.tokenize("class Person:"),
        ...pythonLexer.tokenize("def greet(self):"),
        ...pythonLexer.tokenize("    print('hello')"),
    ];

    assert.ok(pythonTokens.some((token) => token.type === "decorator" && token.value === "@dataclass"));
    assert.ok(pythonTokens.some((token) => token.type === "identifier" && token.value === "Person"));
    assert.ok(pythonTokens.some((token) => token.type === "identifier" && token.value === "greet"));
    assert.ok(pythonTokens.some((token) => token.type === "builtin" && token.value === "print"));

    const javascriptLexer = new Lexer("javascript", BaseLanguageTheme);
    const javascriptTokens = javascriptLexer.tokenize("function greet() { console.log('hello'); }");
    assert.ok(javascriptTokens.some((token) => token.type === "identifier" && token.value === "greet"));
    assert.ok(javascriptTokens.some((token) => token.type === "builtin" && token.value === "console"));
    assert.ok(javascriptTokens.some((token) => token.type === "identifier" && token.value === "log"));
});

test("theme foreground colors have readable contrast against the background", () => {
    for (const [type, style] of Object.entries(BaseLanguageTheme)) {
        const foreground = luminance(colorRgb(style.color));
        const background = luminance(colorRgb(style.bg));
        const contrast = (Math.max(foreground, background) + 0.05)
            / (Math.min(foreground, background) + 0.05);
        assert.ok(contrast >= 4.5, `${type} contrast is ${contrast.toFixed(2)}:1`);
    }
});

test("file extensions select the matching lexer language", () => {
    const fileManager = new FileManager();
    const extensions = [
        ["py", "python"],
        ["js", "javascript"],
        ["c", "c"],
        ["cpp", "cpp"],
        ["java", "java"],
        ["cs", "csharp"],
    ];

    for (const [extension, language] of extensions) {
        assert.equal(fileManager.get_ext(`source.${extension}`).type, language);
    }
    assert.equal(fileManager.get_ext("query.sql").type, "unknown");
});

test("tokenize preserves whitespace and classifies literals, operators, and comments", () => {
    const lexer = new Lexer("javascript", BaseLanguageTheme);
    const source = "\tconst answer = 42; // result";
    const tokens = lexer.tokenize(source);

    assert.equal(tokens.map((token) => token.value).join(""), source);
    assert.ok(tokens.some((token) => token.type === "tab"));
    assert.ok(tokens.some((token) => token.type === "integer" && token.value === "42"));
    assert.ok(tokens.some((token) => token.type === "set" && token.value === "="));
    assert.ok(tokens.some((token) => token.type === "comment" && token.value === "// result"));
});

test("multiline comments and Python triple-quoted strings continue across lines", () => {
    const cLexer = new Lexer("cpp", BaseLanguageTheme);
    assert.equal(cLexer.tokenize("/* first").at(-1).type, "comment");
    const commentEnd = cLexer.tokenize("second */ int value;");
    assert.ok(commentEnd.some((token) => token.type === "comment" && token.value === "second */"));
    assert.ok(commentEnd.some((token) => token.type === "type" && token.value === "int"));

    const pythonLexer = new Lexer("python", BaseLanguageTheme);
    assert.equal(pythonLexer.tokenize('"""first').at(-1).type, "string");
    const stringEnd = pythonLexer.tokenize('second""" + value');
    assert.ok(stringEnd.some((token) => token.type === "string" && token.value === 'second"""'));
    assert.ok(stringEnd.some((token) => token.type === "identifier" && token.value === "value"));
});

test("load_language resets multiline state and rejects unsupported languages", () => {
    const lexer = new Lexer("javascript", BaseLanguageTheme);
    lexer.tokenize("/* open");
    lexer.load_language("python");

    assert.ok(lexer.tokenize("value").some((token) => token.type === "identifier"));
    assert.throws(() => lexer.load_language("ruby"), RangeError);
    assert.throws(() => lexer.load_language("sql"), RangeError);
});
