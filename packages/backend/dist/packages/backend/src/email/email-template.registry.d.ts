import { EmailTemplate } from './email.interfaces';
export interface RenderedTemplate {
    subject: string;
    html: string;
    text: string;
}
export declare function renderTemplate(template: EmailTemplate, data: Record<string, unknown>): RenderedTemplate;
export declare function buildCustomHtmlEmail(content: string, title?: string, branding?: {
    storeName?: string;
    logoHtml?: string;
    primaryColor?: string;
}): string;
export declare function getPersianFontStack(): string;
//# sourceMappingURL=email-template.registry.d.ts.map