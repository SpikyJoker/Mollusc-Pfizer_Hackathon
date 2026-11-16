import React, { useEffect, useRef } from "react";
import { Typography } from "./ui/typography";

const DocumentFilter: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);

  return (
    <section
      id="document-filter"
      ref={containerRef}
      className="relative flex flex-col items-center justify-start w-full min-h-[400px] bg-gray-100 dark:bg-background-lighter p-8"
    >
      <Typography variant={"h2"} className="mt-4! mr-auto">
        Start a round of filtering
      </Typography>
    </section>
  );
};

export default DocumentFilter;
