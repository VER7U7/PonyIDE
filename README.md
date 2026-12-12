# Pony IDE
![JavaScript](https://img.shields.io/badge/JavaScript-yellow)
![Node.js](https://img.shields.io/badge/NodeJS-green)

---

## Highlights

It's terminal code editor was writen on javascript with using NodeJS standard library. 
Also the ide provide different styling UI which can be customized from the json settings file.

---

## Usage

Open a file in the editor by passing its path after `npm start`:

```powershell
npm start -- .\path\to\file.js
```

or 

```powershell
node main.js .\path\to\file.c
```

or also

```powershell
node main.js
```

(In this case, the terminal will ask you to enter the path to the file that needs to be edited.)
Press **F2** on that screen to open settings. Use **Up/Down** to select an option,
**Left/Right** or **Enter** to change it, and **Esc** to return. Tab size and
border color are saved to `settings.json` in the project folder.

The file manager reads the file into a buffer, splits it into lines, detects its
extension and type, and can save an array of lines back to the opened file.
Syntax highlighting is available for Python, JavaScript, C, C++, Java, and C# files.
Language-specific lexer rules are stored in `languages.json` at the project root.

(In this case, the terminal will ask you to enter the path to the file that needs to be edited.)
Press **F2** on that screen to open settings. Use **Up/Down** to select an option,
**Left/Right** or Enter to change it, and **Esc** to return. Tab size and
border color are saved to `settings.json` in the project folder. In the main menu,
enter the path and press **Enter** to open the file (if the file does not exist,
an error message is shown); the menu also updates an animation every 200 ms.

The file manager reads the file into a buffer, splits it into lines, detects its
extension and type, and can save an array of lines back to the opened file.
Syntax highlighting is available for `Python`, `JavaScript`, `C`, `C++`, `Java`, and `C#` files
(other extensions fall back to plain text).

In the editor view, you can navigate with arrow keys, select line ranges with
**Shift + Arrow** or mouse drag, select all lines with **Ctrl + A**, copy with
**Ctrl + C** or **F6**, paste with **Ctrl + V** or **F7**, clear selection with
**Esc**, undo edits with **Ctrl + Z** (up to 100 steps), save with **Ctrl + S**,
and run the current file with **F5** (which saves the file first).

During program execution in the output view, typed characters and Backspace
edit the input line, Enter sends it to stdin, **Ctrl + C** stops a running
process, and Esc returns to the editor after execution finishes. **Ctrl + Q**
quits the application from any state, stopping any running process and restoring
the terminal.

---

## Visuals

![Screen7](screens/screen7.png)
![Screen1](screens/screen1.png)
![Screen2](screens/screen2.png)
![Screen3](screens/screen3.png)
![Screen4](screens/screen4.png)
![Screen5](screens/screen5.png)
![Screen6](screens/screen6.png)

---

## Arch

![Screen8](screens/screen8.png)

---

## Roadmap

- [⚠️] Will be added soon

---

### ✍️ Authors

The project was created by four KPI students:

**[VER7U7](https://github.com/VER7U7)**
**[sviatoslavpolis](https://github.com/sviatoslavpolis)**
**[ARTH1BALD](https://github.com/ARTH1BALD)**
**[true_form](https://github.com/desolateseizures)**
