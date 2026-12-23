import { useApp } from '../context.ts'

/** "I think mine is right": kept in the journal, because a list of accepted answers is never complete. */
export function Dispute({ disputed, onDispute }: { disputed: boolean; onDispute(): void }) {
  const { tr } = useApp()
  if (disputed) return <p>{tr('saved_for_check')}</p>
  return (
    <button type="button" class="plain" onClick={onDispute}>
      {tr('think_mine_right')}
    </button>
  )
}
