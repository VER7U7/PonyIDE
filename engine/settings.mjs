

let parsed_settings = {}

export function getParam(name, def = "") {
    if (typeof name !== "string") {
        throw new TypeError("Name of parameter must be string type.");
    }

    const value = parsed_settings[name];

    if (value === undefined || value === null)
        return def;

    return value;
}

export function setParam(name, value) {
    if (typeof name !== "string") {
        throw new TypeError("Name of parameter must be string type.");
    }

    parsed_settings[name] = value;
}

export function saveSettings(path) {
    //will be added
}
