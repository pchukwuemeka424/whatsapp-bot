"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

const ALL = "__all__";

export function FilterSelect({
  value,
  onChange,
  options,
  placeholder = "All",
  className,
  disabled,
  allowEmpty = true,
  "aria-label": ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  allowEmpty?: boolean;
  "aria-label"?: string;
}) {
  return (
    <Select
      value={value || (allowEmpty ? ALL : undefined)}
      disabled={disabled}
      onValueChange={(next) => onChange(!next || next === ALL ? "" : String(next))}
    >
      <SelectTrigger className={cn("min-w-36", className)} aria-label={ariaLabel}>
        <SelectValue placeholder={placeholder}>
          {value ? (options.find((option) => option.value === value)?.label ?? value) : placeholder}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {allowEmpty && <SelectItem value={ALL}>{placeholder}</SelectItem>}
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
