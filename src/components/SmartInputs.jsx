import React, { useState } from 'react';

/**
 * Input field whose placeholder disappears immediately on focus/click
 * and reappears when left empty and unfocused.
 */
export function SmartInput({
  placeholder = '',
  value = '',
  onFocus,
  onBlur,
  onMouseDown,
  ...props
}) {
  const [isFocused, setIsFocused] = useState(false);
  const activePlaceholder = isFocused || String(value ?? '').length > 0 ? '' : placeholder;

  return (
    <input
      {...props}
      value={value}
      placeholder={activePlaceholder}
      onMouseDown={(e) => {
        setIsFocused(true);
        onMouseDown?.(e);
      }}
      onFocus={(e) => {
        setIsFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setIsFocused(false);
        onBlur?.(e);
      }}
    />
  );
}

/**
 * Textarea whose placeholder disappears immediately on focus/click
 * and reappears when left empty and unfocused.
 */
export function SmartTextarea({
  placeholder = '',
  value = '',
  onFocus,
  onBlur,
  onMouseDown,
  ...props
}) {
  const [isFocused, setIsFocused] = useState(false);
  const activePlaceholder = isFocused || String(value ?? '').length > 0 ? '' : placeholder;

  return (
    <textarea
      {...props}
      value={value}
      placeholder={activePlaceholder}
      onMouseDown={(e) => {
        setIsFocused(true);
        onMouseDown?.(e);
      }}
      onFocus={(e) => {
        setIsFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setIsFocused(false);
        onBlur?.(e);
      }}
    />
  );
}
