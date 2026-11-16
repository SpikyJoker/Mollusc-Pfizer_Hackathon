import * as React from "react";
import { useState, useEffect } from "react";
import { Modal, ModalFooter, ModalCloseButton, ModalSubmitButton } from "./modal";
import { Input } from "./input";
import { Alert } from "./alert";
import { Typography } from "./typography";
import { Button } from "./button";
import { NewsletterSubscription, SubscriptionStatus } from "@/types/newsletter-subscription";

// Mock tags data - in a real app would come from API
interface Tag {
  tag_id: number;
  name: string;
}

const MOCK_TAGS: Tag[] = [
  { tag_id: 1, name: "Solar News" },
  { tag_id: 2, name: "Energy Efficiency" },
  { tag_id: 3, name: "Green Technology" },
  { tag_id: 4, name: "Sustainability" },
  { tag_id: 5, name: "Home Energy" },
  { tag_id: 6, name: "Battery Storage" },
  { tag_id: 7, name: "Electric Vehicles" },
  { tag_id: 8, name: "Industry Updates" }
];

interface NewsletterSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (settings: NewsletterSettings) => void;
  initialSettings?: Partial<NewsletterSettings>;
  isNewSubscription?: boolean;
  email?: string;
  onUnsubscribe?: () => void;
  isSubmitting?: boolean;
  errorMessage?: string;
  successMessage?: string;
}

export interface NewsletterSettings {
  email: string;
  frequency: "weekly" | "fortnightly" | "monthly";
  excludedTags: number[];
}

