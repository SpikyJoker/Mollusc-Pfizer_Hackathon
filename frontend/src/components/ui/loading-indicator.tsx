import React from "react";
import {cn} from "@/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";

export interface SpinnerProps{
    className?: string;
}

const LoadingSpinner: React.FC<SpinnerProps> = ({ className }) => {
  return (
    <div className={cn("flex justify-center items-center h-8 w-8", className)}>
      <svg
        className="animate-spin h-full w-full text-accent"
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
      >
        <circle
          className="opacity-25"
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="4"
        ></circle>
        <path
          className="opacity-75"
          fill="currentColor"
          d="M6 12a6 6 0 016-6v6H6z"
        ></path>
      </svg>
    </div>
  );
};

export default LoadingSpinner;