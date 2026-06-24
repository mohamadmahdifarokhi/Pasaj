import { PipeTransform, ArgumentMetadata } from '@nestjs/common';
export declare class SanitizationPipe implements PipeTransform {
    transform(value: unknown, _metadata: ArgumentMetadata): unknown;
    private sanitizeValue;
}
//# sourceMappingURL=sanitization.pipe.d.ts.map