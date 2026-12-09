import React from "react";
import { Typography } from "@/components/ui/typography";

interface ErrorMessageProps {
  message: string;
  title?: string;
  linkText?: string;
  linkHref?: string;
  className?: string;
  titleClassName?: string;
  messageClassName?: string;
  linkClassName?: string;
}

const ErrorMessage: React.FC<ErrorMessageProps> = ({
  message,
  title = "Error:",
  linkText = "Contact support.",
  linkHref = "/contact",
  className = "",
  titleClassName = "",
  messageClassName = "",
  linkClassName = "text-blue-500 hover:underline",
}) => {
  return (
    <div className={className}>
      <Typography variant="h2" className={titleClassName}>
        {title} {message}
      </Typography>
      {linkText && linkHref && (
        <Typography variant="h4" className={messageClassName}>
          <a href={linkHref} className={linkClassName}>
            {" "}
            {linkText}
          </a>
        </Typography>
      )}
    </div>
  );
};

export default ErrorMessage;
