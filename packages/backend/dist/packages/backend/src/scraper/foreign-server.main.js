"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const core_1 = require("@nestjs/core");
const common_1 = require("@nestjs/common");
const foreign_server_module_1 = require("./foreign-server.module");
async function bootstrap() {
    const logger = new common_1.Logger('ForeignServer');
    const app = await core_1.NestFactory.create(foreign_server_module_1.ForeignServerModule, {
        logger: ['error', 'warn', 'log', 'debug'],
    });
    app.enableCors({
        origin: process.env.IRAN_SERVER_URL || 'http://localhost:3001',
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
        allowedHeaders: ['Content-Type', 'X-Internal-API-Key', 'X-Server-Role'],
        credentials: true,
    });
    const port = process.env.FOREIGN_SERVER_PORT || 3002;
    await app.listen(port);
    logger.log(`🚀 Foreign scraper server running on port ${port}`);
    logger.log(`📍 Server region: ${process.env.SERVER_REGION || 'eu'}`);
    logger.log(`🔗 Iran server: ${process.env.IRAN_SERVER_URL || 'not configured'}`);
    logger.log(`☁️  Bunny.net zone: ${process.env.BUNNYNET_STORAGE_ZONE || 'not configured'}`);
}
bootstrap();
//# sourceMappingURL=foreign-server.main.js.map