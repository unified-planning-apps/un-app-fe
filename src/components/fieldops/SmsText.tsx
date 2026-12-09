/**
 * src/components/fieldops/SmsText.tsx
 * A sent SMS as the platform shows it. The message is written, sent and stored in English: it is shown as it was sent.
 */
export function SmsText({ message }: { message: string }) {
  return <span>{message}</span>
}
