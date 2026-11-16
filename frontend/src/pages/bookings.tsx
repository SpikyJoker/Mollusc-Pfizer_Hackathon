import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { Typography } from "@/components/ui/typography";
import { useAuth } from "@/context/AuthContext";
import LoadingSpinner from "@/components/ui/loading-indicator";

const Bookings = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [isLoading, setIsLoading] = useState(false);

  // Redirect to login if user is not authenticated
  useEffect(() => {
    if (!user) {
      navigate("/login", { state: { from: "/bookings" } });
    }
  }, [user, navigate]);

  return (
    <Container className="min-h-screen flex flex-col items-center gap-8 py-8 px-4 md:px-6">
      {isLoading ? (
        <LoadingSpinner />
      ) : (
        <>
          <div className="text-center max-w-3xl mx-auto">
            <Typography variant="h1" className="mb-4">Bookings</Typography>
            <Typography variant="p" className="text-xl md:text-2xl mb-8">
              Start your sustainability journey with a consultation or schedule your installation.
            </Typography>
          </div>

          <div className="w-full max-w-4xl">
            <div className="mb-12">
              <Typography variant="h2" className="mb-6">General Services</Typography>
              <Typography variant="p" className="mb-6">
                We specialize in sustainable energy solutions, providing expert guidance and implementation to help you reduce your carbon footprint and energy costs. Our team of certified professionals works with both residential and commercial properties to deliver customized green energy solutions.
              </Typography>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
              <Card className="h-full">
                <CardHeader>
                  <CardTitle>
                    <Typography variant="h3">Professional Consultations</Typography>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <Typography variant="p" className="mb-4">
                    Our comprehensive consultation service includes:
                  </Typography>
                  <ul className="list-disc pl-5 space-y-2 mb-6">
                    <li>Property assessment and energy usage analysis</li>
                    <li>Identification of potential sustainable solutions</li>
                    <li>Cost-benefit analysis and ROI calculations</li>
                    <li>Planning permission guidance</li>
                    <li>Detailed recommendations and implementation plan</li>
                  </ul>
                  <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg mb-4">
                    <Typography variant="h5" className="mb-2">Ready to start your sustainability journey?</Typography>
                    <Typography variant="p">
                      Book a consultation with our experts to discuss your sustainable energy options.
                    </Typography>
                  </div>
                </CardContent>
                <CardFooter className="flex justify-center">
                  <Button 
                    variant="default" 
                    size="lg"
                    onClick={() => navigate("/bookings/consultations")}
                    className="w-full"
                  >
                    Book a Consultation
                  </Button>
                </CardFooter>
              </Card>

              <Card className="h-full">
                <CardHeader>
                  <CardTitle>
                    <Typography variant="h3">Installation Services</Typography>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <Typography variant="p" className="mb-4">
                    Following your consultation, our certified installation team can implement various sustainable solutions:
                  </Typography>
                  <ul className="list-disc pl-5 space-y-2 mb-6">
                    <li>Solar panel systems</li>
                    <li>Heat pump installations</li>
                    <li>Smart energy monitoring systems</li>
                    <li>EV charging points</li>
                    <li>Energy storage solutions</li>
                  </ul>
                  <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg mb-4">
                    <Typography variant="h5" className="mb-2">Ready for installation?</Typography>
                    <Typography variant="p">
                      Already had a consultation? Book your installation service today.
                    </Typography>
                  </div>
                </CardContent>
                <CardFooter className="flex justify-center">
                  <Button 
                    variant="default" 
                    size="lg"
                    onClick={() => navigate("/bookings/installations")}
                    className="w-full"
                  >
                    Schedule Installation
                  </Button>
                </CardFooter>
              </Card>
            </div>

            <Card className="mb-8">
              <CardHeader>
                <CardTitle>
                  <Typography variant="h3">Your Bookings</Typography>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Typography variant="p" className="mb-4">
                  View your existing bookings and track progress in your account dashboard. You can manage your consultations and installation appointments, update details, and request changes to scheduled services.
                </Typography>
              </CardContent>
              <CardFooter className="flex justify-center">
                <Button 
                  variant="outline" 
                  size="lg"
                  onClick={() => navigate("/account/bookings")}
                  className="w-full"
                >
                  View My Bookings
                </Button>
              </CardFooter>
            </Card>
          </div>
        </>
      )}
    </Container>
  );
};

export default Bookings;
