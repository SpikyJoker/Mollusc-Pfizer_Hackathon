import * as React from "react";
import { useState } from "react";
import { Modal, ModalFooter, ModalCloseButton, ModalSubmitButton } from "./modal";
import { Input } from "./input";
import { Alert } from "./alert";
import { Typography } from "./typography";
import { Button } from "./button";
import { Installation } from "@/types/installation";
import { Consultation } from "@/types/consultation";

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  booking: Installation | Consultation;
  bookingType: 'installation' | 'consultation';
  onSaveNotes: (notes: string) => void;
  onRequestReschedule: () => void;
  isSaving?: boolean;
  errorMessage?: string;
}

export const BookingModal: React.FC<BookingModalProps> = ({
  isOpen,
  onClose,
  booking,
  bookingType,
  onSaveNotes,
  onRequestReschedule,
  isSaving = false,
  errorMessage
}) => {
  const [customerNotes, setCustomerNotes] = useState<string>(
    (booking as any).customer_notes || ""
  );
  const [isEditing, setIsEditing] = useState<boolean>(false);

  const handleSaveNotes = () => {
    onSaveNotes(customerNotes);
    setIsEditing(false);
  };

  const formatDate = (dateStr: string): string => {
    const options: Intl.DateTimeFormatOptions = {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric'
    };
    return new Date(dateStr).toLocaleDateString(undefined, options);
  };

  const getStatusClass = (status: string): string => {
    switch (status) {
      case 'scheduled':
        return 'bg-blue-100 text-blue-800';
      case 'in_progress':
        return 'bg-yellow-100 text-yellow-800';
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'cancelled':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };
  
  const getStatusLabel = (status: string): string => {
    return status.charAt(0).toUpperCase() + 
           status.slice(1).replace(/_/g, ' ');
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`${bookingType === 'installation' ? 'Installation' : 'Consultation'} Details`}
      size="lg"
    >
      <div className="space-y-6">
        {errorMessage && (
          <Alert variant="error" className="mb-4">
            {errorMessage}
          </Alert>
        )}

        <div className="border rounded-lg p-4 bg-background-darker">
          <div className="grid gap-2">
            <div className="flex justify-between border-b pb-2 items-center">
              <Typography variant="h5" className="font-semibold">Status:</Typography>
              <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusClass(booking.status)}`}>
                {getStatusLabel(booking.status)}
              </span>
            </div>
            
            <div className="flex justify-between border-b pb-2 flex-col sm:flex-row">
              <Typography variant="p" className="font-semibold">Scheduled Date:</Typography>
              <Typography variant="p">
                {bookingType === 'installation' 
                  ? formatDate((booking as Installation).installation_date)
                  : formatDate((booking as Consultation).consultation_date)
                }
              </Typography>
            </div>
            
            {(booking as Installation).completion_date && (
              <div className="flex justify-between border-b pb-2 flex-col sm:flex-row">
                <Typography variant="p" className="font-semibold">Completion Date:</Typography>
                <Typography variant="p">
                  {formatDate((booking as Installation).completion_date!)}
                </Typography>
              </div>
            )}
            
            <div className="flex justify-between border-b pb-2 flex-col sm:flex-row">
              <Typography variant="p" className="font-semibold">Booking Created:</Typography>
              <Typography variant="p">{formatDate(booking.created_at)}</Typography>
            </div>
          </div>
        </div>
        
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <Typography variant="h5" className="mb-2">Customer Notes</Typography>
            {!isEditing && (
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => setIsEditing(true)}
                className="text-xs"
              >
                Edit Notes
              </Button>
            )}
          </div>
          
          {isEditing ? (
            <div className="space-y-3">
              <textarea
                value={customerNotes}
                onChange={(e) => setCustomerNotes(e.target.value)}
                className="w-full min-h-[100px] border rounded-md p-2 focus:outline-none focus:ring-2 focus:ring-primary-2"
                placeholder="Add any notes or special requirements for this booking..."
              />
              
              <div className="flex justify-end gap-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => {
                    setCustomerNotes((booking as any).customer_notes || "");
                    setIsEditing(false);
                  }}
                  disabled={isSaving}
                  className="text-xs"
                >
                  Cancel
                </Button>
                <Button 
                  variant="default"
                  size="sm" 
                  onClick={handleSaveNotes}
                  disabled={isSaving}
                  className="text-xs"
                >
                  {isSaving ? 'Saving...' : 'Save Notes'}
                </Button>
              </div>
            </div>
          ) : (
            <div className="border rounded-md p-3 bg-gray-50 min-h-[60px]">
              {customerNotes ? (
                <Typography variant="p">{customerNotes}</Typography>
              ) : (
                <Typography variant="p" className="text-gray-500 italic">No customer notes added yet.</Typography>
              )}
            </div>
          )}
        </div>
        
        {booking.status === 'scheduled' && (
          <div className="border-t pt-4">
            <Typography variant="h5" className="mb-3">Need to make changes?</Typography>
            <Button 
              variant="default" 
              onClick={onRequestReschedule}
              className="w-full sm:w-auto"
            >
              Request Reschedule
            </Button>
            <Typography variant="smallText" className="mt-2 text-gray-500">
              This will create a support ticket with our team to help reschedule your appointment.
            </Typography>
          </div>
        )}
      </div>

      <ModalFooter>
        <ModalCloseButton onClick={onClose}>
          Close
        </ModalCloseButton>
      </ModalFooter>
    </Modal>
  );
};