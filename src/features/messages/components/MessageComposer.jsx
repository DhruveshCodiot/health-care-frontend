import { useId, useRef, useState } from 'react';
import { SendHorizontal } from 'lucide-react';
import Button from '@/components/common/Button';
import { MESSAGE_MAX_LENGTH } from '../messageUtils';
import styles from './Messages.module.css';

/** Enter sends; Shift+Enter adds a new line. */
const MessageComposer = ({ onSend, recipientName, disabled = false }) => {
  const [value, setValue] = useState('');
  const textareaRef = useRef(null);
  const hintId = useId();
  const trimmed = value.trim();
  const tooLong = value.length > MESSAGE_MAX_LENGTH;
  const canSend = Boolean(trimmed) && !tooLong && !disabled;

  const submit = () => {
    if (!canSend) return;
    onSend(trimmed);
    setValue('');
    textareaRef.current?.focus();
  };

  return (
    <form
      className={styles.composer}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <label className="sr-only" htmlFor={`${hintId}-input`}>
        Message {recipientName}
      </label>
      <textarea
        ref={textareaRef}
        id={`${hintId}-input`}
        className={styles.composerInput}
        rows={1}
        value={value}
        placeholder={`Message ${recipientName}…`}
        disabled={disabled}
        aria-describedby={hintId}
        aria-invalid={tooLong || undefined}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            submit();
          }
        }}
      />
      <Button type="submit" icon={SendHorizontal} disabled={!canSend} aria-label="Send message">
        <span className={styles.sendLabel}>Send</span>
      </Button>
      <p id={hintId} className={styles.composerHint}>
        {tooLong
          ? `Message is too long (${value.length}/${MESSAGE_MAX_LENGTH})`
          : 'Enter to send · Shift + Enter for a new line'}
      </p>
    </form>
  );
};

export default MessageComposer;
