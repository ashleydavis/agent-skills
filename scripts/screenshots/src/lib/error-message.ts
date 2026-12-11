//
// Turns anything a third-party library throws into a message that can be shown to a person.
//

import { strict as assert } from "node:assert";

//
// Returns the message of something a third-party library threw, ending in one full stop, so it
// can be reported as a sentence.
//
export function errorMessage(error: unknown): string {
    let message = String(error);
    if (error instanceof Error) {
        message = error.message;
    }
    const sentence = `${message.trim().replace(/\.+$/, "")}.`;
    assert(sentence.endsWith("."));
    return sentence;
}
