import type { ReactElement } from 'react';
import { useEffect, useRef } from 'react';

import { LeadForm } from '../components/LeadForm';

declare global {
  interface Window {
    smartCaptcha?: {
      render: (
        container: HTMLElement,
        params: {
          sitekey: string;
          callback?: (token: string) => void;
        },
      ) => number;
      reset: (widgetId?: number) => void;
    };
  }
}

export function YandexCaptchaPage(): ReactElement {
  const rawSiteKey = import.meta.env.VITE_YANDEX_CAPTCHA_SITE_KEY;
  const siteKey = rawSiteKey !== undefined && rawSiteKey.length > 0 ? rawSiteKey : undefined;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<number | null>(null);
  const tokenRef = useRef<string | null>(null);

  useEffect(() => {
    if (siteKey === undefined) {
      return;
    }

    const renderWidget = (): void => {
      if (!containerRef.current || !window.smartCaptcha || widgetIdRef.current !== null) {
        return;
      }

      widgetIdRef.current = window.smartCaptcha.render(containerRef.current, {
        sitekey: siteKey,
        callback: (token: string) => {
          tokenRef.current = token;
        },
      });
    };

    if (window.smartCaptcha) {
      renderWidget();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://smartcaptcha.yandexcloud.net/captcha.js?render=onload';
    script.async = true;
    script.onload = renderWidget;
    document.head.appendChild(script);

    return () => {
      script.remove();
    };
  }, [siteKey]);

  const getToken = (): Promise<string | null> => Promise.resolve(tokenRef.current);

  const handleSubmitted = (): void => {
    tokenRef.current = null;
    if (widgetIdRef.current !== null && window.smartCaptcha) {
      window.smartCaptcha.reset(widgetIdRef.current);
    }
  };

  return (
    <LeadForm
      title="Отправить лид (Yandex SmartCaptcha)"
      expectedProvider="yandex"
      getToken={getToken}
      onSubmitted={handleSubmitted}
    >
      {siteKey !== undefined ? (
        <div ref={containerRef} />
      ) : (
        <p className="notice notice--warn">
          Переменная <code>VITE_YANDEX_CAPTCHA_SITE_KEY</code> не задана. Запрос будет отправлен без заголовка{' '}
          <code>X-Captcha-Token</code>.
        </p>
      )}
    </LeadForm>
  );
}
