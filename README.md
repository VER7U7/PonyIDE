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

---

## Visuals

![Screen1](screens/screen1.png)
![Screen2](screens/screen2.png)
![Screen3](screens/screen3.png)

---

## Roadmap

- [⚠️] Will be added soon

---

### ✍️ Authors

The project was created by four KPI students:

**[VER7U7](https://github.com/VER7U7)**
**[sviatoslavpolis](https://github.com/sviatoslavpolis)**
**[ARTH1BALD](https://github.com/ARTH1BALD)**
**[true_form](https://github.com/)**
