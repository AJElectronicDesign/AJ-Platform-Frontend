import { useId, useRef } from 'react'
import { useI18n } from '@/shared/i18n'
import { Button } from '@/shared/ui/button'

export function FilePicker({
  accept,
  fileName,
  disabled,
  buttonLabel,
  onFile,
}: {
  accept: string
  fileName?: string | null
  disabled?: boolean
  buttonLabel?: string
  onFile: (file: File) => void
}) {
  const { t } = useI18n()
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button type="button" size="sm" variant="secondary" disabled={disabled} onClick={() => inputRef.current?.click()}>
        {buttonLabel ?? t.common.chooseFile}
      </Button>
      <span className="text-sm text-ink-muted">{fileName?.trim() ? fileName : t.common.noFile}</span>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={accept}
        className="sr-only"
        tabIndex={-1}
        disabled={disabled}
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) onFile(file)
          event.target.value = ''
        }}
      />
    </div>
  )
}
