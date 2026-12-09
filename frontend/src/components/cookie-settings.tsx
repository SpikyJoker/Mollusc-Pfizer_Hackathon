import React, { useState, useEffect } from "react";
import { Button } from "./ui/button";
import { Switch } from "./ui/switch";
import { Typography } from "./ui/typography";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "./ui/card";
import {
  CookieCategory,
  getConsent,
  saveConsent,
  cleanupRejectedCookies,
} from "@/lib/cookie-service";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "./ui/accordion";

interface CookieSettingsProps {
  /**
   * Display as compact version (for embedding in other pages)
   */
  compact?: boolean;

  /**
   * Callback fired when settings are saved
   */
  onSettingsSaved?: () => void;
}

/**
 * Reusable component for managing cookie settings
 * Can be used in the user account page or other settings areas
 */
const CookieSettings: React.FC<CookieSettingsProps> = ({
  compact = false,
  onSettingsSaved,
}) => {
  const [consent, setConsent] = useState(() => getConsent());
  const [saved, setSaved] = useState(false);

  // Reset saved status after a delay
  useEffect(() => {
    if (saved) {
      const timer = setTimeout(() => setSaved(false), 3000);
      return () => clearTimeout(timer);
    }
  }, [saved]);

  const handleAcceptAll = () => {
    const fullConsent = {
      essential: true,
      functional: true,
      analytics: true,
      marketing: true,
      personalization: true,
    };

    saveConsent(fullConsent);
    setConsent(getConsent());
    setSaved(true);

    if (onSettingsSaved) {
      onSettingsSaved();
    }
  };

  const handleDeclineAll = () => {
    const minimalConsent = {
      essential: true,
      functional: false,
      analytics: false,
      marketing: false,
      personalization: false,
    };

    saveConsent(minimalConsent);
    setConsent(getConsent());
    setSaved(true);

    // Remove cookies that are no longer allowed
    cleanupRejectedCookies();

    if (onSettingsSaved) {
      onSettingsSaved();
    }
  };

  const handleSavePreferences = () => {
    saveConsent(consent);
    setSaved(true);

    // Remove cookies that are no longer allowed
    cleanupRejectedCookies();

    if (onSettingsSaved) {
      onSettingsSaved();
    }
  };

  const toggleCategory = (category: keyof typeof CookieCategory) => {
    setConsent((prevState) => ({
      ...prevState,
      [category.toLowerCase()]:
        !prevState[category.toLowerCase() as keyof typeof prevState],
    }));
  };

  if (compact) {
    return (
      <Card className="text-accent w-fit">
        <CardHeader className="text-accent">
          <CardTitle>Cookie Preferences</CardTitle>
          <CardDescription>
            Manage which cookies you allow us to use
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-accent">
          <div className="flex justify-between items-center ">
            <div>
              <Typography variant="h6">Essential</Typography>
              <Typography variant="h4" className="text-muted-foreground">
                Required for site functionality
              </Typography>
            </div>
            <Switch checked disabled />
          </div>

          <div className="flex justify-between items-center">
            <div>
              <Typography variant="h6">Functional</Typography>
              <Typography variant="h4" className="text-muted-foreground">
                Remembers your preferences
              </Typography>
            </div>
            <Switch
              checked={consent.functional}
              onCheckedChange={() => toggleCategory("FUNCTIONAL")}
            />
          </div>

          <div className="flex justify-between items-center">
            <div>
              <Typography variant="h6">Analytics</Typography>
              <Typography variant="h4" className="text-muted-foreground">
                Helps us improve our website
              </Typography>
            </div>
            <Switch
              checked={consent.analytics}
              onCheckedChange={() => toggleCategory("ANALYTICS")}
            />
          </div>

          <div className="flex justify-between items-center">
            <div>
              <Typography variant="h6">Marketing</Typography>
              <Typography variant="h4" className="text-muted-foreground">
                For relevant advertisements
              </Typography>
            </div>
            <Switch
              checked={consent.marketing}
              onCheckedChange={() => toggleCategory("MARKETING")}
            />
          </div>

          <div className="flex justify-between items-center">
            <div>
              <Typography variant="h6">Personalization</Typography>
              <Typography variant="h4" className="text-muted-foreground">
                Customizes your experience
              </Typography>
            </div>
            <Switch
              checked={consent.personalization}
              onCheckedChange={() => toggleCategory("PERSONALIZATION")}
            />
          </div>
        </CardContent>
        <CardFooter className="justify-between">
          <div>
            {saved && (
              <Typography variant="h4" className="text-green-600">
                Settings saved!
              </Typography>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleDeclineAll}>
              Decline All
            </Button>
            <Button variant="outline" onClick={handleAcceptAll}>
              Accept All
            </Button>
            <Button onClick={handleSavePreferences}>Save Preferences</Button>
          </div>
        </CardFooter>
      </Card>
    );
  }

  return (
    <div className="space-y-6 w-fit text-accent">
      <div>
        <Typography variant="h3" className="mb-2">
          Cookie Preferences
        </Typography>
        <Typography variant="h5" muted>
          Manage your cookie preferences below. Essential cookies are necessary
          for the website to function properly and cannot be disabled.
        </Typography>
      </div>

      <Accordion type="single" collapsible className="w-full space-y-4">
        <AccordionItem value="essential">
          <AccordionTrigger>
            <div className="flex items-center justify-between w-full pr-4">
              <Typography variant="h5">Essential Cookies</Typography>
              <Switch checked disabled className="ml-auto" />
            </div>
          </AccordionTrigger>
          <AccordionContent>
            <div className="pl-6">
              <Typography
                variant="h4"
                className="text-muted-foreground mb-2"
              >
                These cookies are necessary for the website to function and
                cannot be switched off.
              </Typography>
              <Typography variant="h5" className="mt-4">
                Includes:
              </Typography>
              <Typography variant="ul" className="list-disc list-inside mt-2">
                <Typography variant="p" asChild>
                  <li>Authentication cookies</li>
                </Typography>
                <Typography variant="p" asChild>
                  <li>Security cookies</li>
                </Typography>
                <Typography variant="p" asChild>
                  <li>Session management</li>
                </Typography>
              </Typography>
            </div>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="functional">
          <AccordionTrigger>
            <div className="flex items-center justify-between w-full pr-4">
              <Typography variant="h5">Functional Cookies</Typography>
              <Switch
                checked={consent.functional}
                onCheckedChange={() => toggleCategory("FUNCTIONAL")}
                className="ml-auto"
              />
            </div>
          </AccordionTrigger>
          <AccordionContent>
            <div className="pl-6">
              <Typography
                variant="h4"
                className="text-muted-foreground mb-2"
              >
                These cookies enable the website to provide enhanced
                functionality and personalization.
              </Typography>
              <Typography variant="h5" className="mt-4">
                Includes:
              </Typography>
              <Typography variant="ul" className="list-disc list-inside mt-2">
                <Typography variant="p" asChild>
                  <li>Theme preferences</li>
                </Typography>
                <Typography variant="p" asChild>
                  <li>Language selection</li>
                </Typography>
                <Typography variant="p" asChild>
                  <li>Form data remembering</li>
                </Typography>
              </Typography>
            </div>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="analytics">
          <AccordionTrigger>
            <div className="flex items-center justify-between w-full pr-4">
              <Typography variant="h5">Analytics Cookies</Typography>
              <Switch
                checked={consent.analytics}
                onCheckedChange={() => toggleCategory("ANALYTICS")}
                className="ml-auto"
              />
            </div>
          </AccordionTrigger>
          <AccordionContent>
            <div className="pl-6">
              <Typography
                variant="h4"
                className="text-muted-foreground mb-2"
              >
                These cookies allow us to count visits and traffic sources so we
                can measure and improve site performance.
              </Typography>
              <Typography variant="h5" className="mt-4">
                Includes:
              </Typography>
              <Typography variant="ul" className="list-disc list-inside mt-2">
                <Typography variant="p" asChild>
                  <li>Google Analytics</li>
                </Typography>
                <Typography variant="p" asChild>
                  <li>Usage statistics</li>
                </Typography>
                <Typography variant="p" asChild>
                  <li>Performance monitoring</li>
                </Typography>
              </Typography>
            </div>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="marketing">
          <AccordionTrigger>
            <div className="flex items-center justify-between w-full pr-4">
              <Typography variant="h5">Marketing Cookies</Typography>
              <Switch
                checked={consent.marketing}
                onCheckedChange={() => toggleCategory("MARKETING")}
                className="ml-auto"
              />
            </div>
          </AccordionTrigger>
          <AccordionContent>
            <div className="pl-6">
              <Typography
                variant="h4"
                className="text-muted-foreground mb-2"
              >
                These cookies are used to track visitors across websites to
                display relevant advertisements.
              </Typography>
              <Typography variant="h5" className="mt-4">
                Includes:
              </Typography>
              <Typography variant="ul" className="list-disc list-inside mt-2">
                <Typography variant="p" asChild>
                  <li>Advertising cookies</li>
                </Typography>
                <Typography variant="p" asChild>
                  <li>Remarketing</li>
                </Typography>
                <Typography variant="p" asChild>
                  <li>Social media sharing</li>
                </Typography>
              </Typography>
            </div>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="personalization">
          <AccordionTrigger>
            <div className="flex items-center justify-between w-full pr-4">
              <Typography variant="h5">Personalization Cookies</Typography>
              <Switch
                checked={consent.personalization}
                onCheckedChange={() => toggleCategory("PERSONALIZATION")}
                className="ml-auto"
              />
            </div>
          </AccordionTrigger>
          <AccordionContent>
            <div className="pl-6">
              <Typography
                variant="h4"
                className="text-muted-foreground mb-2"
              >
                These cookies help provide a tailored experience based on your
                previous interactions.
              </Typography>
              <Typography variant="h5" className="mt-4">
                Includes:
              </Typography>
              <Typography variant="ul" className="list-disc list-inside mt-2">
                <Typography variant="p" asChild>
                  <li>Recommended content</li>
                </Typography>
                <Typography variant="p" asChild>
                  <li>Customized experiences</li>
                </Typography>
                <Typography variant="p" asChild>
                  <li>Browsing history based suggestions</li>
                </Typography>
              </Typography>
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      <div className="flex justify-between mt-6">
        <div>
          {saved && (
            <Typography variant="h5" className="text-green-600">
              Your cookie preferences have been saved.
            </Typography>
          )}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleDeclineAll}>
            Decline All
          </Button>
          <Button variant="outline" onClick={handleAcceptAll}>
            Accept All
          </Button>
          <Button onClick={handleSavePreferences}>Save Preferences</Button>
        </div>
      </div>
    </div>
  );
};

export default CookieSettings;
