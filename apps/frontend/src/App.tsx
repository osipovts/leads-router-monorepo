import type { ReactElement } from 'react';

import type { CaptchaProvider } from './components/LeadForm';
import { GoogleCaptchaPage } from './pages/GoogleCaptchaPage';
import { NoneCaptchaPage } from './pages/NoneCaptchaPage';
import { YandexCaptchaPage } from './pages/YandexCaptchaPage';

function resolveRoute(pathname: string): CaptchaProvider {
  if (pathname === '/google') {
    return 'google';
  }
  if (pathname === '/yandex') {
    return 'yandex';
  }
  return 'none';
}

export function App(): ReactElement {
  const route = resolveRoute(window.location.pathname);

  return (
    <main className="page">
      <nav className="nav" aria-label="Выбор провайдера капчи">
        <a href="/none" className={route === 'none' ? 'nav__link nav__link--active' : 'nav__link'}>
          Без капчи
        </a>
        <a href="/google" className={route === 'google' ? 'nav__link nav__link--active' : 'nav__link'}>
          Google reCAPTCHA v3
        </a>
        <a href="/yandex" className={route === 'yandex' ? 'nav__link nav__link--active' : 'nav__link'}>
          Yandex SmartCaptcha
        </a>
      </nav>

      {route === 'google' && <GoogleCaptchaPage />}
      {route === 'yandex' && <YandexCaptchaPage />}
      {route === 'none' && <NoneCaptchaPage />}
    </main>
  );
}
