"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.renderTemplate = renderTemplate;
exports.buildCustomHtmlEmail = buildCustomHtmlEmail;
exports.getPersianFontStack = getPersianFontStack;
const email_interfaces_1 = require("./email.interfaces");
function escapeHtml(str) {
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}
const PERSIAN_FONT_STACK = "'Vazirmatn', Tahoma, Arial, sans-serif";
function wrapInShell(content, title = 'پاساژ') {
    return `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@300;400;500;600;700&display=swap');
  </style>
  <!--[if mso]>
  <style>
    * { font-family: Tahoma, Arial, sans-serif !important; }
  </style>
  <![endif]-->
</head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:${PERSIAN_FONT_STACK};direction:rtl;text-align:right;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
  <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background:#f5f5f5;padding:24px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" role="presentation"
               style="background:#ffffff;border-radius:8px;overflow:hidden;
                      box-shadow:0 2px 8px rgba(0,0,0,.08);max-width:600px;width:100%;">
          <!-- Header -->
          <tr>
            <td style="background:#6c47ff;padding:24px 32px;text-align:right;">
              <h1 style="margin:0;color:#ffffff;font-size:24px;font-weight:700;font-family:${PERSIAN_FONT_STACK};">پاساژ</h1>
              <p style="margin:4px 0 0;color:rgba(255,255,255,0.8);font-size:13px;font-family:${PERSIAN_FONT_STACK};">پلتفرم فروشگاه‌ساز محتوا</p>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding:32px;text-align:right;font-family:${PERSIAN_FONT_STACK};">
              ${content}
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="background:#f9f9f9;padding:16px 32px;border-top:1px solid #eeeeee;">
              <p style="margin:0;color:#999999;font-size:12px;text-align:center;font-family:${PERSIAN_FONT_STACK};">
                این ایمیل به صورت خودکار از طرف پاساژ ارسال شده است. لطفاً به آن پاسخ ندهید.
              </p>
              <p style="margin:8px 0 0;color:#bbbbbb;font-size:11px;text-align:center;font-family:${PERSIAN_FONT_STACK};">
                © پاساژ – پلتفرم فروشگاه‌ساز محتوا
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
const styles = {
    heading: `color:#333333;margin-top:0;font-family:${PERSIAN_FONT_STACK};font-weight:700;`,
    paragraph: `color:#555555;line-height:1.8;font-family:${PERSIAN_FONT_STACK};`,
    muted: `color:#888888;font-size:13px;line-height:1.8;font-family:${PERSIAN_FONT_STACK};`,
    list: `color:#555555;line-height:2;font-family:${PERSIAN_FONT_STACK};padding-right:20px;`,
    button: `background:#6c47ff;color:#ffffff;padding:14px 32px;border-radius:6px;text-decoration:none;font-size:16px;font-weight:600;display:inline-block;font-family:${PERSIAN_FONT_STACK};`,
    successHeading: `color:#27ae60;margin-top:0;font-family:${PERSIAN_FONT_STACK};font-weight:700;`,
    warningHeading: `color:#e67e22;margin-top:0;font-family:${PERSIAN_FONT_STACK};font-weight:700;`,
    errorHeading: `color:#e74c3c;margin-top:0;font-family:${PERSIAN_FONT_STACK};font-weight:700;`,
};
const templates = {
    [email_interfaces_1.EmailTemplate.ACCOUNT_CREATED]: (data) => {
        const username = escapeHtml(String(data.username || ''));
        const content = `
      <h2 style="${styles.heading}">به پاساژ خوش آمدید!</h2>
      <p style="${styles.paragraph}">
        سلام <strong>${username}</strong> عزیز،
      </p>
      <p style="${styles.paragraph}">
        ثبت نام شما با موفقیت انجام شد. از اینکه پاساژ را برای ایجاد فروشگاه آنلاین خود انتخاب کردید، سپاسگزاریم.
      </p>
      <p style="${styles.paragraph}">
        حساب کاربری شما با پلن رایگان فعال شده است. شما می‌توانید:
      </p>
      <ul style="${styles.list}">
        <li>محتوای خود را از اینستاگرام آپلود کنید</li>
        <li>محصولات خود را به محتوا لینک کنید</li>
        <li>صفحه فروشگاه عمومی خود را سفارشی کنید</li>
      </ul>
      <p style="${styles.paragraph}">
        برای شروع، وارد حساب کاربری خود شوید و اینستاگرام خود را تأیید کنید.
      </p>
      <p style="text-align:center;margin:24px 0;">
        <a href="https://pasaj.ir/dashboard" style="${styles.button}">ورود به داشبورد</a>
      </p>
      <p style="${styles.paragraph}">با تشکر،<br/>تیم پاساژ</p>
    `;
        return {
            subject: 'به پاساژ خوش آمدید – ثبت نام موفق',
            html: wrapInShell(content, 'خوش آمدید به پاساژ'),
            text: `سلام ${data.username} عزیز، ثبت نام شما با موفقیت انجام شد. برای شروع وارد داشبورد شوید. با تشکر، تیم پاساژ`,
        };
    },
    [email_interfaces_1.EmailTemplate.VERIFICATION_COMPLETE]: (data) => {
        const handle = escapeHtml(String(data.instagramHandle || ''));
        const content = `
      <h2 style="${styles.successHeading}">✓ تأیید اینستاگرام با موفقیت انجام شد</h2>
      <p style="${styles.paragraph}">
        حساب اینستاگرام <strong dir="ltr" style="unicode-bidi:embed;">@${handle}</strong> با موفقیت تأیید شد.
      </p>
      <p style="${styles.paragraph}">
        اکنون می‌توانید محتوای خود را از اینستاگرام آپلود کنید و فروشگاه آنلاین خود را راه‌اندازی کنید.
      </p>
      <p style="text-align:center;margin:24px 0;">
        <a href="https://pasaj.ir/dashboard/upload" style="${styles.button}">شروع آپلود محتوا</a>
      </p>
      <p style="${styles.paragraph}">با تشکر،<br/>تیم پاساژ</p>
    `;
        return {
            subject: 'پاساژ: تأیید اینستاگرام با موفقیت انجام شد',
            html: wrapInShell(content, 'تأیید اینستاگرام'),
            text: `حساب اینستاگرام @${data.instagramHandle} با موفقیت تأیید شد. اکنون می‌توانید محتوای خود را آپلود کنید. با تشکر، تیم پاساژ`,
        };
    },
    [email_interfaces_1.EmailTemplate.IMPORT_COMPLETE]: (data) => {
        const itemsImported = Number(data.itemsImported || 0);
        const itemsFailed = Number(data.itemsFailed || 0);
        const content = `
      <h2 style="${styles.successHeading}">✓ وارد کردن محتوا به پایان رسید</h2>
      <p style="${styles.paragraph}">
        عملیات وارد کردن محتوای انبوه شما با موفقیت به پایان رسید.
      </p>
      <table style="width:100%;border-collapse:collapse;margin:16px 0;font-family:${PERSIAN_FONT_STACK};" role="presentation">
        <tr>
          <td style="padding:12px 16px;background:#f0faf4;border-radius:4px;color:#27ae60;font-weight:600;text-align:right;">
            موارد وارد شده موفق
          </td>
          <td style="padding:12px 16px;background:#f0faf4;border-radius:4px;color:#27ae60;font-weight:700;text-align:left;width:80px;">
            ${itemsImported}
          </td>
        </tr>
        ${itemsFailed > 0 ? `
        <tr>
          <td style="padding:12px 16px;background:#fef9f0;border-radius:4px;color:#e67e22;font-weight:600;text-align:right;">
            موارد ناموفق
          </td>
          <td style="padding:12px 16px;background:#fef9f0;border-radius:4px;color:#e67e22;font-weight:700;text-align:left;width:80px;">
            ${itemsFailed}
          </td>
        </tr>` : ''}
      </table>
      <p style="${styles.paragraph}">
        برای مشاهده جزئیات، به بخش محتوا در داشبورد خود مراجعه کنید.
      </p>
      <p style="text-align:center;margin:24px 0;">
        <a href="https://pasaj.ir/dashboard/content" style="${styles.button}">مشاهده محتوا</a>
      </p>
      <p style="${styles.paragraph}">با تشکر،<br/>تیم پاساژ</p>
    `;
        return {
            subject: 'پاساژ: وارد کردن محتوا به پایان رسید',
            html: wrapInShell(content, 'وارد کردن محتوا'),
            text: `وارد کردن محتوا به پایان رسید. موارد موفق: ${itemsImported}${itemsFailed > 0 ? `، موارد ناموفق: ${itemsFailed}` : ''}. برای جزئیات به داشبورد مراجعه کنید.`,
        };
    },
    [email_interfaces_1.EmailTemplate.STORAGE_WARNING]: (data) => {
        const usagePercent = Number(data.usagePercent || 0);
        const usedGB = Number(data.usedGB || 0);
        const totalGB = Number(data.totalGB || 0);
        const content = `
      <h2 style="${styles.warningHeading}">⚠ هشدار: فضای ذخیره‌سازی در حال پر شدن است</h2>
      <p style="${styles.paragraph}">
        شما <strong>${usagePercent.toFixed(1)}٪</strong> از فضای ذخیره‌سازی خود را استفاده کرده‌اید
        (<strong>${usedGB.toFixed(2)} گیگابایت</strong> از <strong>${totalGB} گیگابایت</strong>).
      </p>
      <!-- Progress bar -->
      <table style="width:100%;margin:16px 0;" role="presentation" cellpadding="0" cellspacing="0">
        <tr>
          <td style="background:#f0f0f0;border-radius:4px;padding:0;height:8px;">
            <div style="background:#e67e22;width:${Math.min(usagePercent, 100)}%;height:8px;border-radius:4px;"></div>
          </td>
        </tr>
      </table>
      <p style="${styles.paragraph}">
        برای جلوگیری از توقف آپلود محتوا، یکی از گزینه‌های زیر را انتخاب کنید:
      </p>
      <ul style="${styles.list}">
        <li>ارتقاء پلن اشتراک خود</li>
        <li>حذف محتوای غیرضروری</li>
      </ul>
      <p style="text-align:center;margin:24px 0;">
        <a href="https://pasaj.ir/dashboard/subscription" style="${styles.button}">ارتقاء پلن</a>
      </p>
      <p style="${styles.paragraph}">با تشکر،<br/>تیم پاساژ</p>
    `;
        return {
            subject: `هشدار پاساژ: ${usagePercent.toFixed(0)}٪ فضای ذخیره‌سازی استفاده شده`,
            html: wrapInShell(content, 'هشدار فضای ذخیره‌سازی'),
            text: `هشدار: شما ${usagePercent.toFixed(1)}٪ از فضای ذخیره‌سازی خود را استفاده کرده‌اید (${usedGB.toFixed(2)} از ${totalGB} گیگابایت). لطفاً پلن خود را ارتقاء دهید یا محتوای غیرضروری را حذف کنید.`,
        };
    },
    [email_interfaces_1.EmailTemplate.STORAGE_EXCEEDED]: (data) => {
        const usedGB = Number(data.usedGB || 0);
        const totalGB = Number(data.totalGB || 0);
        const content = `
      <h2 style="${styles.errorHeading}">✗ فضای ذخیره‌سازی شما پر شده است</h2>
      <p style="${styles.paragraph}">
        شما <strong>${usedGB.toFixed(2)} گیگابایت</strong> از <strong>${totalGB} گیگابایت</strong>
        فضای ذخیره‌سازی خود را استفاده کرده‌اید و سهمیه شما تمام شده است.
      </p>
      <!-- Progress bar (full/red) -->
      <table style="width:100%;margin:16px 0;" role="presentation" cellpadding="0" cellspacing="0">
        <tr>
          <td style="background:#f0f0f0;border-radius:4px;padding:0;height:8px;">
            <div style="background:#e74c3c;width:100%;height:8px;border-radius:4px;"></div>
          </td>
        </tr>
      </table>
      <p style="${styles.paragraph}">
        آپلود محتوای جدید تا زمان آزادسازی فضا یا ارتقاء پلن امکان‌پذیر نیست.
      </p>
      <ul style="${styles.list}">
        <li>ارتقاء پلن اشتراک به پلن بالاتر</li>
        <li>حذف محتوای غیرضروری برای آزادسازی فضا</li>
        <li>خرید فضای اضافی (۶۰٬۰۰۰ تومان به ازای هر گیگابایت در ماه)</li>
      </ul>
      <p style="text-align:center;margin:24px 0;">
        <a href="https://pasaj.ir/dashboard/subscription" style="${styles.button}">ارتقاء پلن</a>
      </p>
      <p style="${styles.paragraph}">با تشکر،<br/>تیم پاساژ</p>
    `;
        return {
            subject: 'پاساژ: فضای ذخیره‌سازی شما پر شده است',
            html: wrapInShell(content, 'فضای ذخیره‌سازی پر'),
            text: `فضای ذخیره‌سازی شما پر شده است (${usedGB.toFixed(2)} از ${totalGB} گیگابایت). لطفاً پلن خود را ارتقاء دهید یا محتوای غیرضروری را حذف کنید.`,
        };
    },
    [email_interfaces_1.EmailTemplate.SUBSCRIPTION_RENEWAL]: (data) => {
        const planName = escapeHtml(String(data.planName || ''));
        const renewalDate = escapeHtml(String(data.renewalDate || ''));
        const amount = Number(data.amount || 0);
        const formattedAmount = amount.toLocaleString('fa-IR');
        const content = `
      <h2 style="${styles.heading}">یادآوری تمدید اشتراک</h2>
      <p style="${styles.paragraph}">
        اشتراک <strong>${planName}</strong> شما در تاریخ
        <strong>${renewalDate}</strong> تمدید خواهد شد.
      </p>
      <table style="width:100%;border-collapse:collapse;margin:16px 0;font-family:${PERSIAN_FONT_STACK};" role="presentation">
        <tr>
          <td style="padding:12px 16px;background:#f0f4ff;border-radius:4px;color:#6c47ff;font-weight:600;text-align:right;">
            پلن اشتراک
          </td>
          <td style="padding:12px 16px;background:#f0f4ff;border-radius:4px;color:#6c47ff;font-weight:700;text-align:left;">
            ${planName}
          </td>
        </tr>
        <tr><td colspan="2" style="height:4px;"></td></tr>
        <tr>
          <td style="padding:12px 16px;background:#f0f4ff;border-radius:4px;color:#6c47ff;font-weight:600;text-align:right;">
            تاریخ تمدید
          </td>
          <td style="padding:12px 16px;background:#f0f4ff;border-radius:4px;color:#6c47ff;font-weight:700;text-align:left;">
            ${renewalDate}
          </td>
        </tr>
        <tr><td colspan="2" style="height:4px;"></td></tr>
        <tr>
          <td style="padding:12px 16px;background:#f0f4ff;border-radius:4px;color:#6c47ff;font-weight:600;text-align:right;">
            مبلغ تمدید
          </td>
          <td style="padding:12px 16px;background:#f0f4ff;border-radius:4px;color:#6c47ff;font-weight:700;text-align:left;">
            ${formattedAmount} ریال
          </td>
        </tr>
      </table>
      <p style="${styles.paragraph}">
        در صورت تمایل به تغییر یا لغو اشتراک، لطفاً قبل از تاریخ تمدید اقدام کنید.
      </p>
      <p style="text-align:center;margin:24px 0;">
        <a href="https://pasaj.ir/dashboard/subscription" style="${styles.button}">مدیریت اشتراک</a>
      </p>
      <p style="${styles.paragraph}">با تشکر،<br/>تیم پاساژ</p>
    `;
        return {
            subject: 'پاساژ: یادآوری تمدید اشتراک',
            html: wrapInShell(content, 'تمدید اشتراک'),
            text: `اشتراک ${data.planName} شما در تاریخ ${data.renewalDate} تمدید خواهد شد. مبلغ: ${formattedAmount} ریال. برای تغییر یا لغو به داشبورد مراجعه کنید.`,
        };
    },
    [email_interfaces_1.EmailTemplate.SSL_EXPIRY_WARNING]: (data) => {
        const domain = escapeHtml(String(data.domain || ''));
        const expiryDate = escapeHtml(String(data.expiryDate || ''));
        const content = `
      <h2 style="${styles.warningHeading}">⚠ هشدار: گواهی SSL دامنه شما در حال انقضا است</h2>
      <p style="${styles.paragraph}">
        گواهی SSL دامنه <strong dir="ltr" style="unicode-bidi:embed;">${domain}</strong> در تاریخ
        <strong>${expiryDate}</strong> منقضی خواهد شد.
      </p>
      <p style="${styles.paragraph}">
        سیستم به صورت خودکار تلاش خواهد کرد گواهی را تمدید کند. در صورت عدم موفقیت،
        فروشگاه شما ممکن است از طریق دامنه اختصاصی قابل دسترسی نباشد.
      </p>
      <p style="${styles.paragraph}">
        لطفاً مطمئن شوید تنظیمات DNS دامنه شما صحیح است.
      </p>
      <p style="text-align:center;margin:24px 0;">
        <a href="https://pasaj.ir/dashboard/domain" style="${styles.button}">بررسی تنظیمات دامنه</a>
      </p>
      <p style="${styles.paragraph}">با تشکر،<br/>تیم پاساژ</p>
    `;
        return {
            subject: `پاساژ: هشدار انقضای گواهی SSL دامنه ${data.domain}`,
            html: wrapInShell(content, 'هشدار گواهی SSL'),
            text: `هشدار: گواهی SSL دامنه ${data.domain} در تاریخ ${data.expiryDate} منقضی خواهد شد. لطفاً تنظیمات DNS را بررسی کنید.`,
        };
    },
    [email_interfaces_1.EmailTemplate.CONTENT_REMOVED]: (data) => {
        const contentTitle = escapeHtml(String(data.contentTitle || ''));
        const reason = escapeHtml(String(data.reason || ''));
        const content = `
      <h2 style="${styles.errorHeading}">اطلاعیه: محتوای شما حذف شد</h2>
      <p style="${styles.paragraph}">
        محتوای <strong>«${contentTitle}»</strong> توسط تیم نظارت حذف شده است.
      </p>
      <table style="width:100%;border-collapse:collapse;margin:16px 0;font-family:${PERSIAN_FONT_STACK};" role="presentation">
        <tr>
          <td style="padding:12px 16px;background:#fef2f2;border-radius:4px;border-right:4px solid #e74c3c;">
            <strong style="color:#e74c3c;">دلیل حذف:</strong>
            <span style="color:#555555;margin-right:8px;">${reason}</span>
          </td>
        </tr>
      </table>
      <p style="${styles.paragraph}">
        اگر فکر می‌کنید این تصمیم اشتباه بوده، می‌توانید از طریق پنل کاربری خود
        درخواست تجدید نظر ارسال کنید.
      </p>
      <p style="${styles.muted}">
        توجه: محتوای حذف شده تا ۳۰ روز قابل بازیابی است.
      </p>
      <p style="text-align:center;margin:24px 0;">
        <a href="https://pasaj.ir/dashboard/content" style="${styles.button}">درخواست تجدید نظر</a>
      </p>
      <p style="${styles.paragraph}">با تشکر،<br/>تیم پاساژ</p>
    `;
        return {
            subject: 'پاساژ: محتوای شما حذف شد',
            html: wrapInShell(content, 'حذف محتوا'),
            text: `محتوای «${data.contentTitle}» توسط تیم نظارت حذف شده است. دلیل: ${data.reason}. برای تجدید نظر به پنل کاربری مراجعه کنید. محتوای حذف شده تا ۳۰ روز قابل بازیابی است.`,
        };
    },
    [email_interfaces_1.EmailTemplate.PASSWORD_RESET]: (data) => {
        const resetUrl = escapeHtml(String(data.resetUrl || ''));
        const content = `
      <h2 style="${styles.heading}">بازیابی رمز عبور</h2>
      <p style="${styles.paragraph}">
        درخواست بازیابی رمز عبور برای حساب کاربری شما دریافت شد.
      </p>
      <p style="${styles.paragraph}">
        برای تنظیم رمز عبور جدید، روی دکمه زیر کلیک کنید:
      </p>
      <p style="text-align:center;margin:32px 0;">
        <a href="${resetUrl}" style="${styles.button}">بازیابی رمز عبور</a>
      </p>
      <p style="${styles.muted}">
        یا این لینک را در مرورگر خود باز کنید:<br/>
        <a href="${resetUrl}" style="color:#6c47ff;word-break:break-all;" dir="ltr">${resetUrl}</a>
      </p>
      <p style="${styles.muted}">
        این لینک تنها برای <strong>۱ ساعت</strong> معتبر است.
      </p>
      <p style="${styles.muted}">
        اگر شما این درخواست را ارسال نکرده‌اید، این ایمیل را نادیده بگیرید.
        حساب شما امن است.
      </p>
      <p style="${styles.paragraph}">با تشکر،<br/>تیم پاساژ</p>
    `;
        return {
            subject: 'بازیابی رمز عبور پاساژ',
            html: wrapInShell(content, 'بازیابی رمز عبور'),
            text: `برای بازیابی رمز عبور خود به این لینک مراجعه کنید: ${data.resetUrl} (معتبر تا ۱ ساعت). اگر شما این درخواست را ارسال نکرده‌اید، این ایمیل را نادیده بگیرید.`,
        };
    },
};
function renderTemplate(template, data) {
    const renderer = templates[template];
    if (!renderer) {
        throw new Error(`Unknown email template: ${template}`);
    }
    return renderer(data);
}
function buildCustomHtmlEmail(content, title, branding) {
    if (!branding) {
        return wrapInShell(content, title);
    }
    const storeName = branding.storeName || 'پاساژ';
    const logoHtml = branding.logoHtml || `<span style="font-size:20px;font-weight:700;color:#ffffff;">${storeName}</span>`;
    const primaryColor = branding.primaryColor || '#6c47ff';
    const escapedTitle = title ? escapeHtml(title) : storeName;
    return `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapedTitle}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@300;400;500;600;700&display=swap');
  </style>
</head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:${PERSIAN_FONT_STACK};direction:rtl;text-align:right;">
  <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background:#f5f5f5;padding:24px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" role="presentation"
               style="background:#ffffff;border-radius:8px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.08);max-width:600px;width:100%;">
          <tr>
            <td style="background:${primaryColor};padding:20px 32px;text-align:right;">
              ${logoHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:32px;text-align:right;font-family:${PERSIAN_FONT_STACK};">
              ${content}
            </td>
          </tr>
          <tr>
            <td style="background:#f9f9f9;padding:16px 32px;border-top:1px solid #eeeeee;">
              <p style="margin:0;color:#999999;font-size:12px;text-align:center;font-family:${PERSIAN_FONT_STACK};">
                این ایمیل از طرف ${storeName} ارسال شده است.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
function getPersianFontStack() {
    return PERSIAN_FONT_STACK;
}
//# sourceMappingURL=email-template.registry.js.map