import { useI18n } from '@/shared/i18n'
import { useTheme } from '@/shared/theme/theme-context'
import { cn } from '@/shared/utils/cn'

export function ThemeToggle() {
  const { mode, toggle } = useTheme()
  const { t } = useI18n()
  const dark = mode === 'dark'
  const label = dark ? t.common.theme.light : t.common.theme.dark

  return (
    <button
      type="button"
      className={cn(
        'inline-flex h-9 items-center rounded-full border border-border bg-white px-3 text-sm font-medium text-ink',
        'hover:border-brand-200 hover:bg-brand-50 hover:text-brand-800',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
      )}
      aria-pressed={dark}
      onClick={toggle}
    >
      {label}
    </button>
  )
}
