import type { ReactElement } from 'react';
import { useEffect } from 'react';

import { LeadForm } from '../components/LeadForm';

declare global {
  interface Window {
    grecaptcha?: {
      ready: (cb: () => void) => void;
      execute: (siteKey: string, options: { action: string }) => Promise<string>;
    };
  }
}

export function GoogleCaptchaPage(): ReactElement {
  const rawSiteKey = import.meta.env.VITE_GOOGLE_CAPTCHA_SITE_KEY;
  const siteKey = rawSiteKey !== undefined && rawSiteKey.length > 0 ? rawSiteKey : undefined;

  useEffect(() => {
    if (siteKey === undefined) {
      return;
    }

    const script = document.createElement('script');
    script.src = `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(siteKey)}`;
    script.async = true;
    document.head.appendChild(script);

    return () => {
      script.remove();
    };
  }, [siteKey]);

  const getToken = async (): Promise<string | null> => {
    if (siteKey === undefined || !window.grecaptcha) {
      return null;
    }

    const grecaptcha = window.grecaptcha;
    return new Promise<string | null>((resolve) => {
      grecaptcha.ready(() => {
        grecaptcha
          .execute(siteKey, { action: 'submit' })
          .then(resolve)
          .catch(() => {
            resolve(null);
          });
      });
    });
  };

  return (
    <LeadForm title="Отправить лид (Google reCAPTCHA v3)" expectedProvider="google" getToken={getToken}>
      {siteKey === undefined && (
        <p className="notice notice--warn">
          Переменная <code>VITE_GOOGLE_CAPTCHA_SITE_KEY</code> не задана. Запрос будет отправлен без заголовка{' '}
          <code>X-Captcha-Token</code>.
        </p>
      )}
    </LeadForm>
  );
}
