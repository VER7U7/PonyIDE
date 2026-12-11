import test from "node:test";
import assert from "node:assert/strict";
import { Input, Buttons } from "./input.mjs";

test("F2 terminal sequences are emitted as a dedicated settings shortcut", () => {
    const input = new Input();
    let received = 0;
    input.input.on("f2", () => {
        received++;
    });

    input.handle(Buffer.from(Buttons.F2));
    input.handle(Buffer.from(Buttons.F2Alternate));

    assert.equal(received, 2);
});
