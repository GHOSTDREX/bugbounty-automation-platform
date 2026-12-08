import { type LabelHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Label({ className, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn("text-xs font-mono uppercase tracking-wider text-muted-foreground mb-1.5 block", className)}
      {...props}
    />
  );
}
