import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import fs from 'node:fs';

const extensionTypes = {
    js: "javascript",
    mjs: "javascript",
    cjs: "javascript",
    jsx: "javascript",
    py: "python",
    c: "c",
    h: "c",
    cc: "cpp",
    cpp: "cpp",
    cxx: "cpp",
    hh: "cpp",
    hpp: "cpp",
    hxx: "cpp",
    java: "java",
    cs: "csharp",
    json: "json",
    txt: "text",
    html: "html",
    css: "css"
};

export class FileManager {
    currentPath = "";

    constructor() {
        this.buffer = "";
        this.currentPath = null;
    }

    async open(filePath) {
        if (typeof filePath !== "string" || filePath.length === 0) {
            throw new TypeError("Вкажіть шлях до файлу");
        }

        const resolvedPath = path.resolve(filePath);
        this.buffer = await readFile(resolvedPath, "utf8");
        this.currentPath = resolvedPath;
    }

    parse() {
        if (!this.currentPath) {
            throw new Error("Спочатку відкрийте файл методом open()");
        }

        return this.buffer.split(/\r?\n/);
    }

    get_ext(filePath = this.currentPath) {
        if (!filePath) {
            throw new Error("Шлях до файлу не задано");
        }

        const extension = path.extname(filePath).slice(1).toLowerCase();
        return {
            extension,
            type: extensionTypes[extension] ?? "unknown"
        };
    }

    exists(filePath) {
        return fs.existsSync(filePath);
    }

    async save(lines, filePath = this.currentPath) {
        if (!filePath) {
            throw new Error("Шлях для збереження не задано");
        }
        if (!Array.isArray(lines) || !lines.every((line) => typeof line === "string")) {
            throw new TypeError("Для збереження очікується масив рядків");
        }

        const resolvedPath = path.resolve(filePath);
        const content = lines.join("\n");
        await writeFile(resolvedPath, content, "utf8");
        this.currentPath = resolvedPath;
        this.buffer = content;
    }
}
