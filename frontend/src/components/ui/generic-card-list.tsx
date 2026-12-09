import React from "react";
import { Typography } from "./typography";
import { Button } from "./button";
import { Input } from "./input";

interface GenericCardListProps<T> {
  items: T[];
  title: string;
  onCreateNew: () => void;
  onItemClick: (item: T) => void;
  createButtonText: string;
  renderItem: (item: T) => React.ReactNode;
  searchPlaceholder?: string;
  onSearchChange?: (value: string) => void;
  searchValue?: string;
  filterComponent?: React.ReactNode;
  emptyMessage?: string;
  maxDisplay?: number;
  loadMoreText?: string;
  showLoadMore?: boolean;
  onLoadMore?: () => void;
}

function GenericCardList<T>({
  items,
  title,
  onCreateNew,
  onItemClick,
  createButtonText,
  renderItem,
  searchPlaceholder = "Search...",
  onSearchChange,
  searchValue = "",
  filterComponent,
  emptyMessage = "No items found.",
  maxDisplay = Infinity,
  loadMoreText = "Load More",
  showLoadMore = false,
  onLoadMore,
}: GenericCardListProps<T>) {
  return (
    <div className="space-y-4 w-full">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
        <Typography variant="h5">{title}</Typography>
        {onSearchChange && (
          <Input
            type="text"
            placeholder={searchPlaceholder}
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            className="max-w-full sm:max-w-xs w-full"
          />
        )}
      </div>

      {filterComponent}

      <div className="grid gap-3">
        {/* Create New Item Box */}
        <div
          className="border-dashed border-2 border-gray-300 rounded-lg p-3 cursor-pointer hover:border-primary-2 transition-all duration-200 flex items-center justify-center"
          onClick={onCreateNew}
        >
          <div className="flex flex-col items-center gap-2">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-6 w-6 text-gray-500"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 6v6m0 0v6m0-6h6m-6 0H6"
              />
            </svg>
            <Typography variant="h6" className="text-center text-gray-600">
              {createButtonText}
            </Typography>
          </div>
        </div>

        {/* Display Items */}
        {items.length === 0 ? (
          <div className="text-center py-4">
            <Typography variant="h5">{emptyMessage}</Typography>
          </div>
        ) : (
          items.slice(0, maxDisplay).map((item, index) => (
            <div
              key={index}
              className="border rounded-lg p-3 cursor-pointer hover:border-primary-2 transition-all duration-200"
              onClick={() => onItemClick(item)}
            >
              {renderItem(item)}
            </div>
          ))
        )}
      </div>

      {/* Load More Button */}
      {showLoadMore && onLoadMore && (
        <div className="text-center mt-4">
          <Button
            variant="outline"
            onClick={onLoadMore}
            className="w-full sm:w-auto"
          >
            {loadMoreText}
          </Button>
        </div>
      )}
    </div>
  );
}

export { GenericCardList };
