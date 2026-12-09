import * as React from "react";
import { Typography } from "./typography";
import { cn } from "@/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";

const alertVariants = cva(
  "flex items-center gap-4 p-4 rounded-lg border shadow-sm",
  {
    variants: {
      variant: {
        default: "bg-background text-foreground border-foreground",
        success:
          "bg-green-50 text-green-600 border-green-500 dark:bg-green-100 dark:border-green-600",
        warning: "bg-yellow-50 text-yellow-600 border-yellow-500 ",
        error: "bg-red-50 text-red-600 border-red-500",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

interface AlertProps
  extends React.ComponentProps<"div">, VariantProps<typeof alertVariants> {
  title?: string;
  description?: string;
  icon?: React.ReactNode;
  transition?: boolean;
}

function getAlertIcon(variant: AlertProps["variant"], icon?: React.ReactNode) {
  if (icon) return icon;
  switch (variant) {
    case "success":
      return (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="24"
          height="24"
          fill="currentColor"
          viewBox="0 -960 960 960"
        >
          <path d="M382-240 154-468l57-57 171 171 367-367 57 57z" />
        </svg>
      );
    case "warning":
      return (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="24"
          height="24"
          fill="currentColor"
          viewBox="0 0 16 16"
        >
          <path d="M7.002 11a1 1 0 1 1 2 0 1 1 0 0 1-2 0M7.1 4.995a.905.905 0 1 1 1.8 0l-.35 3.507a.553.553 0 0 1-1.1 0z" />
        </svg>
      );
    case "error":
      return (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="24"
          height="24"
          fill="currentColor"
          viewBox="0 0 24 24"
        >
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-1-13h2v6h-2zm0 8h2v2h-2z" />
        </svg>
      );
    default:
      return (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="24"
          height="24"
          fill="currentColor"
          viewBox="0 0 24 24"
        >
          <circle
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="2"
            fill="none"
          />
        </svg>
      );
  }
}

function getAlertTransition(transition: boolean) {
  if (transition) {
    return `transition-scale-in duration-300 transition-transform`;
  }
  return ``;
}

function Alert({
  className,
  variant,
  title,
  description,
  icon,
  transition = true,
  ...props
}: AlertProps) {
  return (
    <div
      data-slot="alert"
      role="alert"
      className={cn(
        alertVariants({ variant }),
        className,
        getAlertTransition(transition),
      )}
      {...props}
    >
      <div className="flex-shrink-0">{getAlertIcon(variant, icon)}</div>
      <div>
        {title && (
          <Typography variant="p" asChild>
            <div className="">{title}</div>
          </Typography>
        )}
        {description && (
          <Typography variant="p" asChild>
            <div className="text-muted-foreground">{description}</div>
          </Typography>
        )}
      </div>
    </div>
  );
}

export { Alert };
export type { AlertProps };
