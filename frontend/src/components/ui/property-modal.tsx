import * as React from "react";
import { useState } from "react";
import { Modal, ModalFooter, ModalCloseButton, ModalSubmitButton } from "./modal";
import { Input } from "./input";
import { Alert } from "./alert";
import { Typography } from "./typography";
import { Property, RoofProfile } from "@/types/property";

interface PropertyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (property: Partial<Property>) => void;
  isSubmitting?: boolean;
  initialProperty?: Partial<Property>;
  submitError?: string;
}

export const PropertyModal: React.FC<PropertyModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  isSubmitting = false,
  initialProperty,
  submitError
}) => {
  const [property, setProperty] = useState<Partial<Property>>(
    initialProperty || {
      address_line1: "",
      address_line2: "",
      city: "",
      postcode: "",
      property_type: "House",
      roof_size: undefined,
      roof_profile: undefined
    }
  );

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setProperty(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setProperty(prev => ({
      ...prev,
      [name]: value === "" ? undefined : Number(value)
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(property);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialProperty ? "Edit Property" : "Add New Property"}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {submitError && (
          <Alert variant="error" className="mb-4">
            {submitError}
          </Alert>
        )}
        
        <div>
          <label htmlFor="address_line1" className="block text-sm font-medium text-gray-700 mb-1">
            Address Line 1 *
          </label>
          <Input
            id="address_line1"
            name="address_line1"
            value={property.address_line1}
            onChange={handleChange}
            placeholder="123 Main St"
            className="w-full"
            required
          />
        </div>
        
        <div>
          <label htmlFor="address_line2" className="block text-sm font-medium text-gray-700 mb-1">
            Address Line 2
          </label>
          <Input
            id="address_line2"
            name="address_line2"
            value={property.address_line2 || ""}
            onChange={handleChange}
            placeholder="Apartment 4B"
            className="w-full"
          />
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="city" className="block text-sm font-medium text-gray-700 mb-1">
              City *
            </label>
            <Input
              id="city"
              name="city"
              value={property.city || ""}
              onChange={handleChange}
              placeholder="London"
              className="w-full"
              required
            />
          </div>
          
          <div>
            <label htmlFor="postcode" className="block text-sm font-medium text-gray-700 mb-1">
              Postcode *
            </label>
            <Input
              id="postcode"
              name="postcode"
              value={property.postcode || ""}
              onChange={handleChange}
              placeholder="SW1A 1AA"
              className="w-full"
              required
            />
          </div>
        </div>
        
        <div>
          <label htmlFor="property_type" className="block text-sm font-medium text-gray-700 mb-1">
            Property Type *
          </label>
          <select
            id="property_type"
            name="property_type"
            value={property.property_type || ""}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-2 focus:border-primary-2"
            required
          >
            <option value="House">House</option>
            <option value="Bungalow">Bungalow</option>
            <option value="Flat">Flat</option>
            <option value="Maisonette">Maisonette</option>
            <option value="Commercial">Commercial</option>
            <option value="Farm">Farm</option>
            <option value="Ground Mount">Ground Mount</option>
          </select>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="roof_size" className="block text-sm font-medium text-gray-700 mb-1">
              Roof Size (m²)
            </label>
            <Input
              id="roof_size"
              name="roof_size"
              type="number"
              min={0}
              value={property.roof_size === undefined ? "" : property.roof_size}
              onChange={handleNumberChange}
              placeholder="100"
              className="w-full"
            />
          </div>
          
          <div>
            <label htmlFor="roof_profile" className="block text-sm font-medium text-gray-700 mb-1">
              Roof Profile
            </label>
            <select
              id="roof_profile"
              name="roof_profile"
              value={property.roof_profile || ""}
              onChange={handleChange}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-2 focus:border-primary-2"
            >
              <option value="">Select a profile</option>
              {Object.values(RoofProfile).map(profile => (
                <option key={profile} value={profile}>{profile}</option>
              ))}
            </select>
          </div>
        </div>

        <ModalFooter>
          <ModalCloseButton onClick={onClose} disabled={isSubmitting}>
            Cancel
          </ModalCloseButton>
          <ModalSubmitButton isLoading={isSubmitting}>
            {initialProperty ? "Update Property" : "Add Property"}
          </ModalSubmitButton>
        </ModalFooter>
      </form>
    </Modal>
  );
};