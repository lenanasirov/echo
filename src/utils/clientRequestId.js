/**
 * A random ID that lets the server recognize a repeated save of the same
 * form. It is not the memory ID: the server assigns that.
 */
export function createClientRequestId(cryptoImpl = globalThis.crypto) {
    if (typeof cryptoImpl?.randomUUID === "function") {
        return cryptoImpl.randomUUID();
    }

    // randomUUID needs a secure context; getRandomValues does not.
    const bytes = cryptoImpl.getRandomValues(new Uint8Array(16));

    return Array.from(
        bytes,
        (byte) => byte.toString(16).padStart(2, "0")
    ).join("");
}
