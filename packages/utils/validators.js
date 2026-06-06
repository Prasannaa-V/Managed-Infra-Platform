"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validate = validate;
const errors_1 = require("./errors");
function validate(data, schema) {
    const errors = {};
    for (const [field, rules] of Object.entries(schema)) {
        const value = data[field];
        if (rules.required && (value === undefined || value === null || value === '')) {
            errors[field] = `${field} is required`;
            continue;
        }
        if (value === undefined || value === null) {
            continue;
        }
        if (rules.type && typeof value !== rules.type) {
            errors[field] = `${field} must be a ${rules.type}`;
            continue;
        }
        if (rules.pattern && !rules.pattern.test(value)) {
            errors[field] = `${field} format is invalid`;
            continue;
        }
        if (rules.minLength && value.length < rules.minLength) {
            errors[field] = `${field} must be at least ${rules.minLength} characters`;
            continue;
        }
        if (rules.maxLength && value.length > rules.maxLength) {
            errors[field] = `${field} must be at most ${rules.maxLength} characters`;
            continue;
        }
        if (rules.min && value < rules.min) {
            errors[field] = `${field} must be at least ${rules.min}`;
            continue;
        }
        if (rules.max && value > rules.max) {
            errors[field] = `${field} must be at most ${rules.max}`;
            continue;
        }
        if (rules.enum && !rules.enum.includes(value)) {
            errors[field] = `${field} must be one of: ${rules.enum.join(', ')}`;
            continue;
        }
        if (rules.custom) {
            const result = rules.custom(value);
            if (result !== true) {
                errors[field] = typeof result === 'string' ? result : `${field} is invalid`;
            }
        }
    }
    if (Object.keys(errors).length > 0) {
        throw new errors_1.ValidationError('Validation failed', errors);
    }
}
