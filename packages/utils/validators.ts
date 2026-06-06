import { ValidationError } from './errors';

export interface ValidationSchema {
  [key: string]: {
    required?: boolean;
    type?: 'string' | 'number' | 'boolean' | 'array' | 'object';
    pattern?: RegExp;
    minLength?: number;
    maxLength?: number;
    min?: number;
    max?: number;
    enum?: any[];
    custom?: (value: any) => boolean | string;
  };
}

export function validate(data: Record<string, any>, schema: ValidationSchema): void {
  const errors: Record<string, string> = {};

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
    throw new ValidationError('Validation failed', errors);
  }
}
