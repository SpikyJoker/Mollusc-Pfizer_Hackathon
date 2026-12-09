import React, { useState, useEffect } from "react";
import { Button } from "./ui/button";
import { Container } from "./ui/container";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogHeader,
} from "./ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import { Switch } from "./ui/switch";
import { Typography } from "./ui/typography";
import {
  CookieCategory,
  getConsent,
  saveConsent,
  cleanupRejectedCookies,
} from "@/lib/cookie-service";

/**
 * Cookie acceptance and preferences manager component.
 * Handles cookie consent and provides detailed cookie preferences UI.
 */
const CookieAcceptance: React.FC = () => {
  const [isVisible, setIsVisible] = useState(false);
  const [showPreferences, setShowPreferences] = useState(false);
  const [consent, setConsent] = useState(() => getConsent());

  useEffect(() => {
    // Check if we need to show the cookie banner
    const savedConsent = getConsent();
    const hasGivenConsent = savedConsent.updatedAt !== undefined;
    setIsVisible(hasGivenConsent);
    setConsent(savedConsent);
  }, []);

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
    setIsVisible(false);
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
    setIsVisible(false);

    // Remove cookies that are no longer allowed
    cleanupRejectedCookies();
  };

  const handleSavePreferences = () => {
    saveConsent(consent);
    setShowPreferences(false);
    setIsVisible(false);

    // Remove cookies that are no longer allowed
    cleanupRejectedCookies();
  };

  const toggleCategory = (category: keyof typeof CookieCategory) => {
    setConsent((prevState) => ({
      ...prevState,
      [category.toLowerCase()]:
        !prevState[category.toLowerCase() as keyof typeof prevState],
    }));
  };

  const handleOpenPreferences = () => {
    setShowPreferences(true);
  };

  // Return null if consent has been given
  if (!isVisible && !showPreferences) return null;

  return (
    <>
      {/* Main Cookie Banner */}
      {isVisible && !showPreferences && (
        <div className="fixed bottom-0 left-0 w-full bg-background border-t border-border z-50 shadow-lg">
          <Container className="flex flex-col md:flex-row justify-between items-center p-4">
            <div className="mb-4 md:mb-0 md:mr-4">
              <Typography variant="h4" className="mb-2">
                Cookie Settings
              </Typography>
              <Typography variant="h5">
                We use cookies to improve your experience. Essential cookies are
                always active. You can choose which optional cookies to accept.
                <a
                  href="/privacy-policy"
                  className="text-primary-2 underline ml-1"
                >
                  Privacy Policy
                </a>
                .
              </Typography>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <Button variant="outline" onClick={handleOpenPreferences}>
                Preferences
              </Button>
              <Button variant="outline" onClick={handleDeclineAll}>
                Decline All
              </Button>
              <Button variant="default" onClick={handleAcceptAll}>
                Accept All
              </Button>
            </div>
          </Container>
        </div>
      )}

      {/* Cookie Preferences Dialog */}
      <Dialog open={showPreferences} onOpenChange={setShowPreferences}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Cookie Preferences</DialogTitle>
            <DialogDescription>
              Manage your cookie preferences. Essential cookies are necessary
              for basic site functionality and cannot be disabled.
            </DialogDescription>
          </DialogHeader>

          <Tabs defaultValue="essential" className="w-full">
            <TabsList className="mb-4">
              <TabsTrigger value="essential">Essential</TabsTrigger>
              <TabsTrigger value="functional">Functional</TabsTrigger>
              <TabsTrigger value="analytics">Analytics</TabsTrigger>
              <TabsTrigger value="marketing">Marketing</TabsTrigger>
              <TabsTrigger value="personalization">Personalization</TabsTrigger>
            </TabsList>

            <TabsContent value="essential" className="p-4 border rounded-md">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <Typography variant="h5">Essential Cookies</Typography>
                  <Typography
                    variant="h4"
                    className="text-muted-foreground"
                  >
                    These cookies are necessary for the website to function and
                    cannot be switched off.
                  </Typography>
                </div>
                <Switch checked disabled />
              </div>
              <div className="mt-4">
                <Typography variant="h5" className="">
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
            </TabsContent>

            <TabsContent value="functional" className="p-4 border rounded-md">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <Typography variant="h5">Functional Cookies</Typography>
                  <Typography
                    variant="h4"
                    className="text-muted-foreground"
                  >
                    These cookies enable personalized site functionality and
                    preferences.
                  </Typography>
                </div>
                <Switch
                  checked={consent.functional}
                  onCheckedChange={() => toggleCategory("FUNCTIONAL")}
                />
              </div>
              <div className="mt-4">
                <Typography variant="h5" className="">
                  Includes:
                </Typography>
                <Typography variant="ul" className="list-disc list-inside mt-2">
                  <Typography variant="p" asChild>
                    <li>Theme preferences</li>
                  </Typography>
                  <Typography variant="p" asChild>
                    <li>Language preferences</li>
                  </Typography>
                  <Typography variant="p" asChild>
                    <li>Form data remembering</li>
                  </Typography>
                </Typography>
              </div>
            </TabsContent>

            <TabsContent value="analytics" className="p-4 border rounded-md">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <Typography variant="h5">Analytics Cookies</Typography>
                  <Typography
                    variant="h4"
                    className="text-muted-foreground"
                  >
                    These cookies allow us to count visits and traffic sources
                    so we can measure and improve site performance.
                  </Typography>
                </div>
                <Switch
                  checked={consent.analytics}
                  onCheckedChange={() => toggleCategory("ANALYTICS")}
                />
              </div>
              <div className="mt-4">
                <Typography variant="h5" className="">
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
            </TabsContent>

            <TabsContent value="marketing" className="p-4 border rounded-md">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <Typography variant="h5">Marketing Cookies</Typography>
                  <Typography
                    variant="h4"
                    className="text-muted-foreground"
                  >
                    These cookies may be set by our advertising partners to
                    build a profile of your interests.
                  </Typography>
                </div>
                <Switch
                  checked={consent.marketing}
                  onCheckedChange={() => toggleCategory("MARKETING")}
                />
              </div>
              <div className="mt-4">
                <Typography variant="h5" className="">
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
            </TabsContent>

            <TabsContent
              value="personalization"
              className="p-4 border rounded-md"
            >
              <div className="flex items-center justify-between mb-4">
                <div>
                  <Typography variant="h5">Personalization Cookies</Typography>
                  <Typography
                    variant="h4"
                    className="text-muted-foreground"
                  >
                    These cookies help provide a tailored experience based on
                    your previous interactions.
                  </Typography>
                </div>
                <Switch
                  checked={consent.personalization}
                  onCheckedChange={() => toggleCategory("PERSONALIZATION")}
                />
              </div>
              <div className="mt-4">
                <Typography variant="h5" className="">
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
            </TabsContent>
          </Tabs>

          <DialogFooter className="flex gap-2">
            <Button variant="outline" onClick={() => setShowPreferences(false)}>
              Cancel
            </Button>
            <Button variant="outline" onClick={handleDeclineAll}>
              Decline All
            </Button>
            <Button variant="default" onClick={handleAcceptAll}>
              Accept All
            </Button>
            <Button onClick={handleSavePreferences}>Save Preferences</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default CookieAcceptance;
