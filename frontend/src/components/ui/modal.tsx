import * as React from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Typography } from "@/components/ui/typography";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
  showCloseButton?: boolean;
  size?: "sm" | "md" | "lg" | "xl";
}

const Modal = React.forwardRef<HTMLDivElement, ModalProps>(
  (
    {
      isOpen,
      onClose,
      title,
      children,
      className,
      contentClassName,
      showCloseButton = true,
      size = "md",
    },
    ref,
  ) => {
    const sizeClassMap = {
      sm: "max-w-sm",
      md: "max-w-md",
      lg: "max-w-lg",
      xl: "max-w-2xl",
    };

    if (!isOpen) return null;

    return (
      <div
        className="fixed inset-0 bg-black/50 flex items-center justify-center z-[100] p-2"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          ref={ref}
          className={cn(
            "bg-white dark:bg-background rounded-lg shadow-lg w-full max-h-[90vh] overflow-y-auto",
            sizeClassMap[size],
            className,
          )}
          onClick={(e) => e.stopPropagation()}
        >
          <div className={cn("p-3 sm:p-6", contentClassName)}>
            <div className="flex justify-between items-center mb-4">
              <Typography variant="h4" className="">
                {title}
              </Typography>
              {showCloseButton && (
                <button
                  type="button"
                  onClick={onClose}
                  className="text-gray-500 hover:text-gray-700"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-5 w-5 sm:h-6 sm:w-6"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              )}
            </div>
            {children}
          </div>
        </div>
      </div>
    );
  },
);

Modal.displayName = "Modal";

const ModalFooter: React.FC<{
  className?: string;
  children: React.ReactNode;
}> = ({ className, children }) => {
  return (
    <div className={cn("mt-6 flex justify-end gap-2", className)}>
      {children}
    </div>
  );
};

const ModalCloseButton: React.FC<{
  onClick: () => void;
  className?: string;
  disabled?: boolean;
  children?: React.ReactNode;
}> = ({ onClick, className, disabled, children = "Cancel" }) => {
  return (
    <Button
      type="button"
      variant="outline"
      onClick={onClick}
      className={cn(
        "text-xs sm:text-sm py-1 px-2 sm:py-2 sm:px-3 h-auto",
        className,
      )}
      disabled={disabled}
    >
      {children}
    </Button>
  );
};

const ModalSubmitButton: React.FC<{
  onClick?: () => void;
  className?: string;
  disabled?: boolean;
  children?: React.ReactNode;
  isLoading?: boolean;
}> = ({ onClick, className, disabled, children = "Submit", isLoading }) => {
  return (
    <Button
      type="submit"
      variant="default"
      onClick={onClick}
      className={cn(
        "text-xs sm:text-sm py-1 px-2 sm:py-2 sm:px-3 h-auto",
        className,
      )}
      disabled={disabled || isLoading}
    >
      {isLoading ? "Submitting..." : children}
    </Button>
  );
};

export { Modal, ModalFooter, ModalCloseButton, ModalSubmitButton };
