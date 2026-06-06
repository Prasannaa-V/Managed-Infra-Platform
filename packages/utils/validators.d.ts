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
export declare function validate(data: Record<string, any>, schema: ValidationSchema): void;
//# sourceMappingURL=validators.d.ts.map