'use client';

import { useState } from 'react';

import InfoPageLayout from '../../components/InfoPageLayout';
import { Icon } from '../../components/ui/Icon';
import { SmartLink } from '../../components/ui/SmartLink';

const CHANNELS = [
  {
    label: 'ایمیل',
    value: 'support@pasaj.ir',
    href: 'mailto:support@pasaj.ir',
    icon: <Icon name="Mail" size="sm" className="text-text-dark" />,
  },
  {
    label: 'تلگرام',
    value: '@pasaj_ir',
    href: 'https://t.me/pasaj_ir',
    icon: (
      <svg className="w-5 h-5 text-text-dark" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
      </svg>
    ),
  },
  {
    label: 'اینستاگرام',
    value: '@pasaj_ir',
    href: 'https://instagram.com/pasaj_ir',
    icon: (
      <svg className="w-5 h-5 text-text-dark" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069z" />
      </svg>
    ),
  },
];

export default function ContactPage() {
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // No backend contact endpoint yet — open the user's mail client with prefilled content.
    const subject = encodeURIComponent(`پیام از ${form.name || 'کاربر پاساژ'}`);
    const body = encodeURIComponent(`${form.message}\n\n---\nنام: ${form.name}\nایمیل: ${form.email}`);
    window.location.href = `mailto:support@pasaj.ir?subject=${subject}&body=${body}`;
    setSent(true);
  };

  const inputClass =
    'w-full bg-surface-1 border border-surface-2 rounded-md px-md py-3 text-text-dark placeholder-muted-dark text-sm focus-ring focus:border-brand-500 transition-colors duration-base ease-soft';

  return (
    <InfoPageLayout titleFa="تماس با ما">
      <p>سوال، پیشنهاد یا مشکلی دارید؟ از راه‌های زیر با ما در ارتباط باشید.</p>

      {/* Channels */}
      <div className="not-prose grid grid-cols-1 sm:grid-cols-3 gap-sm mb-2xl">
        {CHANNELS.map(c => (
          <SmartLink
            key={c.label}
            href={c.href}
            className="flex items-center gap-sm p-sm bg-surface-1 border border-surface-2 rounded-md hover:bg-surface-2 transition-colors duration-base ease-soft"
          >
            <div className="w-10 h-10 rounded-md bg-brand-500 flex items-center justify-center flex-none">
              {c.icon}
            </div>
            <div className="min-w-0">
              <p className="text-text-dark text-sm font-bold">{c.label}</p>
              <p className="text-muted-dark text-xs truncate" dir="ltr">{c.value}</p>
            </div>
          </SmartLink>
        ))}
      </div>

      {/* Form */}
      <h2>ارسال پیام</h2>
      {sent ? (
        <div className="not-prose bg-surface-1 border border-success rounded-md p-lg text-center">
          <div className="flex justify-center mb-sm text-success">
            <Icon name="CircleCheck" aria-label="ارسال شد" className="text-success" />
          </div>
          <p className="text-text-dark font-bold text-sm mb-1">برنامه ایمیل شما باز شد</p>
          <p className="text-muted-dark text-xs">اگر باز نشد، می‌توانید مستقیماً به support@pasaj.ir ایمیل بزنید.</p>
          <button
            onClick={() => setSent(false)}
            className="mt-md text-xs text-brand-500 hover:text-brand-600 cursor-pointer transition-colors duration-base ease-soft"
          >
            ارسال پیام دیگر
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="not-prose space-y-md">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
            <div>
              <label className="block text-sm text-muted-dark mb-1.5" htmlFor="contact-name">نام</label>
              <input
                id="contact-name"
                type="text"
                required
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                placeholder="نام شما"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-sm text-muted-dark mb-1.5" htmlFor="contact-email">ایمیل</label>
              <input
                id="contact-email"
                type="email"
                required
                value={form.email}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                placeholder="example@email.com"
                dir="ltr"
                className={`${inputClass} text-start`}
              />
            </div>
          </div>
          <div>
            <label className="block text-sm text-muted-dark mb-1.5" htmlFor="contact-message">پیام</label>
            <textarea
              id="contact-message"
              required
              rows={5}
              value={form.message}
              onChange={e => setForm(f => ({ ...f, message: e.target.value }))}
              placeholder="پیام خود را بنویسید..."
              className={`${inputClass} resize-none`}
            />
          </div>
          <button
            type="submit"
            className="px-lg py-3 rounded-md bg-brand-500 text-text-dark text-sm font-bold shadow-md hover:bg-brand-600 cursor-pointer transition-colors duration-base ease-soft"
          >
            ارسال پیام
          </button>
        </form>
      )}
    </InfoPageLayout>
  );
}
