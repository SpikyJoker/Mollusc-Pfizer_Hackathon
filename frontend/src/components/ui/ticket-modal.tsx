import * as React from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Typography } from "@/components/ui/typography";
import { CustomerTicket, TicketStatus, TicketCategory, TicketPriority } from "@/types/customer-ticket";
import { Alert } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Modal, ModalFooter, ModalCloseButton, ModalSubmitButton } from "@/components/ui/modal";

// Base TicketModal component
interface TicketModalProps {
  isOpen: boolean;
  onClose: () => void;
  className?: string;
}

// View Ticket Modal
interface ViewTicketModalProps extends TicketModalProps {
  ticket: CustomerTicket;
  onResolve?: () => void;
  onCancel?: () => void;
  showResolveConfirmation?: boolean;
  onConfirmResolve?: () => void;
  onCancelResolve?: () => void;
}

const ViewTicketModal: React.FC<ViewTicketModalProps> = ({
  isOpen,
  onClose,
  ticket,
  onResolve,
  showResolveConfirmation,
  onConfirmResolve,
  onCancelResolve,
  className,
}) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Ticket #${ticket.ticket_id}`}
      size="xl"
      className={className}
    >
      <div className="space-y-3 sm:space-y-4">
        <div>
          <Typography variant="h3" className="text-base sm:text-xl break-words">
            {ticket.subject}
          </Typography>
          <div className="flex flex-wrap items-center mt-2 gap-2 sm:space-x-3">
            <span
              className={`px-2 sm:px-3 py-1 rounded-full text-xs font-medium ${
                ticket.status === "open"
                  ? "bg-blue-100 text-blue-800"
                  : ticket.status === "in_progress"
                  ? "bg-yellow-100 text-yellow-800"
                  : ticket.status === "resolved"
                  ? "bg-green-100 text-green-800"
                  : "bg-gray-100 text-gray-800"
              }`}
            >
              {ticket.status === "in_progress"
                ? "In Progress"
                : ticket.status.charAt(0).toUpperCase() +
                  ticket.status.slice(1)}
            </span>
            <span className="text-xs sm:text-sm text-gray-500">
              {ticket.category}
            </span>
            <span className="text-xs sm:text-sm text-gray-500">
              Priority:{" "}
              {ticket.priority.charAt(0).toUpperCase() +
                ticket.priority.slice(1)}
            </span>
          </div>
        </div>

        <div className="border-t pt-3 sm:pt-4">
          <Typography variant="h6" className="mb-1 sm:mb-2 text-sm sm:text-base">
            Description
          </Typography>
          <Typography variant="p" className="whitespace-pre-wrap text-xs sm:text-sm">
            {ticket.description}
          </Typography>
        </div>

        <div className="border-t pt-3 sm:pt-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-4">
            <div>
              <Typography variant="smallText" className="text-gray-500 text-xs">
                Created
              </Typography>
              <Typography variant="p" className="text-xs sm:text-sm">
                {new Date(ticket.created_at).toLocaleString()}
              </Typography>
            </div>
            <div>
              <Typography variant="smallText" className="text-gray-500 text-xs">
                Last Updated
              </Typography>
              <Typography variant="p" className="text-xs sm:text-sm">
                {new Date(ticket.updated_at).toLocaleString()}
              </Typography>
            </div>
            {ticket.resolved_at && (
              <div>
                <Typography variant="smallText" className="text-gray-500 text-xs">
                  Resolved
                </Typography>
                <Typography variant="p" className="text-xs sm:text-sm">
                  {new Date(ticket.resolved_at).toLocaleString()}
                </Typography>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="mt-4 sm:mt-6 pt-2 sm:pt-4 border-t flex flex-col gap-3 sm:gap-4">
        {showResolveConfirmation && (
          <>
            <Alert
              variant="warning"
              className="mb-2 sm:mb-4 text-xs sm:text-sm"
              title="Confirm Ticket Resolution"
              description={`Are you sure you want to mark ticket #${ticket.ticket_id} as resolved? This action cannot be undone.`}
            />
            <div className="flex justify-end gap-2 mt-2 sm:mt-4">
              <Button
                variant="outline"
                onClick={onCancelResolve}
                className="text-xs sm:text-sm py-1 px-2 sm:py-2 sm:px-3 h-auto"
              >
                Cancel
              </Button>
              <Button
                variant="default"
                onClick={onConfirmResolve}
                className="text-xs sm:text-sm py-1 px-2 sm:py-2 sm:px-3 h-auto"
              >
                Confirm
              </Button>
            </div>
          </>
        )}

        <div className="flex justify-end gap-2">
          {!showResolveConfirmation && (
            <Button
              variant="outline"
              onClick={onClose}
              className="text-xs sm:text-sm py-1 px-2 sm:py-2 sm:px-3 h-auto"
            >
              Close
            </Button>
          )}
          {ticket.status !== "closed" && ticket.status !== "resolved" && !showResolveConfirmation && (
            <Button
              variant="default"
              onClick={onResolve}
              className="text-xs sm:text-sm py-1 px-2 sm:py-2 sm:px-3 h-auto"
            >
              {ticket.status === "open" ? "Mark In Progress" : "Mark Resolved"}
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
};

// Create Ticket Modal
interface CreateTicketModalProps extends TicketModalProps {
  onSubmit: (e: React.FormEvent) => void;
  ticketData: {
    category: TicketCategory;
    subject: string;
    description: string;
    priority: TicketPriority;
  };
  onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void;
  isSubmitting?: boolean;
  submitError?: string;
  submitSuccess?: string;
}

const CreateTicketModal: React.FC<CreateTicketModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  ticketData,
  onChange,
  isSubmitting,
  submitError,
  submitSuccess,
  className,
}) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create New Support Ticket"
      size="md"
      className={className}
    >
      <form onSubmit={onSubmit}>
        {submitError && (
          <Alert
            variant="error"
            className="mb-4 text-xs sm:text-sm"
            title="Error"
            description={submitError}
          />
        )}
        
        {submitSuccess && (
          <Alert
            variant="success"
            className="mb-4 text-xs sm:text-sm"
            title="Success"
            description={submitSuccess}
          />
        )}

        <div className="space-y-4">
          <div>
            <label htmlFor="subject" className="block text-sm font-medium text-gray-700 mb-1">
              Subject *
            </label>
            <Input
              id="subject"
              name="subject"
              value={ticketData.subject}
              onChange={onChange}
              placeholder="Brief summary of your issue"
              className="w-full"
              required
            />
          </div>

          <div>
            <label htmlFor="category" className="block text-sm font-medium text-gray-700 mb-1">
              Category
            </label>
            <select
              id="category"
              name="category"
              value={ticketData.category}
              onChange={onChange}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-2 focus:border-primary-2"
            >
              {Object.values(TicketCategory).map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="priority" className="block text-sm font-medium text-gray-700 mb-1">
              Priority
            </label>
            <select
              id="priority"
              name="priority"
              value={ticketData.priority}
              onChange={onChange}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-2 focus:border-primary-2"
            >
              {Object.values(TicketPriority).map((priority) => (
                <option key={priority} value={priority}>
                  {priority.charAt(0).toUpperCase() + priority.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-1">
              Description *
            </label>
            <textarea
              id="description"
              name="description"
              value={ticketData.description}
              onChange={onChange}
              placeholder="Please provide details about your issue"
              rows={5}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-2 focus:border-primary-2"
              required
            ></textarea>
          </div>
        </div>

        <ModalFooter>
          <ModalCloseButton onClick={onClose} disabled={isSubmitting}>
            Cancel
          </ModalCloseButton>
          <ModalSubmitButton isLoading={isSubmitting}>Submit Ticket</ModalSubmitButton>
        </ModalFooter>
      </form>
    </Modal>
  );
};

export { ViewTicketModal, CreateTicketModal };