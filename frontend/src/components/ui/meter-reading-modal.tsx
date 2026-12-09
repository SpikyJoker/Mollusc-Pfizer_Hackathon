import { Typography } from "@/components/ui/typography";
import * as React from "react";
import { useState } from "react";
import {
  Modal,
  ModalFooter,
  ModalCloseButton,
  ModalSubmitButton,
} from "./modal";
import { Input } from "./input";
import { Alert } from "./alert";

export interface MeterReading {
  id?: string;
  date: Date;
  reading: number;
}

interface MeterReadingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (reading: MeterReading) => void;
  isSubmitting?: boolean;
  initialReading?: MeterReading;
  propertyId?: string | number;
}

export const MeterReadingModal: React.FC<MeterReadingModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  isSubmitting = false,
  initialReading,
}) => {
  const [date, setDate] = useState<string>(
    initialReading
      ? new Date(initialReading.date).toISOString().split("T")[0]
      : new Date().toISOString().split("T")[0],
  );

  const [time, setTime] = useState<string>(
    initialReading
      ? new Date(initialReading.date).toTimeString().slice(0, 5)
      : new Date().toTimeString().slice(0, 5),
  );

  const [reading, setReading] = useState<string>(
    initialReading ? initialReading.reading.toString() : "",
  );

  const [error, setError] = useState<string>("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Validate input
    if (!date) {
      setError("Please select a date for the reading.");
      return;
    }

    const readingValue = parseFloat(reading);
    if (isNaN(readingValue) || readingValue < 0) {
      setError("Please enter a valid positive number for the reading.");
      return;
    }

    // Create datetime from date and optional time
    const dateTime = new Date(`${date}T${time || "00:00"}`);

    // Submit the reading
    onSubmit({
      id: initialReading?.id,
      date: dateTime,
      reading: readingValue,
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialReading ? "Edit Meter Reading" : "Add Meter Reading"}
      size="md"
    >
      <form onSubmit={handleSubmit}>
        {error && (
          <Alert
            variant="error"
            className="mb-4 text-xs sm:text-sm"
            title="Error"
            description={error}
          />
        )}

        <div className="space-y-4">
          <div>
            <Typography variant="h4" asChild>
              <label
                htmlFor="reading-date"
                className="block text-gray-700 mb-1"
              >
                Date*
              </label>
            </Typography>
            <Input
              id="reading-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full"
              required
            />
          </div>

          <div>
            <Typography variant="h4" asChild>
              <label
                htmlFor="reading-time"
                className="block text-gray-700 mb-1"
              >
                Time (optional)
              </label>
            </Typography>
            <Input
              id="reading-time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full"
            />
          </div>

          <div>
            <Typography variant="h4" asChild>
              <label
                htmlFor="meter-reading"
                className="block text-gray-700 mb-1"
              >
                Cumulative kWh Reading*
              </label>
            </Typography>
            <Input
              id="meter-reading"
              type="number"
              value={reading}
              onChange={(e) => setReading(e.target.value)}
              placeholder="e.g. 12345.6"
              className="w-full"
              step="0.01"
              min="0"
              required
            />
          </div>
        </div>

        <ModalFooter>
          <ModalCloseButton onClick={onClose} disabled={isSubmitting} />
          <ModalSubmitButton isLoading={isSubmitting} disabled={isSubmitting}>
            {initialReading ? "Update Reading" : "Add Reading"}
          </ModalSubmitButton>
        </ModalFooter>
      </form>
    </Modal>
  );
};
