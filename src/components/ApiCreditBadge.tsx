/**
 * PLAN-078 W2 / T1153: the fixed "API" badge of an API credit tab (thumbnail, tab title bar, "+" menu item). Same
 * text and colour everywhere and in every theme (`API_CREDIT_BADGE_*`, src/lib/credit-mode.ts), so a tab that
 * spends API credit is always recognisable.
 */
import { useTranslation } from 'react-i18next'
import { API_CREDIT_BADGE_COLOR, API_CREDIT_BADGE_TEXT } from '../lib/credit-mode'

export function ApiCreditBadge() {
  const { t } = useTranslation()
  return (
    <span
      className="api-credit-badge"
      data-credit-mode="api"
      title={t('apiCreditTab.badgeTooltip')}
      style={{ backgroundColor: API_CREDIT_BADGE_COLOR, borderColor: API_CREDIT_BADGE_COLOR }}
    >
      {API_CREDIT_BADGE_TEXT}
    </span>
  )
}
