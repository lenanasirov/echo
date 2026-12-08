export function errorHandler(err, req, res, next) {
    console.error(err);

    void next;

    res.status(err.status || 500).json({
        success: false,
        message: err.message || "Internal server error",
        // Only app errors (those that set a status) carry a code meant
        // for clients. Database codes such as ER_DUP_ENTRY stay private.
        ...(err.status && typeof err.code === "string"
            ? { code: err.code }
            : {})
    });
}