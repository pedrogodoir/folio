import { useEffect, useRef, useState } from "react";

type NameInputProps = {
  label: string;
  initial?: string;
  submitLabel?: string;
  onSubmit: (name: string) => void;
  onCancel?: () => void;
};

export function NameInput({
  label,
  initial = "",
  submitLabel = "Create",
  onSubmit,
  onCancel,
}: NameInputProps) {
  const [value, setValue] = useState(initial);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  return (
    <form
      className="name-input"
      onSubmit={(event) => {
        event.preventDefault();
        const name = value.trim();
        if (!name) return;
        onSubmit(name);
      }}
    >
      <input
        ref={inputRef}
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(event) => setValue(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            const name = value.trim();
            if (name) onSubmit(name);
          }
          if (event.key === "Escape") {
            event.preventDefault();
            onCancel?.();
          }
        }}
      />
      <button type="submit" className="text-button">
        {submitLabel}
      </button>
    </form>
  );
}
