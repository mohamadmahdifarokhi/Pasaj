"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DANGEROUS_OPERATORS = void 0;
exports.sanitizeQueryFilter = sanitizeQueryFilter;
exports.mongoSanitizePlugin = mongoSanitizePlugin;
exports.DANGEROUS_OPERATORS = [
    '$where',
    '$expr',
    '$function',
    '$accumulator',
    '$merge',
    '$out',
    '$lookup',
];
function sanitizeQueryFilter(filter) {
    if (!filter || typeof filter !== 'object' || Array.isArray(filter)) {
        return filter;
    }
    const sanitized = {};
    for (const [key, value] of Object.entries(filter)) {
        if (exports.DANGEROUS_OPERATORS.includes(key)) {
            continue;
        }
        if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
            sanitized[key] = sanitizeQueryFilter(value);
        }
        else if (Array.isArray(value)) {
            sanitized[key] = value.map((item) => {
                if (item !== null && typeof item === 'object' && !Array.isArray(item)) {
                    return sanitizeQueryFilter(item);
                }
                return item;
            });
        }
        else {
            sanitized[key] = value;
        }
    }
    return sanitized;
}
function mongoSanitizePlugin(schema) {
    const queryHooks = [
        'find',
        'findOne',
        'findOneAndUpdate',
        'findOneAndDelete',
        'findOneAndReplace',
        'updateOne',
        'updateMany',
        'deleteOne',
        'deleteMany',
        'countDocuments',
        'estimatedDocumentCount',
        'replaceOne',
    ];
    for (const hook of queryHooks) {
        schema.pre(hook, function (next) {
            const filter = this.getFilter?.();
            if (filter && typeof filter === 'object') {
                const sanitized = sanitizeQueryFilter(filter);
                this.setQuery(sanitized);
            }
            next();
        });
    }
}
//# sourceMappingURL=mongo-sanitize.plugin.js.map