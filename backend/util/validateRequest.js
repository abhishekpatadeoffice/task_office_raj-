const validate = (schema, payload) => schema.validate(payload || {}, {
    abortEarly: false,
    convert: true
});

const hasValues = (payload) => payload && Object.keys(payload).length > 0;

const assignRequestSource = (req, source, value) => {
    if (source === "query") {
        for (const key of Object.keys(req.query || {})) {
            delete req.query[key];
        }

        Object.assign(req.query, value);
        return;
    }

    req[source] = value;
};

const applyMergedValue = (req, value) => {
    for (const [key, item] of Object.entries(value)) {
        if (Object.prototype.hasOwnProperty.call(req.params || {}, key)) {
            req.params[key] = item;
        } else if (Object.prototype.hasOwnProperty.call(req.query || {}, key)) {
            req.query[key] = item;
        } else {
            req.body ||= {};
            req.body[key] = item;
        }
    }
};

export const validateRequest = (schema, source = "auto") => {
    return (req, res, next) => {
        if (source !== "auto") {
            const { error, value } = validate(schema, req[source]);

            if (error) {
                const errors = error.details.map((err) => err.message);
                return res.status(400).json({ status: false, message: "Validation failed", errors });
            }

            assignRequestSource(req, source, value);
            return next();
        }

        const sources = ["body", "params", "query"];
        const sourceOrder = [
            ...sources.filter((currentSource) => hasValues(req[currentSource])),
            ...sources.filter((currentSource) => !hasValues(req[currentSource]))
        ];
        const failures = [];

        for (const currentSource of sourceOrder) {
            const { error, value } = validate(schema, req[currentSource]);
            if (!error) {
                assignRequestSource(req, currentSource, value);
                return next();
            }

            failures.push({
                source: currentSource,
                hasValues: hasValues(req[currentSource]),
                errors: error.details.map((err) => err.message)
            });
        }

        const merged = { ...(req.params || {}), ...(req.query || {}), ...(req.body || {}) };
        const { error, value } = validate(schema, merged);
        if (!error) {
            applyMergedValue(req, value);
            return next();
        }

        const preferredFailure = failures.find((item) => item.hasValues) || failures[0];
        return res.status(400).json({
            status: false,
            message: "Validation failed",
            source: preferredFailure.source,
            errors: preferredFailure.errors
        });
    };
};
