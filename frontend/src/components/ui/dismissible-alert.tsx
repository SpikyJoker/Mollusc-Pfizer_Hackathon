import * as React from "react";
import { Alert } from "./alert";
import { cn } from "@/lib/utils";
import { VariantProps, cva } from "class-variance-authority";

// Interface for the DismissibleAlert component
interface DismissibleAlertProps extends React.ComponentProps<typeof Alert> {
  onClose: () => void;
}

export const DismissibleAlert: React.FC<DismissibleAlertProps> = ({
  children,
  className,
  onClose,
  ...props
}) => {
  return (
    <div className="relative">
      <Alert className={cn("pr-10", className)} {...props}>
        {children}
      </Alert>
      <button
        onClick={onClose}
        className="absolute top-1 right-1 p-2 rounded-md hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
        aria-label="Close"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </div>
  );
};