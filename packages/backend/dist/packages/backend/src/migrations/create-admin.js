#!/usr/bin/env ts-node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const tslib_1 = require("tslib");
const mongoose_1 = require("mongoose");
const bcrypt = tslib_1.__importStar(require("bcrypt"));
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/pasaj';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@pasaj.ir';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Admin@Pasaj1403';
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PHONE = process.env.ADMIN_PHONE || '+989000000000';
const ADMIN_NAME = process.env.ADMIN_NAME || 'مدیر سیستم';
async function createAdmin() {
    console.log('\n══════════════════════════════════════════');
    console.log('  پاساژ — ساخت یوزر ادمین');
    console.log('══════════════════════════════════════════');
    console.log(`  MongoDB: ${MONGODB_URI}`);
    console.log(`  Email:   ${ADMIN_EMAIL}`);
    console.log(`  User:    @${ADMIN_USERNAME}`);
    console.log('──────────────────────────────────────────\n');
    await (0, mongoose_1.connect)(MONGODB_URI);
    console.log('✅ MongoDB متصل شد\n');
    const UserModel = (0, mongoose_1.model)('User', new mongoose_1.Schema({
        email: { type: String, required: true, unique: true, lowercase: true },
        username: { type: String, required: true, unique: true, lowercase: true },
        phone: { type: String, required: true },
        passwordHash: { type: String, required: true },
        profile: { type: mongoose_1.Schema.Types.Mixed, required: true },
        instagram: { type: mongoose_1.Schema.Types.Mixed, default: { verified: false } },
        subscription: { type: mongoose_1.Schema.Types.Mixed, required: true },
        settings: { type: mongoose_1.Schema.Types.Mixed, default: {} },
        isAdmin: { type: Boolean, default: false },
        lastLoginAt: { type: Date },
    }, { collection: 'users', timestamps: true }));
    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
    const adminData = {
        email: ADMIN_EMAIL,
        username: ADMIN_USERNAME,
        phone: ADMIN_PHONE,
        passwordHash,
        profile: {
            displayName: ADMIN_NAME,
            bio: 'مدیر سیستم پاساژ',
        },
        instagram: { verified: false },
        subscription: {
            plan: 'enterprise',
            status: 'active',
            currentPeriodEnd: new Date(Date.now() + 100 * 365 * 24 * 60 * 60 * 1000),
        },
        settings: {
            language: 'fa',
            timezone: 'Asia/Tehran',
            notifications: { email: true, push: true, sms: false },
        },
        isAdmin: true,
    };
    const existing = await UserModel.findOne({ email: ADMIN_EMAIL });
    if (existing) {
        await UserModel.updateOne({ email: ADMIN_EMAIL }, {
            $set: {
                passwordHash,
                isAdmin: true,
                'subscription.plan': 'enterprise',
                'subscription.status': 'active',
                'profile.displayName': ADMIN_NAME,
            },
        });
        console.log('🔄 یوزر ادمین موجود بود — آپدیت شد:\n');
    }
    else {
        await UserModel.create(adminData);
        console.log('✨ یوزر ادمین جدید ساخته شد:\n');
    }
    console.log('  ┌─────────────────────────────────────┐');
    console.log(`  │  ایمیل:    ${ADMIN_EMAIL.padEnd(25)} │`);
    console.log(`  │  پسورد:    ${ADMIN_PASSWORD.padEnd(25)} │`);
    console.log(`  │  یوزرنیم:  @${ADMIN_USERNAME.padEnd(24)} │`);
    console.log('  │  isAdmin:  true                     │');
    console.log('  │  پلن:      enterprise               │');
    console.log('  └─────────────────────────────────────┘');
    console.log('\n  آدرس ورود ادمین:');
    console.log('  http://localhost:3000/admin/login\n');
    await mongoose_1.connection.close();
    console.log('🔌 اتصال MongoDB بسته شد');
    console.log('\n══════════════════════════════════════════\n');
}
createAdmin()
    .then(() => process.exit(0))
    .catch(err => {
    console.error('\n❌ خطا:', err.message || err);
    process.exit(1);
});
//# sourceMappingURL=create-admin.js.map