export const NewsletterSettingsModal: React.FC<NewsletterSettingsModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  initialSettings,
  isNewSubscription = false,
  email = "",
  onUnsubscribe,
  isSubmitting = false,
  errorMessage,
  successMessage
}) => {
  const [settings, setSettings] = useState<NewsletterSettings>({
    email: email || initialSettings?.email || "",
    frequency: initialSettings?.frequency || "fortnightly",
    excludedTags: initialSettings?.excludedTags || []
  });
  
  const [showUnsubscribeConfirm, setShowUnsubscribeConfirm] = useState<boolean>(false);
  const [allTagsSelected, setAllTagsSelected] = useState<boolean>(true);

  useEffect(() => {
    // Check if all tags are selected initially
    setAllTagsSelected(settings.excludedTags.length === 0);
  }, [settings.excludedTags]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setSettings(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleTagToggle = (tagId: number) => {
    setSettings(prev => {
      const newExcludedTags = prev.excludedTags.includes(tagId)
        ? prev.excludedTags.filter(id => id !== tagId)
        : [...prev.excludedTags, tagId];
        
      return {
        ...prev,
        excludedTags: newExcludedTags
      };
    });
  };

  const selectAllTags = () => {
    setSettings(prev => ({
      ...prev,
      excludedTags: []
    }));
    setAllTagsSelected(true);
  };

  const deselectAllTags = () => {
    setSettings(prev => ({
      ...prev,
      excludedTags: MOCK_TAGS.map(tag => tag.tag_id)
    }));
    setAllTagsSelected(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(settings);
  };

  const getTagButtonClass = (tagId: number) => {
    return settings.excludedTags.includes(tagId)
      ? "bg-gray-200 text-gray-600"
      : "bg-primary-2 text-white";
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isNewSubscription ? "Newsletter Subscription" : "Newsletter Settings"}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMessage && (
          <Alert variant="error" className="mb-4">
            {errorMessage}
          </Alert>
        )}
        
        {successMessage && (
          <Alert variant="success" className="mb-4">
            {successMessage}
          </Alert>
        )}

        {isNewSubscription && (
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
              Email Address *
            </label>
            <Input
              id="email"
              name="email"
              type="email"
              value={settings.email}
              onChange={handleChange}
              placeholder="your@email.com"
              className="w-full"
              required
            />
          </div>
        )}

        <div>
          <Typography variant="h6" className="mb-3">Newsletter Frequency</Typography>
          <div className="space-y-2">
            <div className="flex items-center">
              <input
                type="radio"
                id="weekly"
                name="frequency"
                value="weekly"
                checked={settings.frequency === "weekly"}
                onChange={handleChange}
                className="h-4 w-4 text-primary-2 focus:ring-primary-2 border-gray-300 mr-2"
              />
              <label htmlFor="weekly">Weekly - Receive updates every week</label>
            </div>
            
            <div className="flex items-center">
              <input
                type="radio"
                id="fortnightly"
                name="frequency"
                value="fortnightly"
                checked={settings.frequency === "fortnightly"}
                onChange={handleChange}
                className="h-4 w-4 text-primary-2 focus:ring-primary-2 border-gray-300 mr-2"
              />
              <label htmlFor="fortnightly">Fortnightly - Receive updates every two weeks</label>
            </div>
            
            <div className="flex items-center">
              <input
                type="radio"
                id="monthly"
                name="frequency"
                value="monthly"
                checked={settings.frequency === "monthly"}
                onChange={handleChange}
                className="h-4 w-4 text-primary-2 focus:ring-primary-2 border-gray-300 mr-2"
              />
              <label htmlFor="monthly">Monthly - Receive updates once a month</label>
            </div>
          </div>
        </div>

        <div>
          <div className="flex justify-between items-center mb-3">
            <Typography variant="h6">Newsletter Content</Typography>
            <div className="flex gap-2">
              <Button 
                variant="outline"
                size="sm"
                type="button"
                onClick={selectAllTags}
                disabled={allTagsSelected}
                className="text-xs py-1"
              >
                Select All
              </Button>
              <Button 
                variant="outline"
                size="sm"
                type="button"
                onClick={deselectAllTags}
                disabled={settings.excludedTags.length === MOCK_TAGS.length}
                className="text-xs py-1"
              >
                Deselect All
              </Button>
            </div>
          </div>
          
          <Typography variant="smallText" className="text-gray-600 mb-3">
            Choose the topics you're interested in. Unselected topics won't appear in your newsletters.
          </Typography>
          
          <div className="flex flex-wrap gap-2">
            {MOCK_TAGS.map(tag => (
              <button
                key={tag.tag_id}
                type="button"
                onClick={() => handleTagToggle(tag.tag_id)}
                className={`px-3 py-1 rounded-full text-sm transition-colors ${getTagButtonClass(tag.tag_id)}`}
              >
                {tag.name}
                {settings.excludedTags.includes(tag.tag_id) ? ' ✕' : ' ✓'}
              </button>
            ))}
          </div>
        </div>

        {!isNewSubscription && !showUnsubscribeConfirm && onUnsubscribe && (
          <div className="pt-2 border-t">
            <Button 
              variant="destructive"
              type="button"
              onClick={() => setShowUnsubscribeConfirm(true)}
            >
              Unsubscribe from Newsletter
            </Button>
          </div>
        )}
        
        {showUnsubscribeConfirm && onUnsubscribe && (
          <Alert
            variant="warning"
            className="mb-4"
            title="Confirm Unsubscription"
            description="Are you sure you want to unsubscribe? You will no longer receive any newsletter updates."
          >
            <div className="flex justify-end gap-2 mt-4">
              <Button 
                variant="outline" 
                type="button"
                onClick={() => setShowUnsubscribeConfirm(false)}
              >
                Cancel
              </Button>
              <Button 
                variant="destructive" 
                type="button"
                onClick={onUnsubscribe}
              >
                Unsubscribe
              </Button>
            </div>
          </Alert>
        )}

        <ModalFooter>
          <ModalCloseButton onClick={onClose} disabled={isSubmitting}>
            Cancel
          </ModalCloseButton>
          <ModalSubmitButton isLoading={isSubmitting}>
            {isNewSubscription ? "Subscribe" : "Save Changes"}
          </ModalSubmitButton>
        </ModalFooter>
      </form>
    </Modal>
  );
};