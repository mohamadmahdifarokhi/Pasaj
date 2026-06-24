"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const tslib_1 = require("tslib");
const testing_1 = require("@nestjs/testing");
const supertest_1 = tslib_1.__importDefault(require("supertest"));
const mongoose_1 = require("@nestjs/mongoose");
const config_1 = require("@nestjs/config");
const upload_module_1 = require("./upload.module");
const auth_module_1 = require("../auth/auth.module");
const redis_module_1 = require("../redis/redis.module");
describe('Upload Integration Test (Example)', () => {
    let app;
    let authToken;
    let userId;
    beforeAll(async () => {
        const moduleFixture = await testing_1.Test.createTestingModule({
            imports: [
                config_1.ConfigModule.forRoot({
                    isGlobal: true,
                    envFilePath: '.env.test',
                }),
                mongoose_1.MongooseModule.forRoot(process.env.MONGODB_URI || 'mongodb://localhost:27017/pasaj-test'),
                redis_module_1.RedisModule,
                auth_module_1.AuthModule,
                upload_module_1.UploadModule,
            ],
        }).compile();
        app = moduleFixture.createNestApplication();
        await app.init();
        const registerResponse = await (0, supertest_1.default)(app.getHttpServer())
            .post('/auth/register')
            .send({
            email: 'test@example.com',
            password: 'Test123!@#',
            phone: '+989123456789',
            instagramHandle: 'testuser',
        });
        const loginResponse = await (0, supertest_1.default)(app.getHttpServer())
            .post('/auth/login')
            .send({
            email: 'test@example.com',
            password: 'Test123!@#',
        });
        authToken = loginResponse.body.accessToken;
        userId = loginResponse.body.user.id;
    });
    afterAll(async () => {
        await app.close();
    });
    describe('Complete Upload Flow', () => {
        it('should successfully upload a file in chunks', async () => {
            const fileSize = 10485760;
            const chunkSize = 5242880;
            const totalChunks = Math.ceil(fileSize / chunkSize);
            const initiateResponse = await (0, supertest_1.default)(app.getHttpServer())
                .post('/upload/initiate')
                .set('Authorization', `Bearer ${authToken}`)
                .send({
                fileName: 'test-video.mp4',
                fileSize,
                mimeType: 'video/mp4',
                contentType: 'video',
                chunkSize,
                title: 'Test Video',
                description: 'Integration test video',
                tags: ['test', 'integration'],
            })
                .expect(201);
            const { sessionId, uploadUrls } = initiateResponse.body;
            expect(sessionId).toBeDefined();
            expect(uploadUrls).toHaveLength(totalChunks);
            const chunk1 = Buffer.alloc(chunkSize, 'a');
            const chunk1Response = await (0, supertest_1.default)(app.getHttpServer())
                .post(`/upload/chunk/${sessionId}/0`)
                .set('Authorization', `Bearer ${authToken}`)
                .attach('chunk', chunk1, 'chunk-0')
                .expect(200);
            expect(chunk1Response.body).toMatchObject({
                sessionId,
                chunkIndex: 0,
                status: 'stored',
                progress: 50,
                uploadedChunks: 1,
                totalChunks: 2,
            });
            const statusResponse = await (0, supertest_1.default)(app.getHttpServer())
                .get(`/upload/session/${sessionId}`)
                .set('Authorization', `Bearer ${authToken}`)
                .expect(200);
            expect(statusResponse.body).toMatchObject({
                sessionId,
                status: 'uploading',
                progress: 50,
                uploadedChunks: [0],
                totalChunks: 2,
            });
            const chunk2Size = fileSize - chunkSize;
            const chunk2 = Buffer.alloc(chunk2Size, 'b');
            const chunk2Response = await (0, supertest_1.default)(app.getHttpServer())
                .post(`/upload/chunk/${sessionId}/1`)
                .set('Authorization', `Bearer ${authToken}`)
                .attach('chunk', chunk2, 'chunk-1')
                .expect(200);
            expect(chunk2Response.body).toMatchObject({
                sessionId,
                chunkIndex: 1,
                status: 'stored',
                progress: 100,
                uploadedChunks: 2,
                totalChunks: 2,
            });
            const finalStatusResponse = await (0, supertest_1.default)(app.getHttpServer())
                .get(`/upload/session/${sessionId}`)
                .set('Authorization', `Bearer ${authToken}`)
                .expect(200);
            expect(finalStatusResponse.body).toMatchObject({
                sessionId,
                status: 'uploading',
                progress: 100,
                uploadedChunks: [0, 1],
                totalChunks: 2,
            });
        });
        it('should reject chunk upload for wrong user', async () => {
            await (0, supertest_1.default)(app.getHttpServer())
                .post('/auth/register')
                .send({
                email: 'other@example.com',
                password: 'Test123!@#',
                phone: '+989123456788',
                instagramHandle: 'otheruser',
            });
            const otherLoginResponse = await (0, supertest_1.default)(app.getHttpServer())
                .post('/auth/login')
                .send({
                email: 'other@example.com',
                password: 'Test123!@#',
            });
            const otherToken = otherLoginResponse.body.accessToken;
            const initiateResponse = await (0, supertest_1.default)(app.getHttpServer())
                .post('/upload/initiate')
                .set('Authorization', `Bearer ${authToken}`)
                .send({
                fileName: 'test.mp4',
                fileSize: 5242880,
                mimeType: 'video/mp4',
                contentType: 'video',
            })
                .expect(201);
            const { sessionId } = initiateResponse.body;
            const chunk = Buffer.alloc(1024, 'x');
            await (0, supertest_1.default)(app.getHttpServer())
                .post(`/upload/chunk/${sessionId}/0`)
                .set('Authorization', `Bearer ${otherToken}`)
                .attach('chunk', chunk, 'chunk-0')
                .expect(403);
        });
        it('should reject invalid chunk index', async () => {
            const initiateResponse = await (0, supertest_1.default)(app.getHttpServer())
                .post('/upload/initiate')
                .set('Authorization', `Bearer ${authToken}`)
                .send({
                fileName: 'test.mp4',
                fileSize: 10485760,
                mimeType: 'video/mp4',
                contentType: 'video',
                chunkSize: 5242880,
            })
                .expect(201);
            const { sessionId } = initiateResponse.body;
            const chunk = Buffer.alloc(1024, 'x');
            await (0, supertest_1.default)(app.getHttpServer())
                .post(`/upload/chunk/${sessionId}/10`)
                .set('Authorization', `Bearer ${authToken}`)
                .attach('chunk', chunk, 'chunk-10')
                .expect(400);
        });
        it('should handle duplicate chunk uploads', async () => {
            const initiateResponse = await (0, supertest_1.default)(app.getHttpServer())
                .post('/upload/initiate')
                .set('Authorization', `Bearer ${authToken}`)
                .send({
                fileName: 'test.mp4',
                fileSize: 10485760,
                mimeType: 'video/mp4',
                contentType: 'video',
                chunkSize: 5242880,
            })
                .expect(201);
            const { sessionId } = initiateResponse.body;
            const chunk = Buffer.alloc(5242880, 'x');
            await (0, supertest_1.default)(app.getHttpServer())
                .post(`/upload/chunk/${sessionId}/0`)
                .set('Authorization', `Bearer ${authToken}`)
                .attach('chunk', chunk, 'chunk-0')
                .expect(200);
            const response = await (0, supertest_1.default)(app.getHttpServer())
                .post(`/upload/chunk/${sessionId}/0`)
                .set('Authorization', `Bearer ${authToken}`)
                .attach('chunk', chunk, 'chunk-0')
                .expect(200);
            expect(response.body.progress).toBe(50);
            expect(response.body.uploadedChunks).toBe(1);
        });
    });
    describe('Session Management', () => {
        it('should cancel upload session', async () => {
            const initiateResponse = await (0, supertest_1.default)(app.getHttpServer())
                .post('/upload/initiate')
                .set('Authorization', `Bearer ${authToken}`)
                .send({
                fileName: 'test.mp4',
                fileSize: 5242880,
                mimeType: 'video/mp4',
                contentType: 'video',
            })
                .expect(201);
            const { sessionId } = initiateResponse.body;
            await (0, supertest_1.default)(app.getHttpServer())
                .post(`/upload/session/${sessionId}/cancel`)
                .set('Authorization', `Bearer ${authToken}`)
                .expect(200);
            const chunk = Buffer.alloc(1024, 'x');
            await (0, supertest_1.default)(app.getHttpServer())
                .post(`/upload/chunk/${sessionId}/0`)
                .set('Authorization', `Bearer ${authToken}`)
                .attach('chunk', chunk, 'chunk-0')
                .expect(400);
        });
    });
});
//# sourceMappingURL=upload.integration.example.js.map