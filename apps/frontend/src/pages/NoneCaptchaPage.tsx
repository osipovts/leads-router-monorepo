import type { ReactElement } from 'react';

import { LeadForm } from '../components/LeadForm';

export function NoneCaptchaPage(): ReactElement {
  return <LeadForm title="Отправить лид (без капчи)" expectedProvider="none" />;
}
