export function contract(fn, ...types) {
    if (typeof fn !== "function") {
        throw new Error("First argument must be a function.");
    }

    return (...args) => {
        if (args.length < types.length) {
            throw new TypeError("Too few arguments provided.");
        }
        if (args.length > types.length) {
            throw new TypeError("Too many arguments provided.");
        }

        for (let i = 0; i < args.length; i++) {
            if (args[i] === undefined || args[i] === null || args[i].constructor !== types[i]) {
                throw new TypeError(`Argument at index ${i+1} does not match expected type ${types[i].name}.`);
            }
        }

        return fn(...args);
    };
}

export function validateArgument(arg, type) {
    if (arg === undefined || arg === null || arg.constructor !== type) {
        throw new TypeError(`Expected ${type.name} but received ${arg}.`);
    }
    return arg;
}

export const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
