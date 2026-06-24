"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const tslib_1 = require("tslib");
const core_1 = require("@nestjs/core");
const common_1 = require("@nestjs/common");
const cookie_parser_1 = tslib_1.__importDefault(require("cookie-parser"));
const app_module_1 = require("./app.module");
const sanitization_pipe_1 = require("./utils/sanitization.pipe");
async function bootstrap() {
    const app = await core_1.NestFactory.create(app_module_1.AppModule);
    app.use((0, cookie_parser_1.default)());
    app.enableCors({
        origin: process.env.FRONTEND_URL || 'http://localhost:3000',
        credentials: true,
    });
    app.useGlobalPipes(new sanitization_pipe_1.SanitizationPipe());
    app.useGlobalPipes(new common_1.ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
    }));
    app.setGlobalPrefix('api');
    const expressStatic = require('express').static;
    const fs = require('fs');
    const uploadDir = process.env.UPLOAD_DIR || '/app/uploads';
    if (!fs.existsSync(uploadDir))
        fs.mkdirSync(uploadDir, { recursive: true });
    app.use('/api/uploads', expressStatic(uploadDir, { maxAge: '7d', immutable: true }));
    const port = process.env.PORT || 4000;
    await app.listen(port);
    console.log(`🚀 Backend server running on http://localhost:${port}`);
}
void bootstrap();
//# sourceMappingURL=main.js.map